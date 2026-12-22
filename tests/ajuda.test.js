// Textos dos botões "?" do planejador.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const VLSM = require('../js/vlsm.js');
const Ajuda = require('../js/ajuda.js');
const Explicacao = require('../js/explicacao.js');
const EXEMPLO = require('../js/exemplo.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');

const RESULTADOS = ['resumo', 'comparacao', 'barra', 'livres', 'col-setor', 'col-hosts', 'col-rede', 'col-mascara',
  'col-gateway', 'col-faixa', 'col-broadcast', 'col-sobra'];

test('todo botão "?" da página tem texto, e todo texto tem botão', () => {
  const chaves = new Set();
  for (const m of (html + app).matchAll(/data-ajuda="([a-z-]+)"/g)) chaves.add(m[1]);
  for (const m of app.matchAll(/Balao\.botao\('([a-z-]+)'/g)) chaves.add(m[1]);
  const plano = VLSM.calcular(EXEMPLO);
  for (const chave of chaves) {
    assert.ok(Ajuda.campo(chave) || Ajuda.resultado(chave, plano), 'sem texto para ' + chave);
  }
  for (const chave of Object.keys(Ajuda.CAMPOS).concat(RESULTADOS)) {
    assert.ok(chaves.has(chave), 'texto sem botão: ' + chave);
  }
});

test('textos dos campos: título, parágrafos e sem travessão', () => {
  for (const [chave, ajuda] of Object.entries(Ajuda.CAMPOS)) {
    assert.ok(ajuda.titulo, chave);
    assert.ok(ajuda.texto.length > 0, chave);
    assert.doesNotMatch(ajuda.titulo + ajuda.texto.join(' '), /[\u2013\u2014]/, chave);
  }
});

test('resultados do exemplo do tutorial mostram a conta da primeira linha', () => {
  const plano = VLSM.calcular(Explicacao.exemploDoTutorial());
  const texto = (chave) => Ajuda.resultado(chave, plano).texto.join(' ');
  assert.match(texto('resumo'), /64 \+ 32 \+ 16 = 112/);
  assert.match(texto('resumo'), /256 − 112 = 144/);
  assert.match(texto('comparacao'), /3 × 64 = 192/);
  assert.match(texto('livres'), /192\.168\.10\.128\/25, recebe um setor novo de até 126 hosts/);
  assert.match(texto('col-rede'), /50 \+ 2 \(rede e broadcast\) = 52 endereços/);
  assert.match(texto('col-rede'), /64 \(2⁶\), então o prefixo é \/26 \(32 − 6\)/);
  assert.match(texto('col-mascara'), /255\.255\.255\.192\. No 4º octeto, 256 − 64 = 192\./);
  assert.match(texto('col-gateway'), /192\.168\.10\.0 \+ 1 = 192\.168\.10\.1\./);
  assert.match(texto('col-faixa'), /de 192\.168\.10\.1 \(rede \+ 1\) até 192\.168\.10\.62 \(broadcast − 1\)\. São 64 − 2 = 62 IPs\./);
  assert.match(texto('col-broadcast'), /192\.168\.10\.0 \+ 64 − 1 = 192\.168\.10\.63\./);
  assert.match(texto('col-sobra'), /62 úteis − 50 = 12\./);
});

test('resultados acompanham as opções: gateway no fim, gateway somado e bloco que não é o primeiro', () => {
  const plano = VLSM.calcular({
    redeBase: '10.0.0.0/16',
    setores: [{ nome: 'Link', hosts: 2 }, { nome: 'A', hosts: 1000 }],
    opcoes: { gateway: 'ultimo', somarGateway: true }
  });
  const texto = (chave) => Ajuda.resultado(chave, plano).texto.join(' ');
  // A linha de exemplo é a do setor A, que não é link ponto a ponto.
  assert.match(texto('col-hosts'), /Em A: 1\.000 \+ 1 = 1\.001\./);
  assert.match(texto('col-mascara'), /255\.255\.252\.0\. No 3º octeto, 256 − 4 = 252\./);
  assert.match(texto('col-gateway'), /10\.0\.3\.255 − 1 = 10\.0\.3\.254\./);
  assert.match(texto('col-sobra'), /1\.022 úteis − 1\.001 \(hosts e gateway\) = 21\./);

  const doisBlocos = VLSM.calcular({ redeBase: '192.168.1.0/24', setores: [{ nome: 'Link', hosts: 2 }, { nome: 'B', hosts: 2, vlan: 5 }] });
  // Os dois têm 2 hosts; o primeiro que não é link é o B, que começa depois do Link.
  assert.match(Ajuda.resultado('col-rede', doisBlocos).texto.join(' '), /começa onde o anterior terminou: 192\.168\.1\.0 \+ 4 = 192\.168\.1\.4\./);
});

test('sem comparação e sem espaço livre, os textos mudam', () => {
  const cheio = VLSM.calcular({ redeBase: '192.168.1.0/30', setores: [{ nome: 'Link', hosts: 2 }] });
  assert.equal(Ajuda.resultado('comparacao', cheio), null);
  assert.match(Ajuda.resultado('livres', cheio).texto[0], /ocuparam a rede base inteira/);
  assert.equal(Ajuda.resultado('nada', cheio), null);
  assert.equal(Ajuda.resultado('resumo', null), null);
});

test('bloco de cada linha do formulário: a conta do setor sozinho', () => {
  const vendas = Ajuda.blocoDoSetor({ nome: 'Vendas', vlan: '10', hosts: '50' }, false);
  assert.equal(vendas.prefixo, 26);
  assert.equal(vendas.tamanho, 64);
  assert.equal(vendas.titulo, 'Vendas: /26, 64 endereços');
  assert.deepEqual(vendas.texto, [
    '50 hosts + 2 (rede e broadcast) = 52 endereços.',
    '52 endereços não cabem em 32 (/27), mas cabem em 64 (2⁶). O prefixo é /26, porque 32 − 6 = 26.',
    'A máscara é 255.255.255.192. O endereço de cada rede sai na tabela do plano, do maior bloco para o menor.'
  ]);

  // 7 hosts: 9 endereços não cabem no /29 (8) e vão para o /28.
  const semNome = Ajuda.blocoDoSetor({ nome: '  ', vlan: '', hosts: '7' }, false);
  assert.equal(semNome.titulo, 'Este setor: /28, 16 endereços');

  // Com o gateway somado, entra 1 endereço a mais...
  const impressoras = Ajuda.blocoDoSetor({ nome: 'Impressoras', vlan: '40', hosts: '2' }, true);
  assert.equal(impressoras.prefixo, 29);
  assert.equal(impressoras.texto[0], '2 hosts + 1 (gateway) + 2 (rede e broadcast) = 5 endereços.');
  // ...menos no link ponto a ponto, que tem 2 hosts e nenhuma VLAN.
  const link = Ajuda.blocoDoSetor({ nome: 'WAN', vlan: '', hosts: '2' }, true);
  assert.equal(link.prefixo, 30);
  assert.equal(link.texto[0], '2 hosts + 2 (rede e broadcast) = 4 endereços.');
  assert.match(link.texto.join(' '), /link ponto a ponto/);

  for (const hosts of ['', 'abc', '0', '-3', '2,5', '5000000000']) {
    assert.equal(Ajuda.blocoDoSetor({ nome: 'X', vlan: '', hosts: hosts }, false), null, hosts);
  }
});

test('o bloco de cada linha bate com o do plano', () => {
  for (const somarGateway of [false, true]) {
    const estado = Object.assign({}, EXEMPLO, { opcoes: Object.assign({}, EXEMPLO.opcoes, { somarGateway: somarGateway }) });
    const plano = VLSM.calcular(estado);
    for (const s of plano.subredes) {
      const original = estado.setores[s.ordem];
      const bloco = Ajuda.blocoDoSetor({ nome: original.nome, vlan: original.vlan, hosts: original.hosts }, somarGateway);
      assert.equal(bloco.prefixo, s.prefixo, original.nome + (somarGateway ? ' com gateway' : ''));
      assert.doesNotMatch(bloco.titulo + bloco.texto.join(' '), /[\u2013\u2014]/);
    }
  }
});
