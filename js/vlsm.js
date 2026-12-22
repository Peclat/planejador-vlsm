/*
 * Cálculo de VLSM.
 *
 * Os setores são ordenados do maior para o menor e cada um recebe o próximo
 * bloco livre. Como os blocos são potências de 2 e saem em ordem decrescente,
 * todo bloco começa alinhado ao próprio tamanho, sem buracos entre eles.
 *
 * Os endereços são tratados como números de 0 a 2^32 - 1, só com aritmética
 * comum: os operadores de bit do JavaScript trabalham com 32 bits com sinal
 * e erram a partir de 128.0.0.0.
 *
 * Funciona no navegador (window.VLSM) e no Node (require('./vlsm.js')).
 */
(function (fabrica) {
  'use strict';
  const api = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    globalThis.VLSM = api;
  }
})(function () {
  'use strict';

  const TOTAL_IPV4 = 4294967296; // 2^32

  function potencia2(bits) {
    return Math.pow(2, bits);
  }

  // "1234567" -> "1.234.567"
  function milhar(numero) {
    return String(numero).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // "192.168.10.0" -> 3232238080. Devolve null se o texto não for um IPv4.
  function ipParaNumero(texto) {
    if (typeof texto !== 'string') return null;
    const partes = texto.trim().split('.');
    if (partes.length !== 4) return null;
    let numero = 0;
    for (const parte of partes) {
      if (!/^\d{1,3}$/.test(parte)) return null;
      const octeto = Number(parte);
      if (octeto > 255) return null;
      numero = numero * 256 + octeto;
    }
    return numero;
  }

  function numeroParaIp(numero) {
    return [
      Math.floor(numero / 16777216) % 256,
      Math.floor(numero / 65536) % 256,
      Math.floor(numero / 256) % 256,
      numero % 256
    ].join('.');
  }

  function tamanhoDoBloco(prefixo) {
    return potencia2(32 - prefixo);
  }

  function mascaraDoPrefixo(prefixo) {
    return TOTAL_IPV4 - tamanhoDoBloco(prefixo);
  }

  // 255.255.255.0 (como número) -> 24. Devolve null se os bits 1 não forem contíguos.
  function prefixoDaMascara(mascara) {
    for (let prefixo = 0; prefixo <= 32; prefixo++) {
      if (mascaraDoPrefixo(prefixo) === mascara) return prefixo;
    }
    return null;
  }

  // Menor prefixo que comporta a quantidade de endereços pedida,
  // descontando o endereço de rede e o de broadcast. O menor bloco é o /30.
  function prefixoParaHosts(enderecos) {
    let bits = 2;
    while (potencia2(bits) - 2 < enderecos) {
      bits++;
      if (bits > 32) return null;
    }
    return 32 - bits;
  }

  // Aceita 25, "25" e "1.000" (separador de milhar). Devolve null se não for inteiro >= 0.
  function lerInteiro(valor) {
    if (typeof valor === 'number') {
      return Number.isInteger(valor) && valor >= 0 ? valor : null;
    }
    let texto = String(valor == null ? '' : valor).trim();
    if (/^\d{1,3}(\.\d{3})+$/.test(texto)) texto = texto.replace(/\./g, '');
    if (!/^\d+$/.test(texto)) return null;
    return Number(texto);
  }

  // Nome usado em "vlan / name", "description" e "ip dhcp pool":
  // sem acento, maiúsculo, só letras, números e sublinhado, até 32 caracteres.
  function nomeCisco(nome) {
    return String(nome == null ? '' : nome)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+/, '')
      .slice(0, 32)
      .replace(/_+$/, '');
  }

  // Lê "192.168.10.0/24" ou "192.168.10.0 255.255.255.0".
  // Devolve { rede, prefixo, tamanho, aviso? } ou { erro }.
  function lerRedeBase(texto) {
    const limpo = String(texto == null ? '' : texto).trim().replace(/\s+/g, ' ');
    if (limpo === '') {
      return { erro: 'Digite a rede base, por exemplo 192.168.10.0/24.' };
    }

    let ipTexto;
    let prefixo;
    const comBarra = /^(\S+)\s*\/\s*(\S+)$/.exec(limpo);
    const comMascara = /^(\S+) (\S+)$/.exec(limpo);

    if (comBarra) {
      ipTexto = comBarra[1];
      if (!/^\d{1,2}$/.test(comBarra[2])) {
        return { erro: 'Depois da barra vem o prefixo, um número de 0 a 30. Exemplo: 192.168.10.0/24.' };
      }
      prefixo = Number(comBarra[2]);
    } else if (comMascara) {
      ipTexto = comMascara[1];
      const mascara = ipParaNumero(comMascara[2]);
      if (mascara === null) {
        return { erro: 'Não entendi a máscara ' + comMascara[2] + '. Use, por exemplo, 255.255.255.0.' };
      }
      prefixo = prefixoDaMascara(mascara);
      if (prefixo === null) {
        return { erro: 'A máscara ' + comMascara[2] + ' não existe: os bits 1 precisam vir todos antes dos bits 0.' };
      }
    } else if (ipParaNumero(limpo) !== null) {
      return { erro: 'Falta o prefixo. Escreva, por exemplo, ' + limpo + '/24.' };
    } else {
      return { erro: 'Não entendi a rede base. Use o formato 192.168.10.0/24 ou 192.168.10.0 255.255.255.0.' };
    }

    const ip = ipParaNumero(ipTexto);
    if (ip === null) {
      return { erro: ipTexto + ' não é um endereço IPv4 válido. São quatro números de 0 a 255 separados por ponto.' };
    }
    if (prefixo > 32) {
      return { erro: 'O prefixo vai de /0 a /32, e para dividir em sub-redes precisa ser no máximo /30.' };
    }
    if (prefixo > 30) {
      return { erro: 'Um /' + prefixo + ' não tem espaço para sub-redes. Use um prefixo de até /30.' };
    }

    const tamanho = tamanhoDoBloco(prefixo);
    const rede = ip - (ip % tamanho);
    const lido = { rede: rede, prefixo: prefixo, tamanho: tamanho };
    if (rede !== ip) {
      lido.aviso = ipTexto + ' não é o endereço de rede de um /' + prefixo +
        '. Usei ' + numeroParaIp(rede) + '/' + prefixo + '.';
    }
    return lido;
  }

  // Divide o intervalo [inicio, fim] nos maiores blocos CIDR alinhados possíveis.
  function blocosLivres(inicio, fim) {
    const blocos = [];
    let atual = inicio;
    while (atual <= fim) {
      let bits = 0;
      while (
        bits < 32 &&
        atual % potencia2(bits + 1) === 0 &&
        atual + potencia2(bits + 1) - 1 <= fim
      ) {
        bits++;
      }
      blocos.push({ rede: numeroParaIp(atual), prefixo: 32 - bits, tamanho: potencia2(bits) });
      atual += potencia2(bits);
    }
    return blocos;
  }

  function contem(subrede, ip) {
    return ip >= subrede.n.rede && ip <= subrede.n.broadcast;
  }

  function validarVlan(valor, rotulo, erros, avisos) {
    const texto = String(valor == null ? '' : valor).trim();
    if (texto === '') return null;
    const vlan = lerInteiro(texto);
    if (vlan === null) {
      erros.push(rotulo + ': a VLAN precisa ser um número, como 10.');
    } else if (vlan === 1) {
      erros.push(rotulo + ': a VLAN 1 é a padrão do switch. Use outra, como 10.');
    } else if (vlan >= 1002 && vlan <= 1005) {
      erros.push(rotulo + ': as VLANs de 1002 a 1005 são reservadas pelo switch.');
    } else if (vlan < 2 || vlan > 4094) {
      erros.push(rotulo + ': a VLAN vai de 2 a 4094.');
    } else if (vlan > 1005) {
      avisos.push(rotulo + ': a VLAN ' + vlan + ' é da faixa estendida. No switch 2960 ela só funciona com VTP transparente.');
    }
    return vlan;
  }

  /*
   * entrada = {
   *   redeBase: '192.168.10.0/24',
   *   setores: [{ nome, local, vlan, hosts, dhcp }],
   *   opcoes: { gateway: 'primeiro' | 'ultimo', somarGateway: false }
   * }
   * Devolve { erros, avisos } e, quando não há erro, também
   * { base, subredes, livres, usados, total, livre }.
   */
  function calcular(entrada) {
    const erros = [];
    const avisos = [];
    const opcoes = (entrada && entrada.opcoes) || {};
    const gatewayNoFim = opcoes.gateway === 'ultimo';
    const somarGateway = Boolean(opcoes.somarGateway);

    const base = lerRedeBase(entrada && entrada.redeBase);
    if (base.erro) erros.push(base.erro);
    else if (base.aviso) avisos.push(base.aviso);

    const lista = (entrada && entrada.setores) || [];
    if (lista.length === 0) erros.push('Adicione pelo menos um setor.');

    const setores = [];
    const nomesUsados = new Map();
    const vlansUsadas = new Map();

    lista.forEach(function (bruto, indice) {
      const nome = String(bruto.nome == null ? '' : bruto.nome).trim();
      const rotulo = nome ? 'Setor ' + nome : 'Linha ' + (indice + 1);
      const local = String(bruto.local == null ? '' : bruto.local).trim();

      if (!nome) {
        erros.push(rotulo + ': falta o nome do setor.');
      }
      const cisco = nomeCisco(nome);
      if (nome && !cisco) {
        erros.push(rotulo + ': use letras ou números no nome.');
      }
      if (cisco) {
        if (nomesUsados.has(cisco)) {
          erros.push('Os setores ' + nomesUsados.get(cisco) + ' e ' + nome +
            ' ficam com o mesmo nome nos comandos (' + cisco + '). Mude um deles.');
        } else {
          nomesUsados.set(cisco, nome);
        }
      }

      const hosts = lerInteiro(bruto.hosts);
      if (hosts === null || hosts < 1) {
        erros.push(rotulo + ': a quantidade de hosts precisa ser um número inteiro maior que zero.');
      }

      const vlan = validarVlan(bruto.vlan, rotulo, erros, avisos);
      if (vlan !== null) {
        const chave = local.toLowerCase() + '|' + vlan;
        if (vlansUsadas.has(chave)) {
          erros.push('A VLAN ' + vlan + ' aparece em ' + vlansUsadas.get(chave) + ' e em ' + (nome || rotulo) +
            (local ? ' (local ' + local + ')' : '') + '. No mesmo local, cada setor precisa da sua VLAN.');
        } else {
          vlansUsadas.set(chave, nome || rotulo);
        }
      }

      setores.push({
        ordem: indice,
        nome: nome,
        nomeCisco: cisco,
        local: local,
        vlan: vlan,
        hosts: hosts,
        dhcp: bruto.dhcp !== false
      });
    });

    if (erros.length) return { erros: erros, avisos: avisos };

    for (const setor of setores) {
      // Link ponto a ponto (2 hosts, sem VLAN): as duas pontas já são os hosts
      // e não existe gateway para somar.
      setor.link = setor.vlan === null && setor.hosts === 2;
      setor.necessarios = setor.hosts + (somarGateway && !setor.link ? 1 : 0);
      setor.prefixo = prefixoParaHosts(setor.necessarios);
      if (setor.prefixo === null) {
        erros.push('Setor ' + setor.nome + ': ' + milhar(setor.hosts) + ' hosts não cabem em nenhuma rede IPv4.');
      }
    }
    if (erros.length) return { erros: erros, avisos: avisos };

    const ordenados = setores.slice().sort(function (a, b) {
      return (b.necessarios - a.necessarios) || (a.ordem - b.ordem);
    });

    const precisa = ordenados.reduce(function (soma, setor) {
      return soma + tamanhoDoBloco(setor.prefixo);
    }, 0);

    if (precisa > base.tamanho) {
      let bits = 0;
      while (potencia2(bits) < precisa) bits++;
      let mensagem = 'Os setores precisam de ' + milhar(precisa) + ' endereços, mas um /' + base.prefixo +
        ' tem ' + milhar(base.tamanho) + '. Faltam ' + milhar(precisa - base.tamanho) + '.';
      if (bits <= 32) {
        const sugerida = base.rede - (base.rede % potencia2(bits));
        mensagem += ' Com um /' + (32 - bits) + ' cabe tudo, por exemplo ' +
          numeroParaIp(sugerida) + '/' + (32 - bits) + '.';
      }
      erros.push(mensagem);
      return { erros: erros, avisos: avisos };
    }

    let cursor = base.rede;
    const subredes = ordenados.map(function (setor) {
      const tamanho = tamanhoDoBloco(setor.prefixo);
      const rede = cursor;
      cursor += tamanho;
      const primeiro = rede + 1;
      const ultimo = rede + tamanho - 2;
      const broadcast = rede + tamanho - 1;
      const gateway = gatewayNoFim ? ultimo : primeiro;
      const mascara = mascaraDoPrefixo(setor.prefixo);
      const uteis = tamanho - 2;
      return {
        ordem: setor.ordem,
        nome: setor.nome,
        nomeCisco: setor.nomeCisco,
        local: setor.local,
        vlan: setor.vlan,
        dhcp: setor.dhcp,
        link: setor.link,
        hosts: setor.hosts,
        necessarios: setor.necessarios,
        prefixo: setor.prefixo,
        tamanho: tamanho,
        uteis: uteis,
        sobra: uteis - setor.necessarios,
        rede: numeroParaIp(rede),
        mascara: numeroParaIp(mascara),
        primeiro: numeroParaIp(primeiro),
        ultimo: numeroParaIp(ultimo),
        broadcast: numeroParaIp(broadcast),
        gateway: numeroParaIp(gateway),
        n: { rede: rede, mascara: mascara, primeiro: primeiro, ultimo: ultimo, broadcast: broadcast, gateway: gateway }
      };
    });

    const fim = base.rede + base.tamanho - 1;
    return {
      erros: [],
      avisos: avisos,
      base: {
        rede: numeroParaIp(base.rede),
        prefixo: base.prefixo,
        mascara: numeroParaIp(mascaraDoPrefixo(base.prefixo)),
        tamanho: base.tamanho,
        n: { rede: base.rede, fim: fim }
      },
      subredes: subredes,
      livres: blocosLivres(cursor, fim),
      usados: cursor - base.rede,
      total: base.tamanho,
      livre: base.tamanho - (cursor - base.rede)
    };
  }

  return {
    calcular: calcular,
    lerRedeBase: lerRedeBase,
    blocosLivres: blocosLivres,
    prefixoParaHosts: prefixoParaHosts,
    prefixoDaMascara: prefixoDaMascara,
    mascaraDoPrefixo: mascaraDoPrefixo,
    tamanhoDoBloco: tamanhoDoBloco,
    ipParaNumero: ipParaNumero,
    numeroParaIp: numeroParaIp,
    lerInteiro: lerInteiro,
    nomeCisco: nomeCisco,
    contem: contem,
    milhar: milhar
  };
});
