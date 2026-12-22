/*
 * A conta do plano explicada passo a passo, a partir do resultado de
 * VLSM.calcular. Devolve dados e texto simples; a página decide como mostrar.
 *
 * Funciona no navegador (window.Explicacao) e no Node (require('./explicacao.js')).
 */
(function (fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = fabrica(require('./vlsm.js'));
  } else {
    globalThis.Explicacao = fabrica(globalThis.VLSM);
  }
})(function (VLSM) {
  'use strict';

  const milhar = VLSM.milhar;
  const SOBRESCRITOS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

  function sobrescrito(numero) {
    return String(numero).split('').map(function (d) { return SOBRESCRITOS[Number(d)]; }).join('');
  }

  // 3232238144 -> "11000000.10101000.00001010.01000000"
  function binario(numero) {
    return VLSM.numeroParaIp(numero).split('.').map(function (octeto) {
      return Number(octeto).toString(2).padStart(8, '0');
    }).join('.');
  }

  function bitsDoBloco(tamanho) {
    return Math.round(Math.log2(tamanho));
  }

  // "a, b e c"; com muitos itens, corta e diz quantos faltaram.
  function listar(itens, limite) {
    const mostrados = itens.slice(0, limite);
    const resto = itens.length - mostrados.length;
    if (resto > 0) return mostrados.join(', ') + ' e mais ' + resto;
    if (mostrados.length < 2) return mostrados.join('');
    return mostrados.slice(0, -1).join(', ') + ' e ' + mostrados[mostrados.length - 1];
  }

  /*
   * Quanto o plano ocuparia sem VLSM, com todas as redes do tamanho da maior.
   * Devolve null quando a comparação não ajuda (um setor só, ou blocos iguais).
   */
  function comparacao(plano) {
    const subredes = plano.subredes;
    if (subredes.length < 2) return null;
    const maior = subredes[0];
    const menor = subredes[subredes.length - 1];
    if (maior.tamanho === menor.tamanho) return null;
    const total = subredes.length * maior.tamanho;
    return {
      quantidade: subredes.length,
      prefixo: maior.prefixo,
      total: total,
      cabe: total <= plano.total,
      usados: plano.usados,
      basePrefixo: plano.base.prefixo,
      baseTotal: plano.total
    };
  }

  function textoDaComparacao(c) {
    if (!c) return '';
    const inicio = 'Sem VLSM, com ' + c.quantidade + ' redes iguais de /' + c.prefixo + ', ';
    if (c.cabe) {
      return inicio + 'o plano ocuparia ' + milhar(c.total) + ' endereços. Com VLSM, ocupa ' + milhar(c.usados) + '.';
    }
    return inicio + 'seriam ' + milhar(c.total) + ' endereços, e o /' + c.basePrefixo + ' só tem ' + milhar(c.baseTotal) +
      '. Com VLSM, tudo cabe em ' + milhar(c.usados) + '.';
  }

  function textoDosHosts(n) {
    return milhar(n) + (n === 1 ? ' host' : ' hosts');
  }

  /*
   * A conta de um setor em pedaços curtos, um depois do outro:
   * ['50 hosts', '+ 2 = 52 endereços', 'bloco de 64 (2⁶)', '/26 (32 − 6)', '192.168.10.0/26'].
   * Com o gateway somado, entra '+ 1 gateway' depois dos hosts.
   */
  function cadeia(s) {
    const bits = bitsDoBloco(s.tamanho);
    const itens = [textoDosHosts(s.hosts)];
    if (s.necessarios > s.hosts) itens.push('+ 1 gateway');
    itens.push('+ 2 = ' + milhar(s.necessarios + 2) + ' endereços');
    itens.push('bloco de ' + milhar(s.tamanho) + ' (2' + sobrescrito(bits) + ')');
    itens.push('/' + s.prefixo + ' (32 − ' + bits + ')');
    itens.push(s.rede + '/' + s.prefixo);
    return itens;
  }

  // "52 endereços não cabem em 32 (/27), mas cabem em 64 (2⁶)": por que o bloco não é o de baixo.
  function porQueEsseBloco(enderecos, tamanho, prefixo) {
    const bits = bitsDoBloco(tamanho);
    if (tamanho <= 4) {
      return 'O menor bloco da conta é o de 4 (2²), um /30, e ' + (enderecos === 1 ? 'o endereço cabe' : 'os ' + milhar(enderecos) + ' endereços cabem') + ' nele.';
    }
    return milhar(enderecos) + ' endereços não cabem em ' + milhar(tamanho / 2) + ' (/' + (prefixo + 1) + '), mas cabem em ' +
      milhar(tamanho) + ' (2' + sobrescrito(bits) + '). O prefixo é /' + prefixo + ', porque 32 − ' + bits + ' = ' + prefixo + '.';
  }

  function passoDaSubrede(s, indice) {
    const bits = bitsDoBloco(s.tamanho);
    const enderecos = s.necessarios + 2;
    const comGateway = s.necessarios > s.hosts;
    const hosts = textoDosHosts(s.hosts);
    const rede = s.rede + '/' + s.prefixo;
    const linhas = [
      hosts + (comGateway ? ' + gateway' : '') + ' + rede + broadcast = ' + milhar(enderecos) + ' endereços.',
      'A menor potência de 2 em que cabem ' + milhar(enderecos) + ' endereços é ' + milhar(s.tamanho) + ' (2' + sobrescrito(bits) + '). ' +
        'São ' + bits + ' bits de host, então o prefixo é /' + s.prefixo + ' (32 − ' + bits + ').',
      indice === 0
        ? 'O primeiro bloco começa no início da rede base: ' + rede + '.'
        : 'O bloco começa no próximo endereço livre: ' + rede + '. Como os blocos vêm do maior para o menor, ' +
          'esse endereço sempre cai no começo de um bloco de ' + milhar(s.tamanho) + '.',
      'Faixa utilizável de ' + s.primeiro + ' até ' + s.ultimo + '. O gateway fica em ' + s.gateway +
        ' e o broadcast é ' + s.broadcast + '.',
      'Sobra: ' + milhar(s.uteis) + ' utilizáveis − ' + milhar(s.necessarios) + (comGateway ? ' (hosts e gateway)' : s.hosts === 1 ? ' host' : ' hosts') +
        ' = ' + milhar(s.sobra) + '.'
    ];
    return {
      tipo: 'subrede',
      indice: indice,
      titulo: s.nome + ', ' + hosts,
      cadeia: cadeia(s),
      linhas: linhas,
      binario: {
        prefixo: s.prefixo,
        mascara: { bits: binario(s.n.mascara), decimal: s.mascara },
        rede: { bits: binario(s.n.rede), decimal: s.rede },
        broadcast: { bits: binario(s.n.broadcast), decimal: s.broadcast }
      }
    };
  }

  /*
   * Os passos, na ordem em que a conta é feita:
   *   1. ordenar os setores;
   *   2. um passo para cada sub-rede, na ordem em que ela recebe o bloco;
   *   3. o que sobrou.
   */
  function passos(plano) {
    const lista = [];
    lista.push({
      tipo: 'ordem',
      titulo: 'Ordene do maior para o menor',
      texto: 'Comece pelo setor que precisa de mais endereços. Assim cada bloco começa num múltiplo do próprio tamanho ' +
        'e não sobra buraco entre eles.',
      itens: plano.subredes.map(function (s) {
        return s.nome + ', ' + milhar(s.hosts) + (s.hosts === 1 ? ' host' : ' hosts');
      })
    });

    plano.subredes.forEach(function (s, i) {
      lista.push(passoDaSubrede(s, i));
    });

    const linhas = [];
    if (plano.livre > 0) {
      const blocos = plano.livres.map(function (b) { return b.rede + '/' + b.prefixo; });
      const maior = plano.livres.reduce(function (a, b) { return b.tamanho > a.tamanho ? b : a; });
      linhas.push('Ficaram livres ' + milhar(plano.livre) + (plano.livre === 1 ? ' endereço: ' : ' endereços: ') + listar(blocos, 6) + '.');
      linhas.push('O maior bloco livre, ' + maior.rede + '/' + maior.prefixo + ', recebe um setor novo de até ' +
        milhar(maior.tamanho - 2) + ' hosts.');
    } else {
      linhas.push('A rede base foi usada por inteiro. Para crescer, só com uma rede base maior.');
    }
    const texto = textoDaComparacao(comparacao(plano));
    if (texto) linhas.push(texto);
    lista.push({ tipo: 'fim', titulo: 'O que sobrou', linhas: linhas });
    return lista;
  }

  /*
   * A solução do desafio passo a passo, para a tela do desafio:
   *   1. ordenar os setores;
   *   2. um passo por setor, com a conta e onde o bloco começa;
   *   3. o que sobrou e por que outras ordens também valem.
   * inicio e tamanho de cada setor contam endereços desde o começo da rede
   * base, para a barra.
   */
  function solucao(plano) {
    const base = plano.base;
    const lista = [{
      id: 'ordem',
      titulo: 'Ordene do maior para o menor',
      texto: 'Comece pelo setor que precisa de mais endereços. Do maior para o menor, cada bloco começa logo depois do anterior e ' +
        'já cai num múltiplo do próprio tamanho, então não sobra buraco no meio.',
      itens: plano.subredes.map(function (s) { return s.nome + ', ' + textoDosHosts(s.hosts); })
    }];

    let anterior = null;
    plano.subredes.forEach(function (s, i) {
      const inicio = s.n.rede - base.n.rede;
      const enderecos = s.necessarios + 2;
      const linhas = [
        textoDosHosts(s.hosts) + ' + 2 (rede e broadcast) = ' + milhar(enderecos) + ' endereços.',
        porQueEsseBloco(enderecos, s.tamanho, s.prefixo),
        anterior
          ? 'Começa onde o anterior terminou: ' + milhar(anterior.inicio) + ' + ' + milhar(anterior.tamanho) + ' = ' + milhar(inicio) +
            ', ou seja, ' + s.rede + '.'
          : 'É o primeiro bloco, então começa no início da rede: ' + s.rede + '.',
        'Vai de ' + s.rede + ' a ' + s.broadcast + '. A resposta é ' + s.rede + '/' + s.prefixo + '.'
      ];
      lista.push({
        id: 'setor',
        indice: i,
        ordem: s.ordem,
        nome: s.nome,
        titulo: s.nome + ', ' + textoDosHosts(s.hosts),
        cadeia: cadeia(s),
        linhas: linhas,
        resposta: s.rede + '/' + s.prefixo,
        inicio: inicio,
        tamanho: s.tamanho
      });
      anterior = { inicio: inicio, tamanho: s.tamanho };
    });

    const linhas = [
      'Os ' + plano.subredes.length + ' blocos ocupam ' + milhar(plano.usados) + ' dos ' + milhar(plano.total) + ' endereços da rede.'
    ];
    if (plano.livre > 0) {
      const blocos = plano.livres.map(function (b) { return b.rede + '/' + b.prefixo; });
      linhas.push('Sobraram ' + milhar(plano.livre) + (plano.livre === 1 ? ' endereço livre: ' : ' endereços livres: ') + listar(blocos, 6) + '.');
    } else {
      linhas.push('A rede foi usada por inteiro.');
    }
    linhas.push('Outra ordem também vale, desde que cada bloco comece num múltiplo do próprio tamanho, fique dentro da rede e ' +
      'não passe por cima de outro. A correção aceita qualquer divisão assim.');
    lista.push({ id: 'fim', titulo: 'Pronto', linhas: linhas });
    return lista;
  }

  // Linhas da tabela de consulta, de /de até /ate.
  function tabelaDePrefixos(de, ate) {
    const linhas = [];
    for (let p = de; p <= ate; p++) {
      const tamanho = VLSM.tamanhoDoBloco(p);
      // O salto acontece no octeto onde fica o último bit de rede.
      const octeto = Math.ceil(p / 8);
      linhas.push({
        prefixo: p,
        mascara: VLSM.numeroParaIp(VLSM.mascaraDoPrefixo(p)),
        enderecos: tamanho,
        uteis: tamanho - 2,
        salto: Math.pow(2, octeto * 8 - p),
        octeto: octeto
      });
    }
    return linhas;
  }

  // ---------- tutorial para iniciantes ----------

  // O exemplo do tutorial, no formato do formulário do planejador. Os hosts já
  // contam o gateway, então "Somar o gateway" fica desligado.
  function exemploDoTutorial() {
    return {
      redeBase: '192.168.10.0/24',
      setores: [
        { nome: 'Vendas', local: '', vlan: 10, hosts: 50, dhcp: true },
        { nome: 'TI', local: '', vlan: 20, hosts: 20, dhcp: true },
        { nome: 'RH', local: '', vlan: 30, hosts: 10, dhcp: true }
      ],
      opcoes: { gateway: 'primeiro', somarGateway: false }
    };
  }

  function hostsUteis(prefixo) {
    return VLSM.tamanhoDoBloco(prefixo) - 2;
  }

  /*
   * Os seis passos do tutorial, com as contas feitas pelo vlsm.js sobre o
   * exemplo. Cada passo tem um id, que a página usa para escolher o desenho.
   */
  function tutorial() {
    const exemplo = exemploDoTutorial();
    const plano = VLSM.calcular(exemplo);
    const base = plano.base;
    const ip = VLSM.numeroParaIp;
    const bitsBase = 32 - base.prefixo;
    const ultimoUtil = base.n.fim - 1;
    const nomeDaBase = base.rede + '/' + base.prefixo;

    const conceitos = {
      id: 'conceitos',
      titulo: 'Rede, host, gateway e broadcast',
      texto: 'Uma rede IPv4 é um bloco de endereços seguidos. O ' + nomeDaBase + ' vai de ' + base.rede + ' a ' +
        ip(base.n.fim) + ', e cada endereço tem um papel:',
      termos: [
        { id: 'rede', nome: 'Rede', valor: base.rede,
          texto: 'O primeiro endereço. Dá nome ao bloco e não vai em nenhum equipamento.' },
        { id: 'gateway', nome: 'Gateway', valor: ip(base.n.rede + 1),
          texto: 'O IP do roteador dentro da rede. Os PCs mandam para ele tudo o que vai para outra rede. Costuma ser o primeiro IP útil.' },
        { id: 'hosts', nome: 'Hosts', valor: ip(base.n.rede + 2) + ' a ' + ip(ultimoUtil),
          texto: 'Os equipamentos: PCs, impressoras, celulares, servidores, cada um com um IP só dele. O roteador também ocupa um IP, o do gateway, por isso ele entra na conta de hosts do setor.' },
        { id: 'broadcast', nome: 'Broadcast', valor: ip(base.n.fim),
          texto: 'O último endereço. O que é enviado para ele chega a todos da rede, então também não vai em equipamento.' }
      ],
      fecho: 'Por isso toda rede tem 2 endereços que não vão em equipamento: o da rede e o do broadcast. Os outros são os IPs úteis, de ' +
        ip(base.n.rede + 1) + ' a ' + ip(ultimoUtil) + '.'
    };

    const prefixo = {
      id: 'prefixo',
      titulo: 'O que o prefixo quer dizer',
      texto: 'Um endereço IPv4 tem 32 bits, em 4 grupos de 8. O número depois da barra diz quantos desses bits são da rede. Os que sobram ficam para os hosts.',
      conta: '/' + base.prefixo + ' deixa 32 − ' + base.prefixo + ' = ' + bitsBase + ' bits para hosts.',
      prefixo: base.prefixo,
      binario: [
        { rotulo: 'Endereço', bits: binario(base.n.rede), decimal: base.rede },
        { rotulo: 'Máscara', bits: binario(VLSM.mascaraDoPrefixo(base.prefixo)), decimal: base.mascara }
      ],
      fecho: 'A máscara é o prefixo escrito de outro jeito: ' + base.prefixo + ' bits 1 seguidos de ' + bitsBase + ' bits 0 dão ' +
        base.mascara + '. Quanto maior o prefixo, menos bits sobram para hosts: um /26 deixa 32 − 26 = 6.'
    };

    const conta = {
      id: 'conta',
      titulo: 'Como calcular o tamanho de uma rede',
      formulas: ['endereços = 2^(32 − prefixo)', 'hosts úteis = endereços − 2'],
      exemplos: [24, 26, 30].map(function (p) {
        const bits = 32 - p;
        const enderecos = VLSM.tamanhoDoBloco(p);
        return {
          prefixo: p,
          texto: '/' + p + ': 2' + sobrescrito(bits) + ' = ' + milhar(enderecos) + ' endereços, e ' + milhar(enderecos) + ' − 2 = ' +
            milhar(enderecos - 2) + ' hosts úteis.'
        };
      }),
      fecho: 'O − 2 tira a rede e o broadcast, que não vão em equipamento.'
    };

    const tabela = {
      id: 'tabela',
      titulo: 'Tabela de /24 a /30',
      texto: 'Com essa conta dá para montar a tabela. Cada prefixo a mais corta o bloco pela metade.',
      linhas: tabelaDePrefixos(24, 30).map(function (l) {
        return { prefixo: l.prefixo, mascara: l.mascara, enderecos: l.enderecos, uteis: l.uteis };
      }),
      fecho: 'No último número da máscara, repare: é 256 menos o tamanho do bloco. Para o /26, 256 − 64 = 192.'
    };

    // "7 hosts não cabem em /29 (6 úteis), então use /28 (14 úteis)".
    function escolha(nome, hosts) {
      const certo = VLSM.prefixoParaHosts(hosts);
      return {
        nome: nome,
        hosts: hosts,
        menor: { prefixo: certo + 1, uteis: hostsUteis(certo + 1) },
        certo: { prefixo: certo, uteis: hostsUteis(certo) }
      };
    }
    const caso = escolha('', 7);
    const escolher = {
      id: 'escolher',
      titulo: 'Como escolher o bloco',
      texto: 'Para cada setor, procure na tabela o menor bloco com hosts úteis suficientes.',
      caso: caso.hosts + ' hosts não cabem em /' + caso.menor.prefixo + ', que tem ' + caso.menor.uteis + ' úteis. Então use /' +
        caso.certo.prefixo + ', com ' + caso.certo.uteis + ' úteis.',
      setores: exemplo.setores.map(function (s) {
        const e = escolha(s.nome, s.hosts);
        return {
          nome: s.nome,
          hosts: s.hosts,
          prefixo: e.certo.prefixo,
          texto: s.nome + ', ' + s.hosts + ' hosts: não cabem no /' + e.menor.prefixo + ', que tem ' + e.menor.uteis + ' úteis, e cabem no /' +
            e.certo.prefixo + ', que tem ' + e.certo.uteis + '.'
        };
      }),
      fecho: 'Aqui os hosts já contam o gateway. Se o número que você recebeu não conta o roteador, some 1 antes; no planejador, é a opção “Somar o gateway aos hosts”.'
    };

    let fim = 0;
    const linhas = plano.subredes.map(function (s) {
      const inicio = s.n.rede - base.n.rede;
      fim = inicio + s.tamanho;
      return {
        nome: s.nome,
        hosts: s.hosts,
        prefixo: s.prefixo,
        tamanho: s.tamanho,
        rede: s.rede + '/' + s.prefixo,
        inicio: inicio,
        seta: milhar(s.hosts) + ' hosts → /' + s.prefixo + ' (' + milhar(s.tamanho) + ' endereços) → ' + s.rede + '/' + s.prefixo,
        soma: milhar(inicio) + ' + ' + milhar(s.tamanho) + ' = ' + milhar(fim)
      };
    });
    const somar = {
      id: 'somar',
      titulo: 'Como somar até a próxima rede',
      texto: 'Comece pelo maior setor, no início da rede base. Cada rede começa onde a anterior terminou: some o tamanho do bloco ao começo dele e você acha a próxima.',
      base: nomeDaBase,
      linhas: linhas,
      proximo: ip(base.n.rede + fim),
      fecho: 'Do maior para o menor, cada rede começa num múltiplo do próprio tamanho, como precisa ser: ' +
        listar(linhas.slice(1).map(function (l) { return milhar(l.inicio) + ' é múltiplo de ' + milhar(l.tamanho); }), 4) + '.'
    };

    return [conceitos, prefixo, conta, tabela, escolher, somar];
  }

  return {
    binario: binario,
    sobrescrito: sobrescrito,
    comparacao: comparacao,
    textoDaComparacao: textoDaComparacao,
    cadeia: cadeia,
    porQueEsseBloco: porQueEsseBloco,
    passos: passos,
    solucao: solucao,
    tabelaDePrefixos: tabelaDePrefixos,
    exemploDoTutorial: exemploDoTutorial,
    tutorial: tutorial
  };
});
