// Desafio de VLSM: exercícios com semente, datas de Brasília, correção e histórico.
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
  return resultado.itens.map((i) => [i.certo, i.erro, i.motivo]);
}

function ehPrivada(redeBase) {
  const ip = VLSM.ipParaNumero(redeBase.split('/')[0]);
  const dentro = (inicio, prefixo) => ip >= VLSM.ipParaNumero(inicio) && ip < VLSM.ipParaNumero(inicio) + VLSM.tamanhoDoBloco(prefixo);
  return dentro('10.0.0.0', 8) || dentro('172.16.0.0', 12) || dentro('192.168.0.0', 16);
}

function respostasCertas(ex) {
  const plano = Desafio.resolver(ex);
  return ex.setores.map((s, i) => {
    const r = plano.subredes.find((x) => x.ordem === i);
    return r.rede + '/' + r.prefixo;
  });
}

const em = (texto) => Date.parse(texto);

// ---------- geração ----------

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
      assert.ok(Desafio.temSolucao(ex));
      assert.ok(plano.usados >= plano.total * regras.ocupacao);
      assert.ok(new Set(plano.subredes.map((s) => s.tamanho)).size >= regras.distintos);
    }
  }
});

test('365 dias seguidos de desafio: todos com solução, numerados em sequência e diferentes do dia anterior', () => {
  let anterior = null;
  for (let i = 0; i < 365; i++) {
    const data = new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10);
    const ex = Desafio.desafioDoDia(data);
    assert.equal(ex.numero, i + 1);
    assert.ok(Desafio.temSolucao(ex), data + ' sem solução');
    assert.deepEqual(Desafio.corrigir(ex, respostasCertas(ex)).perfeito, true, data);
    if (anterior) {
      assert.notDeepEqual([ex.redeBase, ex.setores], [anterior.redeBase, anterior.setores], data + ' repetiu o dia anterior');
    }
    anterior = ex;
  }
});

// ---------- datas de Brasília ----------

test('o dia do desafio é o de Brasília, em qualquer fuso do aparelho', () => {
  const fusoOriginal = process.env.TZ;
  try {
    // 22:30 do dia 22 em Brasília é 01:30 do dia 23 em UTC.
    for (const fuso of ['America/Sao_Paulo', 'Europe/Lisbon', 'Asia/Tokyo', 'America/Manaus', 'Pacific/Kiritimati', 'UTC']) {
      process.env.TZ = fuso;
      assert.equal(Desafio.hoje(em('2026-12-23T01:30:00Z')), '2026-12-22', fuso);
      assert.equal(Desafio.hoje(new Date(em('2026-12-23T01:30:00Z'))), '2026-12-22', fuso);
    }
  } finally {
    if (fusoOriginal === undefined) delete process.env.TZ;
    else process.env.TZ = fusoOriginal;
  }
});

test('virada da meia-noite: 23:59:59 ainda é o desafio do dia, 00:00:00 já é o próximo', () => {
  assert.equal(Desafio.hoje(em('2026-12-23T02:59:59Z')), '2026-12-22');
  assert.equal(Desafio.hoje(em('2026-12-23T03:00:00Z')), '2026-12-23');
  assert.equal(Desafio.hoje(em('2027-01-01T02:59:59Z')), '2026-12-31');
  assert.equal(Desafio.hoje(em('2027-01-01T03:00:00Z')), '2027-01-01');

  const antes = Desafio.desafioDoDia(Desafio.hoje(em('2026-12-23T02:59:59Z')));
  const depois = Desafio.desafioDoDia(Desafio.hoje(em('2026-12-23T03:00:00Z')));
  assert.equal(antes.numero, 1);
  assert.equal(depois.numero, 2);
  assert.notDeepEqual(depois.setores, antes.setores);
});

test('mesmo dia, mesmo desafio, de manhã ou de noite', () => {
  const manha = Desafio.desafioDoDia(Desafio.hoje(em('2026-12-22T09:00:00Z'))); // 06:00 em Brasília
  const noite = Desafio.desafioDoDia(Desafio.hoje(em('2026-12-23T02:59:00Z'))); // 23:59 em Brasília
  assert.deepEqual(manha, noite);
});

test('a contagem regressiva vai até a próxima meia-noite de Brasília', () => {
  const virada = (texto) => new Date(Desafio.proximaVirada(em(texto))).toISOString();
  assert.equal(virada('2026-12-22T15:00:00Z'), '2026-12-23T03:00:00.000Z');
  assert.equal(virada('2026-12-23T02:59:59.500Z'), '2026-12-23T03:00:00.000Z');
  assert.equal(virada('2026-12-23T03:00:00Z'), '2026-12-24T03:00:00.000Z');
  assert.equal(virada('2026-12-31T20:00:00Z'), '2027-01-01T03:00:00.000Z');
  assert.equal(virada('2027-02-28T12:00:00Z'), '2027-03-01T03:00:00.000Z');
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

// ---------- correção ----------

test('a resposta pela ordem do maior para o menor está certa', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.0/26', '192.168.1.96/28', '192.168.1.64/27', '192.168.1.112/30']);
  assert.equal(r.acertos, 4);
  assert.equal(r.perfeito, true);
  assert.equal(r.outraOrdem, false);
  assert.deepEqual(motivos(r), [[true, null, ''], [true, null, ''], [true, null, ''], [true, null, '']]);
});

test('qualquer divisão válida também vale, em qualquer ordem', () => {
  const ex = exercicioFixo();
  const validas = [
    ['192.168.1.192/26', '192.168.1.32/28', '192.168.1.0/27', '192.168.1.48/30'],
    ['192.168.1.64/26', '192.168.1.240/28', '192.168.1.128/27', '192.168.1.4/30'],
    ['192.168.1.128/26', '192.168.1.16/28', '192.168.1.32/27', '192.168.1.252/30']
  ];
  for (const respostas of validas) {
    const r = Desafio.corrigir(ex, respostas);
    assert.equal(r.perfeito, true, respostas.join(' '));
    assert.equal(r.outraOrdem, true);
    assert.deepEqual(r.itens.map((i) => i.motivo), ['', '', '', '']);
  }
});

test('a máscara por extenso também é aceita', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.0 255.255.255.192', '192.168.1.96 /28', ' 192.168.1.64/27 ', '192.168.1.112/30']);
  assert.equal(r.acertos, 4);
});

test('cada erro vem com o tipo e o motivo, sem dar a resposta', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.32/26', '192.168.1.96/29', '192.168.1.64/26', '192.168.2.0/30']);
  assert.equal(r.acertos, 0);
  assert.deepEqual(motivos(r), [
    [false, 'invalido', '192.168.1.32 não é o começo de um /26. Os blocos /26 começam a cada 64 endereços.'],
    [false, 'pequeno', 'Não cabe: um /29 tem 6 endereços utilizáveis e o setor precisa de 10.'],
    [false, 'grande', 'Um /26 tem 62 endereços utilizáveis, e 20 hosts cabem num bloco menor.'],
    [false, 'fora', 'Fica fora da rede base, 192.168.1.0/24.']
  ]);
  assert.deepEqual(r.itens.map((i) => i.esperado), ['192.168.1.0/26', '192.168.1.96/28', '192.168.1.64/27', '192.168.1.112/30']);
  assert.deepEqual(Object.keys(Desafio.ERROS).sort(), ['fora', 'grande', 'invalido', 'pequeno', 'sobrepoe', 'vazio']);
  assert.equal(Desafio.ERROS.pequeno, 'Bloco pequeno demais');
  assert.equal(Desafio.ERROS.grande, 'Bloco maior que o necessário');
  assert.equal(Desafio.ERROS.sobrepoe, 'Sobrepõe outro setor');
  assert.equal(Desafio.ERROS.fora, 'Fora da rede base');
  assert.equal(Desafio.ERROS.invalido, 'Endereço de rede inválido');
});

test('o motivo nunca traz a resposta esperada', () => {
  for (let i = 0; i < 150; i++) {
    const ex = Desafio.treino('motivo' + i, ['facil', 'medio', 'dificil'][i % 3]);
    const certas = respostasCertas(ex);
    // Três jeitos de errar cada setor: bloco maior, desalinhado e menor.
    const variacoes = [
      certas.map((c) => { const [ip, p] = c.split('/'); return ip + '/' + (Number(p) - 1); }),
      certas.map((c) => { const [ip, p] = c.split('/'); return VLSM.numeroParaIp(VLSM.ipParaNumero(ip) + 1) + '/' + p; }),
      certas.map((c) => { const [ip, p] = c.split('/'); return ip + '/' + Math.min(Number(p) + 1, 32); })
    ];
    for (const respostas of variacoes) {
      for (const item of Desafio.corrigir(ex, respostas).itens) {
        if (item.certo) continue;
        assert.equal(item.motivo.includes(item.esperado), false, item.motivo);
      }
    }
  }
});

test('fora da rede base pesa mais que o tamanho errado', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['10.0.0.0/24', '192.168.2.96/29', '172.16.0.4/26']);
  assert.deepEqual(motivos(r).slice(0, 3), [
    [false, 'fora', 'Fica fora da rede base, 192.168.1.0/24.'],
    [false, 'fora', 'Fica fora da rede base, 192.168.1.0/24.'],
    [false, 'fora', 'Fica fora da rede base, 192.168.1.0/24.']
  ]);
});

test('respostas em branco ou mal escritas', () => {
  const ex = exercicioFixo();
  const casos = [
    ['', 'vazio', 'Ficou sem resposta.'],
    ['abc', 'invalido', 'Não entendi. Escreva a rede e o prefixo, como 192.168.1.64/27.'],
    ['300.1.1.1/24', 'invalido', 'Esse endereço não existe: são quatro números de 0 a 255 separados por ponto.'],
    ['192.168.1.0/40', 'invalido', 'O prefixo vai de /0 a /32.'],
    ['192.168.1.0 255.255.0.255', 'invalido', 'A máscara 255.255.0.255 não existe. Use o prefixo, como /27.'],
    ['192.168.1.0/31', 'pequeno', 'Na conta clássica, um /31 fica sem endereço útil depois de rede e broadcast. O menor bloco aqui é o /30.'],
    ['192.168.0.0/23', 'fora', 'Um /23 é maior que a rede base inteira, 192.168.1.0/24.']
  ];
  for (const [resposta, erro, motivo] of casos) {
    const item = Desafio.corrigir(ex, [resposta]).itens[0];
    assert.equal(item.certo, false, resposta);
    assert.equal(item.erro, erro, resposta);
    assert.equal(item.motivo, motivo, resposta);
  }
});

test('duas respostas no mesmo espaço ficam erradas', () => {
  const r = Desafio.corrigir(exercicioFixo(), ['192.168.1.0/26', '192.168.1.96/28', '192.168.1.32/27', '192.168.1.112/30']);
  assert.equal(r.acertos, 2);
  assert.deepEqual(motivos(r).slice(0, 3), [
    [false, 'sobrepoe', 'Invade o bloco de TI (192.168.1.32/27).'],
    [true, null, ''],
    [false, 'sobrepoe', 'Invade o bloco de Vendas (192.168.1.0/26).']
  ]);
});

// ---------- barra das respostas ----------

test('a barra mostra onde cada resposta cai na rede base', () => {
  const b = Desafio.blocosDasRespostas(exercicioFixo(), ['192.168.1.0/26', '', '192.168.1.32/27', '10.0.0.0/30']);
  assert.deepEqual(b.blocos.map((x) => [x.indice, x.inicio, x.largura, x.sobreposto]), [
    [0, 0, 0.25, true],
    [2, 0.125, 0.125, true]
  ]);
  assert.equal(b.ocupados, 64);
  assert.equal(b.total, 256);
  assert.equal(b.primeiro, '192.168.1.0');
  assert.equal(b.ultimo, '192.168.1.255');

  // Desalinhado aparece onde foi digitado; maior que a base é cortado nela.
  const c = Desafio.blocosDasRespostas(exercicioFixo(), ['192.168.1.70/27', 'abc', '192.168.0.0/23']);
  assert.deepEqual(c.blocos.map((x) => [x.indice, x.inicio, x.largura]), [[0, 70 / 256, 32 / 256], [2, 0, 1]]);
  assert.equal(c.ocupados, 256);
});

// ---------- histórico e compartilhamento ----------

test('o histórico conta só o desafio feito no próprio dia, e a sequência só os concluídos', () => {
  const dias = {
    '2026-12-20': { v: 2, concluido: true, segundos: 200, erros: 1, jogadoEm: '2026-12-20' },
    '2026-12-21': { v: 2, concluido: true, segundos: 150, erros: 0, jogadoEm: '2026-12-21' },
    '2026-12-22': { v: 2, concluido: true, segundos: 120, erros: 2, jogadoEm: '2026-12-22' },
    // Desafio antigo aberto por link em outro dia: não conta.
    '2026-12-18': { v: 2, concluido: true, segundos: 90, erros: 0, jogadoEm: '2026-12-19' }
  };
  assert.deepEqual(Desafio.estatisticas(dias, '2026-12-22'), {
    jogados: 3, concluidos: 3, sequencia: 3, melhorSequencia: 3, melhorTempo: 120
  });
  // Ainda não jogou hoje: a sequência de ontem continua valendo.
  assert.equal(Desafio.estatisticas(dias, '2026-12-23').sequencia, 3);
  // Pulou um dia: a sequência zera, a melhor fica.
  const depois = Desafio.estatisticas(dias, '2026-12-24');
  assert.equal(depois.sequencia, 0);
  assert.equal(depois.melhorSequencia, 3);
  // Desistiu hoje: a sequência zera.
  const desistiu = Object.assign({}, dias, {
    '2026-12-23': { v: 2, concluido: false, desistiu: true, segundos: 400, erros: 5, jogadoEm: '2026-12-23' }
  });
  assert.deepEqual(Desafio.estatisticas(desistiu, '2026-12-23'), {
    jogados: 4, concluidos: 3, sequencia: 0, melhorSequencia: 3, melhorTempo: 120
  });
  assert.deepEqual(Desafio.estatisticas({}, '2026-12-22'), {
    jogados: 0, concluidos: 0, sequencia: 0, melhorSequencia: 0, melhorTempo: null
  });
});

test('registro antigo, de uma conferência só, continua abrindo', () => {
  const ex = Desafio.desafioDoDia('2026-12-22');
  const certas = respostasCertas(ex);
  const tudoCerto = Desafio.normalizarRegistro({ acertos: 6, total: 6, segundos: 95, jogadoEm: '2026-12-22', respostas: certas }, ex);
  assert.equal(tudoCerto.v, 2);
  assert.equal(tudoCerto.concluido, true);
  assert.equal(tudoCerto.erros, 0);
  assert.deepEqual(tudoCerto.conferencias, [[true, true, true, true, true, true]]);

  const comErro = certas.slice();
  comErro[0] = '';
  const parcial = Desafio.normalizarRegistro({ acertos: 5, total: 6, segundos: 80, jogadoEm: '2026-12-22', respostas: comErro }, ex);
  assert.equal(parcial.concluido, false);
  assert.equal(parcial.acertos, 5);
  assert.equal(Desafio.estatisticas({ '2026-12-22': { acertos: 5, total: 6, segundos: 80, jogadoEm: '2026-12-22' } }, '2026-12-22').concluidos, 0);
});

test('desafios anteriores: de ontem até o #1, sem o de hoje', () => {
  assert.deepEqual(Desafio.desafiosAnteriores('2026-12-22', {}, []), []);
  assert.deepEqual(Desafio.desafiosAnteriores('2026-12-01', {}, []), []);
  assert.deepEqual(Desafio.desafiosAnteriores('não é data', {}, []), []);
  assert.deepEqual(Desafio.desafiosAnteriores('2026-12-23', undefined, undefined), [
    { data: '2026-12-22', numero: 1, situacao: 'novo', segundos: null, erros: null, noDia: false }
  ]);

  // Na virada do ano, as datas seguem o calendário e o número segue a data.
  const janeiro = Desafio.desafiosAnteriores('2027-01-05', {}, []);
  assert.equal(janeiro.length, 14);
  assert.deepEqual(janeiro.slice(0, 6).map((d) => d.data),
    ['2027-01-04', '2027-01-03', '2027-01-02', '2027-01-01', '2026-12-31', '2026-12-30']);
  assert.deepEqual(janeiro.map((d) => d.numero), [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  for (const d of janeiro) assert.equal(d.numero, Desafio.numeroDoDesafio(d.data));
  // 2028 é bissexto: o 29 de fevereiro aparece.
  assert.equal(Desafio.desafiosAnteriores('2028-03-01', {}, [])[0].data, '2028-02-29');
});

test('desafios anteriores: a situação de cada dia vem dos registros salvos, que não mudam', () => {
  const dias = {
    '2026-12-22': { v: 2, concluido: true, desistiu: false, segundos: 135, erros: 1, jogadoEm: '2026-12-22' },
    // Jogado por link dias depois: aparece na lista, mas não conta no histórico.
    '2026-12-23': { v: 2, concluido: false, desistiu: true, segundos: 400, erros: 3, jogadoEm: '2026-12-25' },
    // Registros antigos, de uma conferência só.
    '2026-12-24': { acertos: 6, total: 6, segundos: 95, jogadoEm: '2026-12-24' },
    '2026-12-25': { acertos: 4, total: 6, segundos: 80, jogadoEm: '2026-12-25' },
    // O de hoje fica fora da lista.
    '2026-12-28': { v: 2, concluido: true, segundos: 60, erros: 0, jogadoEm: '2026-12-28' }
  };
  const copia = JSON.parse(JSON.stringify(dias));
  const lista = Desafio.desafiosAnteriores('2026-12-28', dias, ['2026-12-26', '2026-12-22', '2026-12-28']);
  assert.deepEqual(dias, copia);

  const por = Object.fromEntries(lista.map((d) => [d.data, d]));
  assert.deepEqual(lista.map((d) => d.data), ['2026-12-27', '2026-12-26', '2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22']);
  assert.deepEqual(por['2026-12-22'], { data: '2026-12-22', numero: 1, situacao: 'concluido', segundos: 135, erros: 1, noDia: true });
  // Quem já terminou não volta para "em andamento".
  assert.equal(por['2026-12-23'].situacao, 'desistiu');
  assert.equal(por['2026-12-23'].noDia, false);
  assert.deepEqual([por['2026-12-24'].situacao, por['2026-12-24'].erros, por['2026-12-24'].segundos], ['concluido', 0, 95]);
  assert.equal(por['2026-12-25'].situacao, 'incompleto');
  assert.equal(por['2026-12-26'].situacao, 'andamento');
  assert.equal(por['2026-12-27'].situacao, 'novo');
  // O histórico continua contando só o que foi feito no próprio dia.
  assert.equal(Desafio.estatisticas(dias, '2026-12-28').jogados, 4);
});

test('texto para compartilhar: tempo, erros e conferências, sem respostas e sem emoji', () => {
  const ex = Desafio.desafioDoDia('2026-12-22');
  const partida = {
    segundos: 192,
    erros: 2,
    conferencias: [
      [false, true, true, false, true, true],
      [true, true, true, false, true, true],
      [true, true, true, true, true, true]
    ]
  };
  const texto = Desafio.textoParaCompartilhar(ex, partida);
  assert.equal(texto, [
    'Desafio de VLSM #1 · 22/12/2026',
    'Dividi uma rede /24 entre 6 setores em 3:12, com 2 erros.',
    '□■■□■■',
    '■■■□■■',
    '■■■■■■',
    'Consegue mais rápido? https://peclat.github.io/planejador-vlsm/#desafio=2026-12-22'
  ].join('\n'));
  // Nem as respostas nem a rede base: quem vê o post não faz a conta antes do Jogar.
  for (const resposta of respostasCertas(ex)) assert.equal(texto.includes(resposta), false);
  assert.equal(texto.includes(ex.redeBase.split('/')[0]), false);
  for (const setor of ex.setores) assert.equal(texto.includes(setor.nome), false);
  assert.equal(/\p{Extended_Pictographic}/u.test(texto), false);
  assert.doesNotMatch(texto, /[\u2013\u2014]/);

  const treino = Desafio.treino('k3f9a2', 'dificil');
  const linhas = Desafio.textoParaCompartilhar(treino, {
    segundos: 3725, erros: 0, conferencias: [treino.setores.map(() => true)]
  }).split('\n');
  assert.equal(linhas[0], 'Treino de VLSM · nível difícil');
  assert.equal(linhas[1], 'Dividi uma rede ' + Desafio.prefixoDaBase(treino) + ' entre ' + treino.setores.length + ' setores em 1:02:05, sem erros.');
  assert.equal(linhas[3], 'Tente o mesmo exercício: https://peclat.github.io/planejador-vlsm/#treino=k3f9a2&nivel=dificil');

  // Muitas conferências: o texto mostra só as últimas 8.
  const muitas = Array.from({ length: 12 }, (_, i) => [i === 11, true]);
  const longo = Desafio.textoParaCompartilhar(exercicioFixo(), { segundos: 60, erros: 11, conferencias: muitas }).split('\n');
  assert.equal(longo[1].endsWith('em 1:00, com 11 erros.'), true);
  assert.equal(longo[2], '(12 conferências; as 8 últimas:)');
  assert.equal(longo.length, 2 + 1 + 8 + 1);
  assert.equal(longo[10], '■■');
  assert.equal(Desafio.textoDosErros(1), '1 erro');
  assert.equal(Desafio.comErros(1), 'com 1 erro');
  assert.equal(Desafio.comErros(0), 'sem erros');
});

test('semente nova só com letras e números', () => {
  const sorteios = [0, 0.5, 0.99, 0.1, 0.2, 0.3];
  let i = 0;
  assert.equal(Desafio.novaSemente(() => sorteios[i++]), '0iz37a');
  assert.match(Desafio.novaSemente(), /^[0-9a-z]{6}$/);
});
