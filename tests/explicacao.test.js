// Passo a passo, comparação sem VLSM e tabela de consulta.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const VLSM = require('../js/vlsm.js');
const Explicacao = require('../js/explicacao.js');
const EXEMPLO = require('../js/exemplo.js');

test('binário com ponto entre os octetos', () => {
  assert.equal(Explicacao.binario(VLSM.ipParaNumero('192.168.10.64')), '11000000.10101000.00001010.01000000');
  assert.equal(Explicacao.binario(VLSM.mascaraDoPrefixo(27)), '11111111.11111111.11111111.11100000');
  assert.equal(Explicacao.binario(VLSM.ipParaNumero('255.255.255.255')), '11111111.11111111.11111111.11111111');
  assert.equal(Explicacao.binario(0), '00000000.00000000.00000000.00000000');
  assert.equal(Explicacao.sobrescrito(10), '¹⁰');
});

test('passo a passo do exemplo da matriz e filial', () => {
  const passos = Explicacao.passos(VLSM.calcular(EXEMPLO));
  assert.equal(passos.length, 11);
  assert.deepEqual(passos.map((p) => p.tipo), ['ordem'].concat(Array(9).fill('subrede'), 'fim'));
  assert.deepEqual(passos[0].itens.slice(0, 3), ['Visitantes Matriz, 50 hosts', 'Operacional, 28 hosts', 'Administração, 25 hosts']);

  const primeiro = passos[1];
  assert.equal(primeiro.titulo, 'Visitantes Matriz, 50 hosts');
  assert.equal(primeiro.linhas[2], 'O primeiro bloco começa no início da rede base: 192.168.10.0/26.');

  const administracao = passos[3];
  assert.equal(administracao.titulo, 'Administração, 25 hosts');
  assert.deepEqual(administracao.linhas, [
    '25 hosts + rede + broadcast = 27 endereços.',
    'A menor potência de 2 em que cabem 27 endereços é 32 (2⁵). São 5 bits de host, então o prefixo é /27 (32 − 5).',
    'O bloco começa no próximo endereço livre: 192.168.10.96/27. Como os blocos vêm do maior para o menor, ' +
      'esse endereço sempre cai no começo de um bloco de 32.',
    'Faixa utilizável de 192.168.10.97 até 192.168.10.126. O gateway fica em 192.168.10.97 e o broadcast é 192.168.10.127.',
    'Sobra: 30 utilizáveis − 25 hosts = 5.'
  ]);
  assert.deepEqual(administracao.binario, {
    prefixo: 27,
    mascara: { bits: '11111111.11111111.11111111.11100000', decimal: '255.255.255.224' },
    rede: { bits: '11000000.10101000.00001010.01100000', decimal: '192.168.10.96' },
    broadcast: { bits: '11000000.10101000.00001010.01111111', decimal: '192.168.10.127' }
  });

  const link = passos[9];
  assert.equal(link.linhas[0], '2 hosts + rede + broadcast = 4 endereços.');
  assert.equal(link.linhas[1], 'A menor potência de 2 em que cabem 4 endereços é 4 (2²). São 2 bits de host, então o prefixo é /30 (32 − 2).');

  assert.deepEqual(passos[10].linhas, [
    'Ficaram livres 20 endereços: 192.168.10.236/30 e 192.168.10.240/28.',
    'O maior bloco livre, 192.168.10.240/28, recebe um setor novo de até 14 hosts.',
    'Sem VLSM, com 9 redes iguais de /26, seriam 576 endereços, e o /24 só tem 256. Com VLSM, tudo cabe em 236.'
  ]);
});

test('com o gateway somado, a conta mostra o endereço a mais', () => {
  const plano = VLSM.calcular({
    redeBase: '10.0.0.0/24',
    setores: [{ nome: 'Vendas', hosts: 30, vlan: 10 }, { nome: 'Link', hosts: 2 }],
    opcoes: { somarGateway: true }
  });
  const passos = Explicacao.passos(plano);
  assert.equal(passos[1].linhas[0], '30 hosts + gateway + rede + broadcast = 33 endereços.');
  assert.equal(passos[1].linhas[4], 'Sobra: 62 utilizáveis − 31 (hosts e gateway) = 31.');
  assert.equal(passos[2].linhas[0], '2 hosts + rede + broadcast = 4 endereços.');
});

test('comparação sem VLSM só aparece quando ajuda', () => {
  const cabe = VLSM.calcular({ redeBase: '10.0.0.0/24', setores: [{ nome: 'A', hosts: 50 }, { nome: 'B', hosts: 10 }] });
  assert.equal(Explicacao.textoDaComparacao(Explicacao.comparacao(cabe)),
    'Sem VLSM, com 2 redes iguais de /26, o plano ocuparia 128 endereços. Com VLSM, ocupa 80.');

  const iguais = VLSM.calcular({ redeBase: '10.0.0.0/24', setores: [{ nome: 'A', hosts: 10 }, { nome: 'B', hosts: 12 }] });
  assert.equal(Explicacao.comparacao(iguais), null);
  assert.equal(Explicacao.textoDaComparacao(null), '');

  const cheio = VLSM.calcular({ redeBase: '10.0.0.0/30', setores: [{ nome: 'Link', hosts: 2 }] });
  const passos = Explicacao.passos(cheio);
  assert.deepEqual(passos[passos.length - 1].linhas, ['A rede base foi usada por inteiro. Para crescer, só com uma rede base maior.']);
});

test('tabela de consulta', () => {
  const linhas = Explicacao.tabelaDePrefixos(20, 30);
  assert.equal(linhas.length, 11);
  assert.deepEqual(linhas[0], { prefixo: 20, mascara: '255.255.240.0', enderecos: 4096, uteis: 4094, salto: 16, octeto: 3 });
  assert.deepEqual(linhas[4], { prefixo: 24, mascara: '255.255.255.0', enderecos: 256, uteis: 254, salto: 1, octeto: 3 });
  assert.deepEqual(linhas[6], { prefixo: 26, mascara: '255.255.255.192', enderecos: 64, uteis: 62, salto: 64, octeto: 4 });
  assert.deepEqual(linhas[10], { prefixo: 30, mascara: '255.255.255.252', enderecos: 4, uteis: 2, salto: 4, octeto: 4 });
});

test('a tabela de consulta escrita no index.html bate com a conta', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const corpo = /<table class="tabela tabela-prefixos">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/.exec(html);
  assert.ok(corpo, 'tabela de prefixos no index.html');
  const linhas = Array.from(corpo[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)).map((m) =>
    Array.from(m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)).map((c) => c[1].trim()));
  const esperado = Explicacao.tabelaDePrefixos(20, 30).map((l) => [
    '/' + l.prefixo, l.mascara, VLSM.milhar(l.enderecos), VLSM.milhar(l.uteis), l.salto + ' no ' + l.octeto + 'º octeto'
  ]);
  assert.deepEqual(linhas, esperado);
});

test('tutorial: seis passos, na ordem pedida', () => {
  const passos = Explicacao.tutorial();
  assert.deepEqual(passos.map((p) => p.id), ['conceitos', 'prefixo', 'conta', 'tabela', 'escolher', 'somar']);
  for (const p of passos) {
    assert.ok(p.titulo, 'passo sem título: ' + p.id);
    assert.doesNotMatch(JSON.stringify(p), /[\u2013\u2014]/, 'travessão no passo ' + p.id);
  }
});

test('tutorial 1 e 2: rede, gateway, hosts, broadcast e prefixo', () => {
  const [conceitos, prefixo] = Explicacao.tutorial();
  assert.deepEqual(conceitos.termos.map((t) => [t.nome, t.valor]), [
    ['Rede', '192.168.10.0'],
    ['Gateway', '192.168.10.1'],
    ['Hosts', '192.168.10.2 a 192.168.10.254'],
    ['Broadcast', '192.168.10.255']
  ]);
  assert.equal(prefixo.conta, '/24 deixa 32 − 24 = 8 bits para hosts.');
  assert.deepEqual(prefixo.binario, [
    { rotulo: 'Endereço', bits: '11000000.10101000.00001010.00000000', decimal: '192.168.10.0' },
    { rotulo: 'Máscara', bits: '11111111.11111111.11111111.00000000', decimal: '255.255.255.0' }
  ]);
});

test('tutorial 3 e 4: a conta e a tabela de /24 a /30', () => {
  const passos = Explicacao.tutorial();
  const conta = passos[2];
  const tabela = passos[3];
  assert.deepEqual(conta.formulas, ['endereços = 2^(32 − prefixo)', 'hosts úteis = endereços − 2']);
  assert.equal(conta.exemplos[0].texto, '/24: 2⁸ = 256 endereços, e 256 − 2 = 254 hosts úteis.');
  assert.deepEqual(tabela.linhas.map((l) => [l.prefixo, l.mascara, l.enderecos, l.uteis]), [
    [24, '255.255.255.0', 256, 254],
    [25, '255.255.255.128', 128, 126],
    [26, '255.255.255.192', 64, 62],
    [27, '255.255.255.224', 32, 30],
    [28, '255.255.255.240', 16, 14],
    [29, '255.255.255.248', 8, 6],
    [30, '255.255.255.252', 4, 2]
  ]);
  // A frase do fim da tabela usa uma linha dela: 256 − 64 = 192 no /26.
  const l26 = tabela.linhas.find((l) => l.prefixo === 26);
  assert.ok(tabela.fecho.includes('256 − ' + l26.enderecos + ' = ' + l26.mascara.split('.')[3]));
});

test('tutorial 5: 7 hosts não cabem em /29, vão para /28', () => {
  const escolher = Explicacao.tutorial()[4];
  assert.equal(escolher.caso, '7 hosts não cabem em /29, que tem 6 úteis. Então use /28, com 14 úteis.');
  assert.deepEqual(escolher.setores.map((s) => [s.nome, s.hosts, s.prefixo]), [['Vendas', 50, 26], ['TI', 20, 27], ['RH', 10, 28]]);
});

test('tutorial 6: a soma do exemplo, conta por conta', () => {
  const somar = Explicacao.tutorial()[5];
  assert.equal(somar.base, '192.168.10.0/24');
  assert.deepEqual(somar.linhas.map((l) => [l.seta, l.soma]), [
    ['50 hosts → /26 (64 endereços) → 192.168.10.0/26', '0 + 64 = 64'],
    ['20 hosts → /27 (32 endereços) → 192.168.10.64/27', '64 + 32 = 96'],
    ['10 hosts → /28 (16 endereços) → 192.168.10.96/28', '96 + 16 = 112']
  ]);
  assert.equal(somar.proximo, '192.168.10.112');

  // O botão "Preencher com exemplo" põe no planejador o mesmo exemplo, e a conta dele bate.
  const plano = VLSM.calcular(Explicacao.exemploDoTutorial());
  assert.deepEqual(plano.erros, []);
  assert.deepEqual(plano.subredes.map((s) => s.rede + '/' + s.prefixo), somar.linhas.map((l) => l.rede));
  assert.equal(plano.livres[0].rede, somar.proximo);
});

// ---------- a conta em pedaços e a solução do desafio ----------

test('a conta de cada setor em pedaços, com e sem o gateway somado', () => {
  const tutorial = VLSM.calcular(Explicacao.exemploDoTutorial());
  assert.deepEqual(tutorial.subredes.map(Explicacao.cadeia), [
    ['50 hosts', '+ 2 = 52 endereços', 'bloco de 64 (2⁶)', '/26 (32 − 6)', '192.168.10.0/26'],
    ['20 hosts', '+ 2 = 22 endereços', 'bloco de 32 (2⁵)', '/27 (32 − 5)', '192.168.10.64/27'],
    ['10 hosts', '+ 2 = 12 endereços', 'bloco de 16 (2⁴)', '/28 (32 − 4)', '192.168.10.96/28']
  ]);

  const somado = VLSM.calcular({
    redeBase: '10.0.0.0/24',
    setores: [{ nome: 'Vendas', hosts: 30, vlan: 10 }, { nome: 'Link', hosts: 2 }],
    opcoes: { somarGateway: true }
  });
  assert.deepEqual(Explicacao.cadeia(somado.subredes[0]),
    ['30 hosts', '+ 1 gateway', '+ 2 = 33 endereços', 'bloco de 64 (2⁶)', '/26 (32 − 6)', '10.0.0.0/26']);
  // O link ponto a ponto não soma o gateway.
  assert.deepEqual(Explicacao.cadeia(somado.subredes[1]),
    ['2 hosts', '+ 2 = 4 endereços', 'bloco de 4 (2²)', '/30 (32 − 2)', '10.0.0.64/30']);
  // O passo a passo do planejador leva a mesma cadeia.
  assert.deepEqual(Explicacao.passos(somado)[1].cadeia, Explicacao.cadeia(somado.subredes[0]));
});

test('por que o bloco é esse e não o de baixo', () => {
  assert.equal(Explicacao.porQueEsseBloco(52, 64, 26),
    '52 endereços não cabem em 32 (/27), mas cabem em 64 (2⁶). O prefixo é /26, porque 32 − 6 = 26.');
  assert.equal(Explicacao.porQueEsseBloco(9, 16, 28),
    '9 endereços não cabem em 8 (/29), mas cabem em 16 (2⁴). O prefixo é /28, porque 32 − 4 = 28.');
  assert.equal(Explicacao.porQueEsseBloco(1002, 1024, 22),
    '1.002 endereços não cabem em 512 (/23), mas cabem em 1.024 (2¹⁰). O prefixo é /22, porque 32 − 10 = 22.');
  // Abaixo do /30 não há bloco menor para comparar.
  assert.equal(Explicacao.porQueEsseBloco(4, 4, 30), 'O menor bloco da conta é o de 4 (2²), um /30, e os 4 endereços cabem nele.');
  assert.equal(Explicacao.porQueEsseBloco(3, 4, 30), 'O menor bloco da conta é o de 4 (2²), um /30, e os 3 endereços cabem nele.');
});

test('solução do desafio: ordem, a conta de cada setor, onde ele começa e o que sobrou', () => {
  // Vendas 50, RH 10, TI 20 e Link WAN 2 em 192.168.1.0/24, conta feita à mão:
  // Vendas .0/26, TI .64/27, RH .96/28, Link WAN .112/30; sobram .116/30, .120/29 e .128/25.
  const plano = VLSM.calcular({
    redeBase: '192.168.1.0/24',
    setores: [{ nome: 'Vendas', hosts: 50 }, { nome: 'RH', hosts: 10 }, { nome: 'TI', hosts: 20 }, { nome: 'Link WAN', hosts: 2 }]
  });
  const passos = Explicacao.solucao(plano);
  assert.deepEqual(passos.map((p) => p.id), ['ordem', 'setor', 'setor', 'setor', 'setor', 'fim']);
  assert.deepEqual(passos[0].itens, ['Vendas, 50 hosts', 'TI, 20 hosts', 'RH, 10 hosts', 'Link WAN, 2 hosts']);

  const setores = passos.filter((p) => p.id === 'setor');
  assert.deepEqual(setores.map((p) => [p.nome, p.ordem, p.inicio, p.tamanho, p.resposta]), [
    ['Vendas', 0, 0, 64, '192.168.1.0/26'],
    ['TI', 2, 64, 32, '192.168.1.64/27'],
    ['RH', 1, 96, 16, '192.168.1.96/28'],
    ['Link WAN', 3, 112, 4, '192.168.1.112/30']
  ]);
  assert.deepEqual(setores[0].linhas, [
    '50 hosts + 2 (rede e broadcast) = 52 endereços.',
    '52 endereços não cabem em 32 (/27), mas cabem em 64 (2⁶). O prefixo é /26, porque 32 − 6 = 26.',
    'É o primeiro bloco, então começa no início da rede: 192.168.1.0.',
    'Vai de 192.168.1.0 a 192.168.1.63. A resposta é 192.168.1.0/26.'
  ]);
  assert.equal(setores[1].linhas[2], 'Começa onde o anterior terminou: 0 + 64 = 64, ou seja, 192.168.1.64.');
  assert.equal(setores[2].linhas[2], 'Começa onde o anterior terminou: 64 + 32 = 96, ou seja, 192.168.1.96.');
  assert.equal(setores[3].linhas[1], 'O menor bloco da conta é o de 4 (2²), um /30, e os 4 endereços cabem nele.');
  assert.equal(setores[3].linhas[3], 'Vai de 192.168.1.112 a 192.168.1.115. A resposta é 192.168.1.112/30.');
  assert.deepEqual(setores[0].cadeia, ['50 hosts', '+ 2 = 52 endereços', 'bloco de 64 (2⁶)', '/26 (32 − 6)', '192.168.1.0/26']);

  const fim = passos[5];
  assert.equal(fim.linhas[0], 'Os 4 blocos ocupam 116 dos 256 endereços da rede.');
  assert.equal(fim.linhas[1], 'Sobraram 140 endereços livres: 192.168.1.116/30, 192.168.1.120/29 e 192.168.1.128/25.');
  assert.match(fim.linhas[2], /A correção aceita qualquer divisão assim\.$/);

  const cheio = Explicacao.solucao(VLSM.calcular({ redeBase: '192.168.1.0/30', setores: [{ nome: 'Link', hosts: 2 }] }));
  assert.equal(cheio[cheio.length - 1].linhas[1], 'A rede foi usada por inteiro.');

  for (const p of passos) {
    const texto = [p.titulo, p.texto || ''].concat(p.itens || [], p.linhas || [], p.cadeia || []).join(' ');
    assert.doesNotMatch(texto, /[\u2013\u2014]/, p.titulo);
  }
});
