/*
 * Textos dos botões "?" do planejador: o que é cada campo e, nos resultados,
 * como o número foi calculado, com as contas do plano que está na tela.
 * Cada ajuda é { titulo, texto: [parágrafos] }.
 *
 * Funciona no navegador (window.Ajuda) e no Node (require('./ajuda.js')).
 */
(function (fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = fabrica(require('./vlsm.js'), require('./explicacao.js'));
  } else {
    globalThis.Ajuda = fabrica(globalThis.VLSM, globalThis.Explicacao);
  }
})(function (VLSM, Explicacao) {
  'use strict';

  const milhar = VLSM.milhar;
  const sobrescrito = Explicacao.sobrescrito;

  const CAMPOS = {
    'rede-base': {
      titulo: 'Rede base',
      texto: [
        'O bloco de endereços que vai ser dividido entre os setores, com o prefixo: 192.168.10.0/24.',
        'É a rede que você recebeu do professor, do provedor ou do enunciado. Também vale escrever a máscara: 192.168.10.0 255.255.255.0.'
      ]
    },
    setor: {
      titulo: 'Setor',
      texto: [
        'O nome da rede: Vendas, TI, Link com a filial.',
        'Nos comandos, o nome vira o nome da VLAN e do pool DHCP, sem acento e em maiúsculas: “Atendimento ao Público” fica ATENDIMENTO_AO_PUBLICO.'
      ]
    },
    local: {
      titulo: 'Local',
      texto: [
        'Onde o setor fica: Matriz, Filial. Pode ficar em branco.',
        'Setores do mesmo local saem no mesmo bloco de comandos, porque usam o mesmo switch e o mesmo roteador.'
      ]
    },
    vlan: {
      titulo: 'VLAN',
      texto: [
        'O número da VLAN do setor, de 2 a 4094. A 1 é a padrão do switch e as de 1002 a 1005 são reservadas.',
        'Pode ficar em branco: sem VLAN, o setor fica fora dos comandos do switch e não ganha subinterface no roteador.'
      ]
    },
    hosts: {
      titulo: 'Hosts',
      texto: [
        'De quantos IPs o setor precisa: PCs, impressoras, telefones e o roteador, que é o gateway.',
        'A conta soma mais 2, a rede e o broadcast, e escolhe o menor bloco em que tudo cabe. 50 hosts pedem 52 endereços, e o menor bloco em que eles cabem é o de 64, um /26.'
      ]
    },
    bloco: {
      titulo: 'Bloco',
      texto: [
        'O tamanho de rede que o setor vai receber. Ele aparece enquanto você digita os hosts.',
        'É a conta de sempre: hosts mais 2, arredondado para a potência de 2 de cima. Clique no bloco de um setor para ver a conta dele.'
      ]
    },
    dhcp: {
      titulo: 'DHCP',
      texto: [
        'Marcado, o setor ganha um pool DHCP: os PCs recebem sozinhos o IP, a máscara, o gateway e o DNS.',
        'Desmarque nas redes de IP fixo, como a dos servidores.'
      ]
    },
    gateway: {
      titulo: 'Gateway',
      texto: [
        'Qual IP útil de cada rede fica com o roteador.',
        'O primeiro é o mais comum: numa rede 192.168.10.0/26, o .1. O último seria o .62, o broadcast menos 1.'
      ]
    },
    'somar-gateway': {
      titulo: 'Somar o gateway aos hosts',
      texto: [
        'Marque se a quantidade de hosts que você tem não conta o roteador. A conta soma 1 em cada setor.',
        'Link ponto a ponto, com 2 hosts e sem VLAN, fica de fora: as duas pontas já são os dois roteadores.'
      ]
    },
    'interface-roteador': {
      titulo: 'Interface do roteador',
      texto: [
        'A porta física do roteador ligada ao switch, como GigabitEthernet0/0.',
        'As subinterfaces de cada VLAN são criadas dentro dela: GigabitEthernet0/0.10, GigabitEthernet0/0.20. Para conferir o nome, rode show ip interface brief no roteador.'
      ]
    },
    'porta-switch': {
      titulo: 'Porta do switch',
      texto: [
        'A porta do switch ligada ao roteador, como GigabitEthernet0/1 ou FastEthernet0/1.',
        'Ela vira trunk para levar todas as VLANs pelo mesmo cabo até o roteador.'
      ]
    },
    dns: {
      titulo: 'DNS',
      texto: [
        'O servidor que traduz nomes, como google.com, em IP. O DHCP entrega esse endereço aos PCs junto com o IP.',
        '8.8.8.8 é um DNS público. No laboratório, use o IP do seu servidor DNS. Em branco, o pool sai sem dns-server.'
      ]
    },
    reservados: {
      titulo: 'IPs fixos no começo de cada rede',
      texto: [
        'Quantos IPs úteis, a partir do primeiro, ficam fora do DHCP para equipamentos de IP fixo, como servidores e impressoras.',
        'Com 5, numa rede 192.168.10.0/26, do .1 ao .5 ficam fora e o DHCP começa no .6. O gateway fica fora sempre, mesmo com 0.'
      ]
    },
    'modo-dhcp': {
      titulo: 'Quem entrega o DHCP',
      texto: [
        'O roteador de cada local: cada um empresta os IPs dos próprios setores.',
        'O roteador de um local, para todos: ele guarda todos os pools, e os outros repassam os pedidos com ip helper-address.',
        'Um servidor DHCP: os roteadores repassam os pedidos para o IP do servidor, menos na rede onde ele está.'
      ]
    },
    'dhcp-local': {
      titulo: 'Local do roteador central',
      texto: ['O local cujo roteador guarda os pools de todos os setores. Os roteadores dos outros locais repassam os pedidos para ele.']
    },
    'dhcp-ip': {
      titulo: 'IP do DHCP',
      texto: [
        'O endereço para onde os pedidos de DHCP são repassados com ip helper-address.',
        'Os roteadores precisam ter rota até ele. Com um roteador central, um IP do link entre os roteadores costuma servir.'
      ]
    }
  };

  function campo(chave) {
    return CAMPOS[chave] || null;
  }

  /*
   * O bloco de um setor sozinho, para a coluna "Bloco" do formulário, que
   * muda enquanto a pessoa digita os hosts. A conta é a mesma do vlsm.js:
   * link ponto a ponto (2 hosts, sem VLAN) não soma o gateway.
   * setor = { nome, vlan, hosts } como no formulário. Devolve null se os
   * hosts não forem um número que caiba numa rede IPv4.
   */
  function blocoDoSetor(setor, somarGateway) {
    const hosts = VLSM.lerInteiro(setor.hosts);
    if (hosts === null || hosts < 1) return null;
    const semVlan = String(setor.vlan == null ? '' : setor.vlan).trim() === '';
    const link = semVlan && hosts === 2;
    const necessarios = hosts + (somarGateway && !link ? 1 : 0);
    const prefixo = VLSM.prefixoParaHosts(necessarios);
    if (prefixo === null) return null;
    const tamanho = VLSM.tamanhoDoBloco(prefixo);
    const enderecos = necessarios + 2;
    const nome = String(setor.nome == null ? '' : setor.nome).trim();
    const texto = [
      milhar(hosts) + (hosts === 1 ? ' host' : ' hosts') + (necessarios > hosts ? ' + 1 (gateway)' : '') +
        ' + 2 (rede e broadcast) = ' + milhar(enderecos) + ' endereços.',
      Explicacao.porQueEsseBloco(enderecos, tamanho, prefixo)
    ];
    if (link) texto.push('Com 2 hosts e sem VLAN, o setor conta como link ponto a ponto: as duas pontas são os roteadores.');
    texto.push('A máscara é ' + VLSM.numeroParaIp(VLSM.mascaraDoPrefixo(prefixo)) + '. O endereço de cada rede sai na tabela do plano, do maior bloco para o menor.');
    return {
      prefixo: prefixo,
      tamanho: tamanho,
      titulo: (nome || 'Este setor') + ': /' + prefixo + ', ' + milhar(tamanho) + ' endereços',
      texto: texto
    };
  }

  // A linha usada nas contas de exemplo: o primeiro setor que não é link ponto a ponto.
  function linhaDeExemplo(plano) {
    const i = plano.subredes.findIndex(function (s) { return !s.link; });
    return i === -1 ? 0 : i;
  }

  // Soma ou subtrai num endereço: "192.168.10.0 + 64 − 1 = 192.168.10.63".
  function ip(numero) {
    return VLSM.numeroParaIp(numero);
  }

  function quantos(n, um, varios) {
    return milhar(n) + ' ' + (n === 1 ? um : varios);
  }

  // O octeto da máscara que não é 255 nem 0, explicado: "No 4º octeto, 256 − 64 = 192."
  function octetoDaMascara(prefixo) {
    const resto = prefixo % 8;
    if (resto === 0) return '';
    const salto = Math.pow(2, 8 - resto);
    return ' No ' + (Math.floor(prefixo / 8) + 1) + 'º octeto, 256 − ' + salto + ' = ' + (256 - salto) + '.';
  }

  function resultado(chave, plano) {
    if (!plano || !plano.subredes || !plano.subredes.length) return null;
    const subredes = plano.subredes;
    const i = linhaDeExemplo(plano);
    const s = subredes[i];
    const anterior = i > 0 ? subredes[i - 1] : null;
    const bits = 32 - s.prefixo;
    const comGateway = s.necessarios > s.hosts;
    const em = 'Em ' + s.nome + ': ';

    switch (chave) {
      case 'resumo': {
        const tamanhos = subredes.map(function (x) { return milhar(x.tamanho); });
        const soma = subredes.length === 1
          ? 'o bloco do setor, ' + milhar(plano.usados)
          : subredes.length <= 8
            ? tamanhos.join(' + ') + ' = ' + milhar(plano.usados)
            : 'a soma dos ' + subredes.length + ' blocos, ' + milhar(plano.usados);
        const bitsBase = 32 - plano.base.prefixo;
        return {
          titulo: 'Endereços em uso e livres',
          texto: [
            'A rede base, um /' + plano.base.prefixo + ', tem 2' + sobrescrito(bitsBase) + ' = ' + milhar(plano.total) + ' endereços.',
            'Em uso: ' + soma + '. Conta o bloco inteiro de cada setor, com a sobra.',
            'Livres: ' + milhar(plano.total) + ' − ' + milhar(plano.usados) + ' = ' + milhar(plano.livre) + ', espaço para setores novos.'
          ]
        };
      }
      case 'comparacao': {
        const c = Explicacao.comparacao(plano);
        if (!c) return null;
        const maior = subredes[0];
        return {
          titulo: 'Sem VLSM',
          texto: [
            'Sem VLSM, toda sub-rede teria o tamanho da maior, um /' + maior.prefixo + ' de ' + milhar(maior.tamanho) + ' endereços: ' +
              c.quantidade + ' × ' + milhar(maior.tamanho) + ' = ' + milhar(c.total) + '.',
            'Com VLSM, cada setor fica com o menor bloco em que cabe, e a soma dá ' + milhar(c.usados) + '.'
          ]
        };
      }
      case 'barra':
        return {
          titulo: 'Como ler a barra',
          texto: [
            'A barra é a rede base inteira, do primeiro ao último endereço. Cada bloco é uma sub-rede, na ordem dos endereços, com a largura proporcional ao tamanho.',
            'A parte forte do bloco é o que o setor usa: hosts, rede e broadcast. A parte apagada é a sobra, e o cinza é o espaço livre.',
            'Passe o mouse ou o foco do teclado num bloco para ver os números dele.'
          ]
        };
      case 'livres': {
        if (!plano.livres.length) {
          return {
            titulo: 'Espaço livre',
            texto: ['Os setores ocuparam a rede base inteira. Para crescer, só com uma rede base maior.']
          };
        }
        const maior = plano.livres.reduce(function (a, b) { return b.tamanho > a.tamanho ? b : a; });
        return {
          titulo: 'Livre para crescer',
          texto: [
            'São os ' + quantos(plano.livre, 'endereço', 'endereços') + ' que sobraram depois do último setor, divididos nos maiores blocos que começam num múltiplo do próprio tamanho.',
            'O maior, ' + maior.rede + '/' + maior.prefixo + ', recebe um setor novo de até ' + milhar(maior.tamanho - 2) + ' hosts (' +
              milhar(maior.tamanho) + ' − 2).'
          ]
        };
      }
      case 'col-setor':
        return {
          titulo: 'Setor',
          texto: [
            'O nome do setor, com a VLAN e o local quando foram preenchidos.',
            'A tabela segue a ordem dos endereços, que é a do maior bloco para o menor. Nessa ordem, cada bloco começa num múltiplo do próprio tamanho.'
          ]
        };
      case 'col-hosts':
        return {
          titulo: 'Hosts',
          texto: comGateway
            ? [
              'A quantidade que você digitou para o setor.',
              'Com “Somar o gateway aos hosts” marcado, a conta usa 1 a mais, para o roteador. ' + em + milhar(s.hosts) + ' + 1 = ' + milhar(s.necessarios) + '.'
            ]
            : [
              'A quantidade que você digitou: de quantos IPs o setor precisa, já contando o gateway.',
              em + milhar(s.hosts) + '. É desse número que a conta da rede parte.'
            ]
        };
      case 'col-rede':
        return {
          titulo: 'Rede',
          texto: [
            'O primeiro endereço do bloco, com o prefixo.',
            em + milhar(s.necessarios) + ' + 2 (rede e broadcast) = ' + milhar(s.necessarios + 2) + ' endereços. A menor potência de 2 em que eles cabem é ' +
              milhar(s.tamanho) + ' (2' + sobrescrito(bits) + '), então o prefixo é /' + s.prefixo + ' (32 − ' + bits + ').',
            anterior
              ? 'O bloco começa onde o anterior terminou: ' + anterior.rede + ' + ' + milhar(anterior.tamanho) + ' = ' + s.rede + '.'
              : 'É o primeiro bloco, então começa no início da rede base: ' + s.rede + '.'
          ]
        };
      case 'col-mascara':
        return {
          titulo: 'Máscara',
          texto: [
            'O prefixo escrito em decimal: os bits de rede em 1 e os de host em 0.',
            em + '/' + s.prefixo + ' são ' + s.prefixo + ' bits 1 seguidos de ' + bits + ' bits 0, ou ' + s.mascara + '.' + octetoDaMascara(s.prefixo)
          ]
        };
      case 'col-gateway':
        return {
          titulo: 'Gateway',
          texto: [
            'O IP do roteador nesta rede. Os PCs mandam para ele tudo o que vai para outra rede.',
            s.link
              ? 'Num link ponto a ponto, os dois IPs úteis são as duas pontas, uma em cada roteador.'
              : s.gateway === s.primeiro
                ? em + 'primeiro IP útil, a rede + 1: ' + s.rede + ' + 1 = ' + s.gateway + '.'
                : em + 'último IP útil, o broadcast − 1: ' + s.broadcast + ' − 1 = ' + s.gateway + '.'
          ]
        };
      case 'col-faixa':
        return {
          titulo: 'Faixa utilizável',
          texto: [
            'Os IPs que podem ir em equipamentos: tudo entre a rede e o broadcast. O gateway é um deles.',
            em + 'de ' + s.primeiro + ' (rede + 1) até ' + s.ultimo + ' (broadcast − 1). São ' + milhar(s.tamanho) + ' − 2 = ' + milhar(s.uteis) + ' IPs.'
          ]
        };
      case 'col-broadcast':
        return {
          titulo: 'Broadcast',
          texto: [
            'O último endereço do bloco. O que é enviado para ele chega a todos da rede.',
            em + 'rede + tamanho − 1: ' + s.rede + ' + ' + milhar(s.tamanho) + ' − 1 = ' + ip(s.n.broadcast) + '.'
          ]
        };
      case 'col-sobra':
        return {
          titulo: 'Sobra',
          texto: [
            'Quantos IPs úteis ficam sem uso no bloco: o espaço para o setor crescer sem trocar de rede.',
            em + milhar(s.uteis) + ' úteis − ' + milhar(s.necessarios) + (comGateway ? ' (hosts e gateway)' : '') + ' = ' + milhar(s.sobra) + '.'
          ]
        };
      default:
        return null;
    }
  }

  return {
    CAMPOS: CAMPOS,
    campo: campo,
    blocoDoSetor: blocoDoSetor,
    resultado: resultado
  };
});
