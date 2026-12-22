/*
 * A solução do desafio passo a passo, na própria aba do desafio: um setor
 * por vez, com a conta em pedaços, a resposta da pessoa ao lado da certa e
 * a barra da rede base se preenchendo. Aparece quando o jogo termina, pelo
 * botão "Ver a conta passo a passo", e abre sozinha quando a pessoa desiste.
 * Os textos vêm de Explicacao.solucao().
 */
(function () {
  'use strict';

  const Desafio = globalThis.Desafio;
  const Explicacao = globalThis.Explicacao;
  const VLSM = globalThis.VLSM;
  const $ = (seletor) => document.querySelector(seletor);

  let el = null;
  let passos = [];
  let atual = 0;
  let itens = [];
  let total = 1;
  let acoes = {};

  function criar(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto != null) no.textContent = texto;
    return no;
  }

  // Contas como "0 + 64 = 64" não quebram no meio da linha.
  function semQuebra(texto) {
    return texto.replace(/ ([−+=×]) /g, '\u00a0$1\u00a0');
  }

  function semMovimento() {
    return Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function anunciar(texto) {
    el.anuncio.textContent = '';
    setTimeout(function () { el.anuncio.textContent = texto; }, 30);
  }

  function desenharTrilha() {
    el.trilha.textContent = '';
    passos.forEach(function (p, i) {
      const li = criar('li');
      const botao = criar('button', 'tutorial-trilha-botao', String(i + 1));
      botao.type = 'button';
      botao.dataset.passo = String(i);
      botao.setAttribute('aria-label', 'Passo ' + (i + 1) + ': ' + p.titulo);
      li.append(botao);
      el.trilha.append(li);
    });
  }

  // O que a pessoa respondeu para o setor do passo, ao lado da solução.
  function suaResposta(p) {
    const item = itens[p.ordem];
    const linha = criar('p', 'solucao-sua');
    if (!item) return linha;
    linha.append(criar('span', 'solucao-sua-rotulo', 'Sua resposta: '));
    if (!item.resposta) {
      linha.append('ficou em branco.');
      linha.classList.add('errada');
      return linha;
    }
    linha.append(criar('code', '', item.resposta));
    if (item.certo) {
      linha.classList.add('certa');
      linha.append(item.normalizada === p.resposta ? ', certa.' : ', certa também: outro lugar livre do mesmo tamanho.');
    } else {
      linha.classList.add('errada');
      linha.append(', ' + (Desafio.ERROS[item.erro] || 'errada').toLowerCase() + '.');
    }
    return linha;
  }

  // Onde o número da marca fica na régua, em pixels: o 0 alinha pela
  // esquerda, o fim da rede pela direita e o resto pelo centro.
  function espacoDaMarca(m, largura) {
    const texto = VLSM.milhar(m);
    const w = texto.length * 7.5 + 2; // fonte mono de 12 px
    const x = (m / total) * largura;
    if (m === 0) return { m: m, de: x, ate: x + w };
    if (m === total) return { m: m, de: x - w, ate: x };
    return { m: m, de: x - w / 2, ate: x + w / 2 };
  }

  // Barra da rede base: os blocos já distribuídos até o passo, com o do passo em destaque.
  function desenharBarra(p, animar) {
    el.barra.textContent = '';
    el.regua.textContent = '';
    const setores = passos.filter(function (x) { return x.id === 'setor'; });
    const ate = p.id === 'ordem' ? -1 : p.id === 'fim' ? setores.length - 1 : p.indice;
    el.barra.classList.toggle('completa', p.id === 'fim');
    // As marcas por ordem de importância: começo e fim do bloco do passo,
    // depois o começo e o fim da rede, depois as divisas dos outros blocos.
    const marcas = [];
    const outras = [];
    setores.forEach(function (s) {
      if (s.indice > ate) return;
      const doPasso = s.indice === ate && p.id === 'setor';
      const bloco = criar('div', 'solucao-bloco' + (doPasso ? ' atual' : ''));
      bloco.style.left = (s.inicio / total) * 100 + '%';
      bloco.style.width = (s.tamanho / total) * 100 + '%';
      bloco.append(criar('span', 'solucao-rotulo', s.nome));
      if (doPasso && animar && !semMovimento()) bloco.classList.add('entra');
      el.barra.append(bloco);
      if (doPasso) marcas.push(s.inicio, s.inicio + s.tamanho);
      else if (p.id === 'fim') outras.push(s.inicio, s.inicio + s.tamanho);
    });
    marcas.push(0, total);
    // Com a seção escondida a largura é 0; a régua é refeita ao abrir.
    const largura = el.barra.clientWidth || 640;
    const postas = [];
    for (const m of marcas.concat(outras)) {
      if (postas.some(function (x) { return x.m === m; })) continue;
      const espaco = espacoDaMarca(m, largura);
      const encosta = postas.some(function (x) { return espaco.de < x.ate + 6 && espaco.ate > x.de - 6; });
      if (!encosta) postas.push(espaco);
    }
    postas.sort(function (a, b) { return a.m - b.m; });
    for (const x of postas) {
      const marca = criar('span', x.m === total ? 'fim' : x.m === 0 ? 'inicio' : '', VLSM.milhar(x.m));
      marca.style.left = (x.m / total) * 100 + '%';
      el.regua.append(marca);
    }
  }

  function desenhar(focarTitulo) {
    const p = passos[atual];
    el.contador.textContent = 'Passo ' + (atual + 1) + ' de ' + passos.length;
    el.passo.textContent = '';
    const titulo = criar('h4', 'solucao-titulo-passo', p.titulo);
    titulo.id = 'solucao-titulo-passo';
    titulo.tabIndex = -1;
    el.passo.append(titulo);

    if (p.texto) el.passo.append(criar('p', 'solucao-texto', semQuebra(p.texto)));
    if (p.itens) {
      const lista = criar('ol', 'solucao-ordem');
      for (const texto of p.itens) lista.append(criar('li', '', texto));
      el.passo.append(lista);
    }
    if (p.cadeia) {
      const cadeia = criar('ol', 'cadeia');
      cadeia.setAttribute('aria-label', 'A conta em resumo');
      for (const pedaco of p.cadeia) {
        const item = criar('li');
        item.append(criar('span', '', pedaco));
        cadeia.append(item);
      }
      el.passo.append(cadeia);
    }
    if (p.linhas) {
      const lista = criar('ul', 'solucao-linhas');
      for (const texto of p.linhas) lista.append(criar('li', '', semQuebra(texto)));
      el.passo.append(lista);
    }
    if (p.id === 'setor') el.passo.append(suaResposta(p));

    desenharBarra(p, true);
    el.anterior.disabled = atual === 0;
    el.proximo.disabled = atual === passos.length - 1;
    for (const botao of el.trilha.querySelectorAll('button')) {
      if (Number(botao.dataset.passo) === atual) botao.setAttribute('aria-current', 'step');
      else botao.removeAttribute('aria-current');
    }
    if (focarTitulo) titulo.focus();
  }

  function irPara(indice) {
    const novo = Math.max(0, Math.min(indice, passos.length - 1));
    if (novo === atual) return;
    // O botão usado pode ficar desativado no primeiro ou no último passo: aí o foco vai para o título.
    const ativo = document.activeElement;
    const perdeFoco = (ativo === el.proximo && novo === passos.length - 1) || (ativo === el.anterior && novo === 0);
    atual = novo;
    desenhar(perdeFoco);
    if (!perdeFoco) anunciar('Passo ' + (atual + 1) + ' de ' + passos.length + ': ' + passos[atual].titulo);
  }

  // Monta os passos do exercício terminado. registro.respostas são as da pessoa.
  function preparar(exercicio, registro) {
    const plano = Desafio.resolver(exercicio);
    passos = Explicacao.solucao(plano);
    itens = Desafio.corrigir(exercicio, registro.respostas || []).itens;
    total = plano.total;
    atual = 0;
    desenharTrilha();
    desenhar(false);
    el.secao.hidden = true;
  }

  // Mostra a solução. Com "levar", rola até ela e põe o foco no título.
  function abrir(levar) {
    el.secao.hidden = false;
    // Escondida, a barra não tinha largura para espaçar a régua.
    if (passos.length) desenharBarra(passos[atual], false);
    if (!levar) return;
    el.secao.scrollIntoView({ block: 'start', behavior: semMovimento() ? 'auto' : 'smooth' });
    el.titulo.focus({ preventScroll: true });
  }

  function esconder() {
    if (el) el.secao.hidden = true;
  }

  /*
   * opcoes.abrirNoPlanejador(): abre o mesmo exercício no planejador.
   * opcoes.aoFechar(): para onde o foco volta quando a solução fecha.
   */
  function iniciar(opcoes) {
    acoes = opcoes || {};
    el = {
      secao: $('#desafio-solucao'),
      titulo: $('#solucao-titulo'),
      contador: $('#solucao-contador'),
      trilha: $('#solucao-trilha'),
      passo: $('#solucao-passo'),
      barra: $('#solucao-barra'),
      regua: $('#solucao-regua'),
      anterior: $('#solucao-anterior'),
      proximo: $('#solucao-proximo'),
      fechar: $('#solucao-fechar'),
      planejador: $('#solucao-planejador'),
      anuncio: $('#solucao-anuncio')
    };
    el.anterior.addEventListener('click', function () { irPara(atual - 1); });
    el.proximo.addEventListener('click', function () { irPara(atual + 1); });
    el.trilha.addEventListener('click', function (evento) {
      const botao = evento.target.closest('button[data-passo]');
      if (botao) irPara(Number(botao.dataset.passo));
    });
    el.secao.addEventListener('keydown', function (evento) {
      if (evento.key === 'ArrowRight') irPara(atual + 1);
      else if (evento.key === 'ArrowLeft') irPara(atual - 1);
      else return;
      evento.preventDefault();
    });
    el.fechar.addEventListener('click', function () {
      el.secao.hidden = true;
      if (acoes.aoFechar) acoes.aoFechar();
    });
    el.planejador.addEventListener('click', function () {
      if (acoes.abrirNoPlanejador) acoes.abrirNoPlanejador();
    });
    let espera = null;
    window.addEventListener('resize', function () {
      clearTimeout(espera);
      espera = setTimeout(function () {
        if (!el.secao.hidden && passos.length) desenharBarra(passos[atual], false);
      }, 150);
    });
  }

  globalThis.TelaSolucao = { iniciar: iniciar, preparar: preparar, abrir: abrir, esconder: esconder };
})();
