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
      '. Com VLSM, cabe com ' + milhar(c.usados) + '.';
  }

  function passoDaSubrede(s, indice) {
    const bits = bitsDoBloco(s.tamanho);
    const enderecos = s.necessarios + 2;
    const comGateway = s.necessarios > s.hosts;
    const hosts = milhar(s.hosts) + (s.hosts === 1 ? ' host' : ' hosts');
    const rede = s.rede + '/' + s.prefixo;
    const linhas = [
      hosts + (comGateway ? ' + gateway' : '') + ' + rede + broadcast = ' + milhar(enderecos) + ' endereços.',
      'A menor potência de 2 que cabe ' + milhar(enderecos) + ' é ' + milhar(s.tamanho) + ' (2' + sobrescrito(bits) + '). ' +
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

  return {
    binario: binario,
    sobrescrito: sobrescrito,
    comparacao: comparacao,
    textoDaComparacao: textoDaComparacao,
    passos: passos,
    tabelaDePrefixos: tabelaDePrefixos
  };
});
