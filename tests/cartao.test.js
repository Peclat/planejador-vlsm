// Imagem do resultado: os textos que vão desenhados nela.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Desafio = require('../js/desafio.js');
const Cartao = require('../js/cartao.js');

function textos(c) {
  return [c.rotulo, c.titulo, c.data, c.enunciado, c.tempo, c.legenda, c.chamada, c.endereco, c.descricao]
    .concat(c.numeros.map((n) => n.rotulo + ' ' + n.valor)).join('\n');
}

test('imagem do desafio do dia: número, data, tempo, erros e conferências', () => {
  const ex = Desafio.desafioDoDia('2026-12-22');
  const n = ex.setores.length;
  const conferencias = [
    ex.setores.map((s, i) => i !== 0),
    ex.setores.map((s, i) => i !== 3),
    ex.setores.map(() => true)
  ];
  const c = Cartao.conteudo(ex, { segundos: 192, erros: 2, conferencias: conferencias }, { sequencia: 3 });
  assert.equal(c.rotulo, 'DESAFIO DE VLSM DO DIA');
  assert.equal(c.titulo, '#1');
  assert.equal(c.data, '22 de dezembro de 2026');
  assert.equal(c.enunciado, 'Uma rede /24 dividida entre ' + n + ' setores');
  assert.equal(c.tempo, '3:12');
  assert.deepEqual(c.numeros, [
    { rotulo: 'Erros', valor: '2' },
    { rotulo: 'Conferências', valor: '3' },
    { rotulo: 'Sequência', valor: '3 dias' }
  ]);
  assert.deepEqual(c.conferencias, conferencias);
  assert.equal(c.antes, 0);
  assert.equal(c.chamada, 'Consegue mais rápido?');
  assert.equal(c.endereco, 'peclat.github.io/planejador-vlsm');
  assert.equal(c.descricao, 'Resultado do desafio de VLSM #1, de 22 de dezembro de 2026: 3:12, com 2 erros, 3 conferências.');

  // Nem a rede base, nem os setores, nem as respostas: quem vê o post ainda joga valendo.
  const tudo = textos(c);
  assert.equal(tudo.includes(ex.redeBase.split('/')[0]), false);
  for (const setor of ex.setores) assert.equal(tudo.includes(setor.nome), false, setor.nome);
  const plano = Desafio.resolver(ex);
  for (const s of plano.subredes) assert.equal(tudo.includes(s.rede), false);
  assert.doesNotMatch(tudo, /[\u2013\u2014]/);
  assert.equal(/\p{Extended_Pictographic}/u.test(tudo), false);
});

test('sequência só no desafio do dia, e no máximo 6 linhas de conferência', () => {
  const ex = Desafio.desafioDoDia('2026-12-22');
  const semSequencia = Cartao.conteudo(ex, { segundos: 40, erros: 0, conferencias: [ex.setores.map(() => true)] }, {});
  assert.deepEqual(semSequencia.numeros.map((x) => x.rotulo), ['Erros', 'Conferências']);
  assert.equal(semSequencia.descricao.endsWith(': 0:40, sem erros, 1 conferência.'), true);

  const treino = Desafio.treino('k3f9a2', 'dificil');
  const t = Cartao.conteudo(treino, { segundos: 65, erros: 0, conferencias: [treino.setores.map(() => true)] }, { sequencia: 5 });
  assert.equal(t.rotulo, 'TREINO DE VLSM');
  assert.equal(t.titulo, 'Nível difícil');
  assert.equal(t.data, 'Exercício de treino');
  assert.equal(t.chamada, 'Tente o mesmo exercício.');
  assert.deepEqual(t.numeros.map((x) => x.rotulo), ['Erros', 'Conferências']);
  assert.equal(t.descricao, 'Resultado de um treino de VLSM, nível difícil: 1:05, sem erros, 1 conferência.');

  // 9 conferências: a imagem desenha as 6 últimas e avisa das 3 de antes.
  const nove = Array.from({ length: 9 }, (_, i) => ex.setores.map((s, j) => i === 8 || j > 0));
  const longo = Cartao.conteudo(ex, { segundos: 600, erros: 8, conferencias: nove }, { sequencia: 1 });
  assert.equal(longo.conferencias.length, Cartao.MAX_LINHAS);
  assert.deepEqual(longo.conferencias, nove.slice(-6));
  assert.equal(longo.antes, 3);
  assert.equal(longo.numeros[1].valor, '9');
  assert.equal(longo.numeros[2].valor, '1 dia');
});
