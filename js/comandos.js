/*
 * Configuração Cisco a partir do plano de VLSM.
 *
 * Para cada local (matriz, filial...) sai um bloco para o switch, com as
 * VLANs e o trunk, e outro para o roteador, com as subinterfaces 802.1Q
 * (router-on-a-stick) e o DHCP. O DHCP pode ficar em três lugares:
 *   local    - cada roteador entrega os endereços dos próprios setores;
 *   central  - o roteador de um local entrega tudo e os outros usam ip helper-address;
 *   servidor - um servidor entrega tudo e todos os roteadores usam ip helper-address.
 *
 * Funciona no navegador (window.Comandos) e no Node (require('./comandos.js')).
 */
(function (fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = fabrica(require('./vlsm.js'));
  } else {
    globalThis.Comandos = fabrica(globalThis.VLSM);
  }
})(function (VLSM) {
  'use strict';

  // GigabitEthernet0/0, Gi0/0/1, FastEthernet0/1, Ethernet 0/0...
  const NOME_DE_INTERFACE = /^[A-Za-z][A-Za-z-]* ?\d+(\/\d+)*$/;

  const PADRAO = {
    interfaceRoteador: 'GigabitEthernet0/0',
    portaSwitch: 'GigabitEthernet0/1',
    dns: '',
    reservados: 0,
    dhcp: { modo: 'local', ip: '', local: '' }
  };

  // Endereços que o DHCP não entrega: os N primeiros IPs úteis e o gateway.
  function faixasExcluidas(subrede, reservados) {
    const n = subrede.n;
    const faixas = [];
    if (reservados > 0) {
      faixas.push([n.primeiro, Math.min(n.primeiro + reservados - 1, n.ultimo)]);
    }
    const gatewayCoberto = faixas.some(function (f) {
      return n.gateway >= f[0] && n.gateway <= f[1];
    });
    if (!gatewayCoberto) faixas.push([n.gateway, n.gateway]);
    return faixas.sort(function (a, b) { return a[0] - b[0]; });
  }

  // Primeiro IP que o DHCP entrega e quantos endereços sobram para ele.
  function pool(subrede, reservados) {
    const faixas = faixasExcluidas(subrede, reservados);
    let inicio = subrede.n.primeiro;
    for (const f of faixas) {
      if (inicio >= f[0] && inicio <= f[1]) inicio = f[1] + 1;
    }
    const excluidos = faixas.reduce(function (soma, f) { return soma + f[1] - f[0] + 1; }, 0);
    const quantidade = subrede.uteis - excluidos;
    return {
      faixas: faixas,
      inicio: quantidade > 0 ? VLSM.numeroParaIp(inicio) : null,
      quantidade: quantidade
    };
  }

  function linhaExcluida(f) {
    return 'ip dhcp excluded-address ' + VLSM.numeroParaIp(f[0]) +
      (f[1] !== f[0] ? ' ' + VLSM.numeroParaIp(f[1]) : '');
  }

  function linhasDoPool(subrede, dns) {
    const linhas = [
      'ip dhcp pool ' + subrede.nomeCisco,
      ' network ' + subrede.rede + ' ' + subrede.mascara,
      ' default-router ' + subrede.gateway
    ];
    if (dns) linhas.push(' dns-server ' + dns);
    return linhas;
  }

  // Junta as seções com "!" entre elas e põe entrada e saída do modo de configuração.
  function montarBloco(secoes) {
    const linhas = ['enable', 'configure terminal'];
    for (const secao of secoes) {
      if (secao.length) linhas.push('!', ...secao);
    }
    linhas.push('!', 'end', 'write memory');
    return linhas.join('\n');
  }

  function porVlan(a, b) {
    if (a.vlan === null && b.vlan === null) return a.ordem - b.ordem;
    if (a.vlan === null) return 1;
    if (b.vlan === null) return -1;
    return a.vlan - b.vlan;
  }

  // Agrupa as sub-redes por local, na ordem em que os locais aparecem na entrada.
  function agruparPorLocal(subredes) {
    const grupos = new Map();
    const emOrdem = subredes.slice().sort(function (a, b) { return a.ordem - b.ordem; });
    for (const s of emOrdem) {
      const chave = s.local.toLowerCase();
      if (!grupos.has(chave)) grupos.set(chave, { chave: chave, local: s.local, subredes: [] });
      grupos.get(chave).subredes.push(s);
    }
    for (const grupo of grupos.values()) grupo.subredes.sort(porVlan);
    return Array.from(grupos.values());
  }

  function blocoDoSwitch(grupo, portaSwitch) {
    const comVlan = grupo.subredes.filter(function (s) { return s.vlan !== null; });
    if (!comVlan.length) return null;
    const vlans = [];
    for (const s of comVlan) vlans.push('vlan ' + s.vlan, ' name ' + s.nomeCisco);
    const trunk = [
      'interface ' + portaSwitch,
      ' switchport mode trunk',
      ' switchport trunk allowed vlan ' + comVlan.map(function (s) { return s.vlan; }).join(',')
    ];
    return montarBloco([vlans, trunk]);
  }

  function secoesDeDhcp(subredes, reservados, dns) {
    if (!subredes.length) return [];
    const exclusoes = [];
    const pools = [];
    for (const s of subredes) {
      for (const f of pool(s, reservados).faixas) exclusoes.push(linhaExcluida(f));
      pools.push(linhasDoPool(s, dns));
    }
    return [exclusoes].concat(pools);
  }

  /*
   * plano: resultado de VLSM.calcular, sem erros.
   * opcoes: { interfaceRoteador, portaSwitch, dns, reservados,
   *           dhcp: { modo: 'local' | 'central' | 'servidor', ip, local } }
   */
  function gerar(plano, opcoes) {
    const op = Object.assign({}, PADRAO, opcoes);
    const dhcp = Object.assign({}, PADRAO.dhcp, op.dhcp);
    const erros = [];
    const avisos = [];
    const notas = [];

    const interfaceRoteador = String(op.interfaceRoteador || '').trim();
    const portaSwitch = String(op.portaSwitch || '').trim();
    if (!NOME_DE_INTERFACE.test(interfaceRoteador)) {
      erros.push('Interface do roteador inválida. Use algo como GigabitEthernet0/0.');
    }
    if (!NOME_DE_INTERFACE.test(portaSwitch)) {
      erros.push('Porta do switch inválida. Use algo como GigabitEthernet0/1.');
    }

    const dns = String(op.dns || '').trim();
    if (dns && VLSM.ipParaNumero(dns) === null) {
      erros.push('O DNS ' + dns + ' não é um endereço IPv4 válido.');
    }

    const reservados = VLSM.lerInteiro(op.reservados == null || op.reservados === '' ? 0 : op.reservados);
    if (reservados === null) {
      erros.push('Os IPs reservados precisam ser um número inteiro, zero ou mais.');
    }

    const grupos = agruparPorLocal(plano.subredes);
    const modo = dhcp.modo;
    let ipDhcp = null;
    let chaveCentral = null;
    if (modo === 'servidor' || modo === 'central') {
      ipDhcp = VLSM.ipParaNumero(String(dhcp.ip || '').trim());
      if (ipDhcp === null) {
        erros.push(modo === 'servidor'
          ? 'Digite o IP do servidor DHCP.'
          : 'Digite o IP do roteador central, o endereço que os outros roteadores alcançam.');
      }
    }
    if (modo === 'central') {
      chaveCentral = String(dhcp.local || '').trim().toLowerCase();
      const existe = grupos.some(function (g) { return g.chave && g.chave === chaveCentral; });
      if (!existe) erros.push('Escolha o local do roteador central do DHCP.');
    } else if (modo !== 'local' && modo !== 'servidor') {
      erros.push('Modo de DHCP desconhecido: ' + modo + '.');
    }

    if (erros.length) return { erros: erros, avisos: avisos, notas: notas };

    const comDhcp = function (s) { return s.dhcp; };
    const ipHelper = ipDhcp === null ? '' : VLSM.numeroParaIp(ipDhcp);

    // A rede recebe DHCP de outro equipamento e precisa de relay.
    function precisaDeRelay(subrede, grupo) {
      if (!subrede.dhcp) return false;
      if (modo === 'central') return grupo.chave !== chaveCentral;
      if (modo === 'servidor') return !VLSM.contem(subrede, ipDhcp);
      return false;
    }

    function precisaDeHelper(subrede, grupo) {
      return subrede.vlan !== null && precisaDeRelay(subrede, grupo);
    }

    let usaHelper = false;
    const blocos = grupos.map(function (grupo) {
      const comVlan = grupo.subredes.filter(function (s) { return s.vlan !== null; });
      const secoes = [];
      if (comVlan.length) {
        secoes.push(['interface ' + interfaceRoteador, ' no shutdown']);
        for (const s of comVlan) {
          const linhas = [
            'interface ' + interfaceRoteador + '.' + s.vlan,
            ' description ' + s.nomeCisco,
            ' encapsulation dot1Q ' + s.vlan,
            ' ip address ' + s.gateway + ' ' + s.mascara
          ];
          if (precisaDeHelper(s, grupo)) {
            linhas.push(' ip helper-address ' + ipHelper);
            usaHelper = true;
          }
          secoes.push(linhas);
        }
      }

      let pools = [];
      if (modo === 'local') {
        pools = grupo.subredes.filter(comDhcp);
      } else if (modo === 'central' && grupo.chave === chaveCentral) {
        pools = grupos.reduce(function (todas, g) { return todas.concat(g.subredes.filter(comDhcp)); }, []);
      }
      secoes.push(...secoesDeDhcp(pools, reservados, dns));

      return {
        local: grupo.local,
        switch: blocoDoSwitch(grupo, portaSwitch),
        roteador: secoes.length ? montarBloco(secoes) : null
      };
    });

    let servidor = null;
    if (modo === 'servidor') {
      const todas = grupos.reduce(function (lista, g) { return lista.concat(g.subredes.filter(comDhcp)); }, []);
      if (todas.length) {
        servidor = {
          ip: ipHelper,
          texto: montarBloco(secoesDeDhcp(todas, reservados, dns)),
          tabela: todas.map(function (s) {
            const p = pool(s, reservados);
            return {
              pool: s.nomeCisco,
              gateway: s.gateway,
              dns: dns,
              inicio: p.inicio,
              mascara: s.mascara,
              maximo: Math.max(p.quantidade, 0)
            };
          })
        };
      }
    }

    for (const s of plano.subredes) {
      if (s.dhcp && pool(s, reservados).quantidade <= 0) {
        avisos.push('Em ' + s.nome + ', os IPs reservados ocupam a sub-rede inteira e o DHCP fica sem endereço para entregar.');
      }
    }

    for (const grupo of grupos) {
      for (const s of grupo.subredes) {
        if (s.vlan === null && precisaDeRelay(s, grupo)) {
          notas.push(s.nome + ' não tem VLAN: ponha o ip helper-address ' + ipHelper +
            ' na interface do roteador que atende essa rede.');
          usaHelper = true;
        }
      }
    }
    if (usaHelper) {
      notas.push('O ip helper-address só funciona se os roteadores tiverem rota até ' + ipHelper + ' (estática ou OSPF).');
    }

    const semVlan = plano.subredes
      .filter(function (s) { return s.vlan === null; })
      .sort(function (a, b) { return a.ordem - b.ordem; })
      .map(function (s) {
        return { nome: s.nome, rede: s.rede + '/' + s.prefixo, primeiro: s.primeiro, ultimo: s.ultimo, mascara: s.mascara };
      });

    return {
      erros: erros,
      avisos: avisos,
      notas: notas,
      grupos: blocos.filter(function (b) { return b.switch || b.roteador; }),
      servidor: servidor,
      semVlan: semVlan
    };
  }

  return {
    gerar: gerar,
    faixasExcluidas: faixasExcluidas,
    pool: pool,
    PADRAO: PADRAO
  };
});
