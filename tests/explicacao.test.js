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
  assert.deepEqual(passos[0].itens.slice(0, 3), ['Visitante Matriz, 50 hosts', 'Operacional, 28 hosts', 'Administração, 25 hosts']);

  const primeiro = passos[1];
  assert.equal(primeiro.titulo, 'Visitante Matriz, 50 hosts');
  assert.equal(primeiro.linhas[2], 'O primeiro bloco começa no início da rede base: 192.168.10.0/26.');

  const administracao = passos[3];
  assert.equal(administracao.titulo, 'Administração, 25 hosts');
  assert.deepEqual(administracao.linhas, [
    '25 hosts + rede + broadcast = 27 endereços.',
    'A menor potência de 2 que cabe 27 é 32 (2⁵). São 5 bits de host, então o prefixo é /27 (32 − 5).',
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
  assert.equal(link.linhas[1], 'A menor potência de 2 que cabe 4 é 4 (2²). São 2 bits de host, então o prefixo é /30 (32 − 2).');

  assert.deepEqual(passos[10].linhas, [
    'Ficaram livres 20 endereços: 192.168.10.236/30 e 192.168.10.240/28.',
    'O maior bloco livre, 192.168.10.240/28, recebe um setor novo de até 14 hosts.',
    'Sem VLSM, com 9 redes iguais de /26, seriam 576 endereços, e o /24 só tem 256. Com VLSM, cabe com 236.'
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
