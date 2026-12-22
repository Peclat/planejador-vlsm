// Desafio de VLSM: exercícios com semente, correção e histórico.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const VLSM = require('../js/vlsm.js');
const Desafio = require('../js/desafio.js');

// Rede pequena com a resposta conferida à mão:
// Vendas .0/26, TI .64/27, RH .96/28 e Link WAN .112/30.
function exercicioFixo() {
  return {
    tipo: 'treino',
    semente: 'fixo',
    nivel: 'medio',
    redeBase: '192.168.1.0/24',
    setores: [
      { nome: 'Vendas', hosts: 50 },
      { nome: 'RH', hosts: 10 },
      { nome: 'TI', hosts: 20 },
      { nome: 'Link WAN', hosts: 2 }
    ]
  };
}

function motivos(resultado) {
  return resultado.itens.map((i) => [i.certo, i.motivo]);
}

function ehPrivada(redeBase) {
  const ip = VLSM.ipParaNumero(redeBase.split('/')[0]);
  const dentro = (inicio, prefixo) => ip >= VLSM.ipParaNumero(inicio) && ip < VLSM.ipParaNumero(inicio) + VLSM.tamanhoDoBloco(prefixo);
  return dentro('10.0.0.0', 8) || dentro('172.16.0.0', 12) || dentro('192.168.0.0', 16);
}

test('o desafio #1 não muda: o gerador é o mesmo para todo mundo', () => {
  const ex = Desafio.desafioDoDia('2026-12-22');
  assert.equal(ex.numero, 1);
  assert.equal(ex.tipo, 'desafio');
  assert.equal(ex.nivel, 'medio');
  assert.equal(ex.redeBase, '172.27.61.0/24');
  assert.deepEqual(ex.setores, [
    { nome: 'Secretaria', hosts: 7 },
    { nome: 'Operacional', hosts: 62 },
    { nome: 'Estoque', hosts: 15 },
    { nome: 'Logística', hosts: 38 },
    { nome: 'TI', hosts: 3 },
    { nome: 'Contabilidade', hosts: 7 }
  ]);
});

test('a mesma semente dá o mesmo exercício; outra semente ou outro nível, outro exercício', () => {
  assert.deepEqual(Desafio.treino('abc123', 'dificil'), Desafio.treino('abc123', 'dificil'));
  assert.notDeepEqual(Desafio.treino('abc123', 'dificil').setores, Desafio.treino('abc124', 'dificil').setores);
  assert.notDeepEqual(Desafio.treino('abc123', 'medio').setores, Desafio.treino('abc123', 'facil').setores);
  assert.equal(Desafio.treino('abc123', 'qualquer').nivel, 'medio');
});

test('todo exercício gerado tem solução e segue as regras do nível', () => {
  for (const nivel of ['facil', 'medio', 'dificil']) {
    const regras = Desafio.NIVEIS[nivel];
    for (let i = 0; i < 400; i++) {
      const ex = Desafio.treino('t' + i, nivel);
      const base = VLSM.lerRedeBase(ex.redeBase);
      assert.equal(base.erro, undefined);
      assert.equal(base.aviso, undefined, ex.redeBase + ' precisa ser endereço de rede');
      assert.ok(ehPrivada(ex.redeBase), ex.redeBase + ' precisa ser privada');
      assert.ok(regras.prefixos.includes(base.prefixo));

      const n = ex.setores.length;
      assert.ok(n >= regras.setores[0] && n <= regras.setores[1]);
      assert.equal(new Set(ex.setores.map((s) => VLSM.nomeCisco(s.nome))).size, n, 'nome repetido em ' + ex.redeBase);
      assert.ok(ex.setores.filter((s) => s.hosts === 2).length <= 1, 'no máximo um link');

      const plano = Desafio.resolver(ex);
      assert.deepEqual(plano.erros, []);
      assert.ok(plano.usados >= plano.total * regras.ocupacao);
      assert.ok(new Set(plano.subredes.map((s) => s.tamanho)).size >= regras.distintos);
    }
  }
});

test('um ano de desafios do dia, todos com solução e numerados em sequência', () => {
  for (let i = 0; i < 365; i++) {
    const data = new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10);
    const ex = Desafio.desafioDoDia(data);
    assert.equal(ex.numero, i + 1);
    assert.deepEqual(Desafio.resolver(ex).erros, []);
  }
});

test('a resposta pela ordem do maior para o menor é a do planejador', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.0/26', '192.168.1.96/28', '192.168.1.64/27', '192.168.1.112/30']);
  assert.equal(r.acertos, 4);
  assert.equal(r.perfeito, true);
  assert.deepEqual(motivos(r), [[true, ''], [true, ''], [true, ''], [true, '']]);
});

test('outra distribuição válida também vale', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.192/26', '192.168.1.32/28', '192.168.1.0/27', '192.168.1.48/30']);
  assert.equal(r.acertos, 4);
  assert.deepEqual(r.itens.map((i) => i.motivo), [
    'A ordem do maior para o menor daria 192.168.1.0/26, mas a sua também vale: não sobrepõe nada.',
    'A ordem do maior para o menor daria 192.168.1.96/28, mas a sua também vale: não sobrepõe nada.',
    'A ordem do maior para o menor daria 192.168.1.64/27, mas a sua também vale: não sobrepõe nada.',
    'A ordem do maior para o menor daria 192.168.1.112/30, mas a sua também vale: não sobrepõe nada.'
  ]);
});

test('a máscara por extenso também é aceita', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.0 255.255.255.192', '192.168.1.96 /28', ' 192.168.1.64/27 ', '192.168.1.112/30']);
  assert.equal(r.acertos, 4);
});

test('cada erro vem com o motivo', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.32/26', '192.168.1.96/29', '192.168.1.64/26', '192.168.2.0/30']);
  assert.equal(r.acertos, 0);
  assert.deepEqual(motivos(r), [
    [false, '192.168.1.32 não é o começo de um /26. Os blocos /26 começam a cada 64 endereços, e esse IP fica dentro de 192.168.1.0/26.'],
    [false, 'Não cabe: um /29 tem 6 endereços utilizáveis e o setor precisa de 10.'],
    [false, 'Cabe, mas desperdiça: um /27, com 30 utilizáveis, já bastava.'],
    [false, 'Fica fora da rede base, 192.168.1.0/24.']
  ]);
  assert.deepEqual(r.itens.map((i) => i.esperado), ['192.168.1.0/26', '192.168.1.96/28', '192.168.1.64/27', '192.168.1.112/30']);
});

test('fora da rede base pesa mais que o tamanho errado', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['10.0.0.0/24', '192.168.2.96/29', '172.16.0.4/26']);
  assert.deepEqual(motivos(r).slice(0, 3), [
    [false, 'Fica fora da rede base, 192.168.1.0/24.'],
    [false, 'Fica fora da rede base, 192.168.1.0/24.'],
    [false, 'Fica fora da rede base, 192.168.1.0/24.']
  ]);
});

test('respostas em branco ou mal escritas', () => {
  const ex = exercicioFixo();
  const casos = [
    ['', 'Ficou sem resposta.'],
    ['abc', 'Não entendi. Escreva a rede e o prefixo, como 192.168.1.64/27.'],
    ['300.1.1.1/24', 'Esse endereço não existe: são quatro números de 0 a 255 separados por ponto.'],
    ['192.168.1.0/40', 'O prefixo vai de /0 a /32.'],
    ['192.168.1.0 255.255.0.255', 'A máscara 255.255.0.255 não existe. Use o prefixo, como /27.'],
    ['192.168.1.0/31', 'Na conta clássica, um /31 fica sem endereço útil depois de rede e broadcast. O menor bloco aqui é o /30.'],
    ['192.168.0.0/23', 'Um /23 é maior que a rede base inteira, 192.168.1.0/24.']
  ];
  for (const [resposta, motivo] of casos) {
    const item = Desafio.corrigir(ex, [resposta]).itens[0];
    assert.equal(item.certo, false, resposta);
    assert.equal(item.motivo, motivo, resposta);
  }
});

test('duas respostas no mesmo espaço ficam erradas', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.0/26', '192.168.1.96/28', '192.168.1.32/27', '192.168.1.112/30']);
  assert.equal(r.acertos, 2);
  assert.deepEqual(motivos(r).slice(0, 3), [
    [false, 'Sobrepõe a resposta de TI (192.168.1.32/27).'],
    [true, ''],
    [false, 'Sobrepõe a resposta de Vendas (192.168.1.0/26).']
  ]);
});

test('o histórico conta só o desafio feito no próprio dia', () => {
  const dias = {
    '2026-12-20': { acertos: 5, total: 5, segundos: 200, jogadoEm: '2026-12-20' },
    '2026-12-21': { acertos: 3, total: 5, segundos: 150, jogadoEm: '2026-12-21' },
    '2026-12-22': { acertos: 6, total: 6, segundos: 120, jogadoEm: '2026-12-22' },
    '2026-12-18': { acertos: 5, total: 5, segundos: 90, jogadoEm: '2026-12-19' }
  };
  assert.deepEqual(Desafio.estatisticas(dias, '2026-12-22'), {
    jogados: 3, perfeitos: 2, sequencia: 3, melhorSequencia: 3, melhorTempo: 120
  });
  // Ainda não jogou hoje: a sequência de ontem continua valendo.
  assert.equal(Desafio.estatisticas(dias, '2026-12-23').sequencia, 3);
  // Pulou um dia: a sequência zera, a melhor fica.
  const depois = Desafio.estatisticas(dias, '2026-12-24');
  assert.equal(depois.sequencia, 0);
  assert.equal(depois.melhorSequencia, 3);
  assert.deepEqual(Desafio.estatisticas({}, '2026-12-22'), {
    jogados: 0, perfeitos: 0, sequencia: 0, melhorSequencia: 0, melhorTempo: null
  });
});

test('texto para compartilhar, sem emoji', () => {
  const ex = Desafio.desafioDoDia('2026-12-22');
  const plano = Desafio.resolver(ex);
  const respostas = ex.setores.map((s, i) => {
    const r = plano.subredes.find((x) => x.ordem === i);
    return r.rede + '/' + r.prefixo;
  });
  respostas[2] = '';
  const texto = Desafio.textoParaCompartilhar(ex, Desafio.corrigir(ex, respostas), 161);
  assert.equal(texto, [
    'Desafio VLSM #1 · 22/12/2026',
    '5/6 sub-redes certas em 2:41',
    '■■□■■■',
    'Tente também: https://peclat.github.io/planejador-vlsm/#desafio=2026-12-22'
  ].join('\n'));
  assert.equal(/\p{Extended_Pictographic}/u.test(texto), false);

  const treino = Desafio.treino('k3f9a2', 'dificil');
  const linhas = Desafio.textoParaCompartilhar(treino, Desafio.corrigir(treino, []), 3725).split('\n');
  assert.equal(linhas[0], 'Treino de VLSM · nível difícil');
  assert.equal(linhas[1], '0/' + treino.setores.length + ' sub-redes certas em 1:02:05');
  assert.equal(linhas[3], 'Tente também: https://peclat.github.io/planejador-vlsm/#treino=k3f9a2&nivel=dificil');
});

test('datas e tempo', () => {
  assert.equal(Desafio.numeroDoDesafio('2026-12-23'), 2);
  assert.equal(Desafio.numeroDoDesafio('2027-01-01'), 11);
  assert.equal(Desafio.diaNumero('2026-02-30'), null);
  assert.equal(Desafio.diaNumero('22/12/2026'), null);
  assert.equal(Desafio.dataBR('2026-12-22'), '22/12/2026');
  assert.equal(Desafio.dataISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(Desafio.formatarTempo(0), '0:00');
  assert.equal(Desafio.formatarTempo(61), '1:01');
  assert.equal(Desafio.formatarTempo(3725), '1:02:05');
});

test('semente nova só com letras e números', () => {
  const sorteios = [0, 0.5, 0.99, 0.1, 0.2, 0.3];
  let i = 0;
  assert.equal(Desafio.novaSemente(() => sorteios[i++]), '0iz37a');
  assert.match(Desafio.novaSemente(), /^[0-9a-z]{6}$/);
});
