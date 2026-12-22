/*
 * Tela do desafio: o desafio do dia e os treinos.
 *
 * O resultado de cada dia fica só neste navegador (localStorage). O tempo é
 * contado a partir da hora de início, então recarregar a página não zera nem
 * pausa o relógio.
 */
(function () {
  'use strict';

  const Desafio = globalThis.Desafio;
  const VLSM = globalThis.VLSM;
  const $ = (seletor) => document.querySelector(seletor);

  const CHAVE_DIAS = 'planejador-vlsm:desafios';
  const CHAVE_ANDAMENTO = 'planejador-vlsm:andamento';

  const el = {
    rotulo: $('#desafio-rotulo'),
    titulo: $('#titulo-desafio'),
    cronometro: $('#cronometro'),
    inicio: $('#desafio-inicio'),
    comecar: $('#desafio-comecar'),
    form: $('#desafio-form'),
    linhas: $('#desafio-linhas'),
    aviso: $('#desafio-aviso'),
    acoes: $('#desafio-acoes'),
    resultado: $('#desafio-resultado'),
    numeros: $('#numeros'),
    treino: document.querySelectorAll('.treino-botoes [data-nivel]')
  };

  const SVG = 'viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"';
  const ICONES = {
    certo: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 8.3l2.1 2.1 4-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    errado: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    aviso: '<svg ' + SVG + '><path d="M8 1.9 14.9 14H1.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.3v3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.8" r="0.9" fill="currentColor"/></svg>'
  };

  let opcoes = { faixa: null, abrirNoPlanejador: null, copiar: null };
  let exercicio = null;
  let inicio = null; // hora em que o tempo começou; null quando não está valendo
  let relogio = null;
  let contagem = null;
  let avisouVazios = false;

  // ---------- utilidades ----------

  function criar(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto != null) no.textContent = texto;
    return no;
  }

  function botao(texto, classe) {
    const b = criar('button', classe, texto);
    b.type = 'button';
    return b;
  }

  function ler(chave, padrao) {
    try {
      const texto = localStorage.getItem(chave);
      return texto ? JSON.parse(texto) : padrao;
    } catch (erro) {
      return padrao;
    }
  }

  function gravar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch (erro) {
      // Navegador sem armazenamento: o desafio funciona, só não guarda o histórico.
    }
  }

  function hoje() {
    return Desafio.dataISO(new Date());
  }

  function dias() {
    const tudo = ler(CHAVE_DIAS, null);
    return tudo && tudo.dias && typeof tudo.dias === 'object' ? tudo.dias : {};
  }

  function salvarDia(data, registro) {
    const todos = dias();
    todos[data] = registro;
    gravar(CHAVE_DIAS, { v: 1, dias: todos });
  }

  // Um exercício começado fica guardado até ser conferido, um por exercício.
  function chaveDo(ex) {
    return ex.tipo === 'desafio' ? 'desafio:' + ex.data : 'treino:' + ex.semente + ':' + ex.nivel;
  }

  function andamentos() {
    const tudo = ler(CHAVE_ANDAMENTO, null);
    return tudo && typeof tudo === 'object' && !Array.isArray(tudo) ? tudo : {};
  }

  function salvarAndamento(chave, dados) {
    const tudo = andamentos();
    tudo[chave] = dados;
    // Só os 5 mais recentes, para não acumular treino abandonado.
    const chaves = Object.keys(tudo).sort(function (a, b) { return tudo[b].inicio - tudo[a].inicio; });
    for (const velha of chaves.slice(5)) delete tudo[velha];
    gravar(CHAVE_ANDAMENTO, tudo);
  }

  function apagarAndamento(chave) {
    const tudo = andamentos();
    delete tudo[chave];
    gravar(CHAVE_ANDAMENTO, tudo);
  }

  function dataPorExtenso(data) {
    const p = data.split('-').map(Number);
    try {
      return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
        .format(new Date(Date.UTC(p[0], p[1] - 1, p[2])));
    } catch (erro) {
      return Desafio.dataBR(data);
    }
  }

  function caixaAviso(texto) {
    const div = criar('div', 'caixa caixa-aviso');
    const icone = criar('span', 'icone');
    icone.innerHTML = ICONES.aviso;
    div.append(icone, criar('p', '', texto));
    return div;
  }

  // ---------- exercício aberto ----------

  function exercicioDaRota(rota) {
    if (rota.tipo === 'treino' && /^[0-9a-z]{1,16}$/.test(rota.semente || '')) {
      return Desafio.treino(rota.semente, rota.nivel);
    }
    const dia = hoje();
    let data = rota.data;
    // Data que não existe, do futuro ou de antes do primeiro desafio: abre o de hoje.
    if (!data || Desafio.diaNumero(data) === null || data > dia || Desafio.numeroDoDesafio(data) < 1) data = dia;
    return Desafio.desafioDoDia(data);
  }

  function desenharCabecalho() {
    const ex = exercicio;
    let rotulo;
    if (ex.tipo === 'treino') {
      rotulo = 'Treino · nível ' + Desafio.NIVEIS[ex.nivel].nome;
    } else if (ex.data === hoje()) {
      rotulo = 'Desafio do dia' + (ex.numero >= 1 ? ' #' + ex.numero : '') + ' · ' + dataPorExtenso(ex.data);
    } else {
      rotulo = 'Desafio #' + ex.numero + ' · ' + Desafio.dataBR(ex.data) + ', de outro dia';
    }
    el.rotulo.textContent = rotulo;
    el.titulo.textContent = 'Divida ' + ex.redeBase + ' entre ' + ex.setores.length + ' setores';
  }

  function lerRespostas() {
    return Array.from(el.linhas.querySelectorAll('input')).map(function (campo) { return campo.value; });
  }

  function desenharLinhas(respostas, resultado) {
    el.linhas.textContent = '';
    exercicio.setores.forEach(function (setor, i) {
      const tr = criar('tr');
      const tdNome = criar('td', 'desafio-setor', setor.nome);
      const tdHosts = criar('td', 'num', VLSM.milhar(setor.hosts));
      const tdResposta = criar('td', 'desafio-resposta');

      const campo = criar('input', 'mono');
      campo.type = 'text';
      campo.value = respostas[i] || '';
      campo.placeholder = 'rede/prefixo';
      campo.autocomplete = 'off';
      campo.spellcheck = false;
      campo.inputMode = 'url'; // no celular, o teclado já tem ponto e barra
      campo.setAttribute('autocapitalize', 'off');
      campo.setAttribute('aria-label', 'Rede e prefixo de ' + setor.nome + ', ' + setor.hosts + ' hosts');
      tdResposta.append(campo);

      if (resultado) {
        const item = resultado.itens[i];
        campo.readOnly = true;
        tr.className = item.certo ? 'certo' : 'errado';
        const correcao = criar('div', 'correcao');
        const status = criar('span', 'status ' + (item.certo ? 'status-certo' : 'status-errado'));
        status.innerHTML = ICONES[item.certo ? 'certo' : 'errado'];
        status.append(criar('strong', '', item.certo ? 'Certo' : 'Errado'));
        correcao.append(status);
        if (item.motivo) correcao.append(criar('span', 'motivo', item.motivo));
        if (!item.certo) {
          const esperado = criar('span', 'esperado');
          esperado.append('Pela ordem do maior para o menor: ', criar('code', '', item.esperado));
          correcao.append(esperado);
        }
        tdResposta.append(correcao);
      }

      tr.append(tdNome, tdHosts, tdResposta);
      el.linhas.append(tr);
    });
  }

  // ---------- relógios ----------

  function atualizarRelogio() {
    el.cronometro.textContent = Desafio.formatarTempo(Math.floor((Date.now() - inicio) / 1000));
  }

  function ligarRelogio() {
    pararRelogio();
    el.cronometro.classList.remove('parado');
    atualizarRelogio();
    relogio = setInterval(atualizarRelogio, 1000);
  }

  function pararRelogio() {
    clearInterval(relogio);
    relogio = null;
  }

  function ligarContagem(alvo) {
    pararContagem();
    const atualizar = function () {
      const agora = new Date();
      const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
      alvo.textContent = 'O próximo desafio sai em ' + Desafio.formatarTempo(Math.round((amanha - agora) / 1000)) + '.';
    };
    atualizar();
    contagem = setInterval(atualizar, 1000);
  }

  function pararContagem() {
    clearInterval(contagem);
    contagem = null;
  }

  // ---------- etapas ----------

  function mostrarInicio() {
    inicio = null;
    el.inicio.hidden = false;
    el.form.hidden = true;
    el.resultado.hidden = true;
    el.cronometro.textContent = '0:00';
    el.cronometro.classList.remove('parado');
  }

  function comecar(inicioSalvo, respostasSalvas) {
    inicio = typeof inicioSalvo === 'number' ? inicioSalvo : Date.now();
    const respostas = Array.isArray(respostasSalvas) ? respostasSalvas : [];
    salvarAndamento(chaveDo(exercicio), { inicio: inicio, respostas: respostas });
    avisouVazios = false;
    el.aviso.textContent = '';
    el.inicio.hidden = true;
    el.form.hidden = false;
    el.acoes.hidden = false;
    el.resultado.hidden = true;
    desenharLinhas(respostas, null);
    ligarRelogio();
  }

  function conferir() {
    if (!exercicio || inicio === null) return;
    const respostas = lerRespostas();
    const vazios = respostas.filter(function (r) { return r.trim() === ''; }).length;
    if (vazios && !avisouVazios) {
      avisouVazios = true;
      el.aviso.textContent = '';
      el.aviso.append(caixaAviso((vazios === 1 ? 'Falta 1 resposta.' : 'Faltam ' + vazios + ' respostas.') +
        ' Clique em Conferir de novo para entregar assim mesmo.'));
      const campos = el.linhas.querySelectorAll('input');
      campos[respostas.findIndex(function (r) { return r.trim() === ''; })].focus();
      return;
    }

    const segundos = Math.round((Date.now() - inicio) / 1000);
    pararRelogio();
    apagarAndamento(chaveDo(exercicio));
    const resultado = Desafio.corrigir(exercicio, respostas);
    if (exercicio.tipo === 'desafio') {
      salvarDia(exercicio.data, {
        acertos: resultado.acertos,
        total: resultado.total,
        segundos: segundos,
        jogadoEm: hoje(),
        respostas: respostas
      });
    }
    mostrarResultado(respostas, segundos);
    desenharEstatisticas();
    desenharFaixa();
    el.resultado.focus({ preventScroll: true });
    el.resultado.scrollIntoView({ block: 'nearest' });
  }

  function estadoDoExercicio() {
    return {
      redeBase: exercicio.redeBase,
      setores: exercicio.setores.map(function (s) {
        return { nome: s.nome, local: '', vlan: '', hosts: String(s.hosts), dhcp: true };
      }),
      opcoes: { gateway: 'primeiro', somarGateway: false }
    };
  }

  function mostrarResultado(respostas, segundos) {
    const resultado = Desafio.corrigir(exercicio, respostas);
    inicio = null;
    el.inicio.hidden = true;
    el.form.hidden = false;
    el.acoes.hidden = true;
    el.aviso.textContent = '';
    desenharLinhas(respostas, resultado);
    el.cronometro.textContent = Desafio.formatarTempo(segundos);
    el.cronometro.classList.add('parado');

    const caixa = el.resultado;
    caixa.textContent = '';
    caixa.hidden = false;

    const placar = criar('div', 'placar');
    const numero = criar('p', 'placar-numero');
    numero.append(
      criar('strong', '', resultado.acertos + ' de ' + resultado.total),
      (resultado.acertos === 1 ? ' certa' : ' certas') + ' em ' + Desafio.formatarTempo(segundos)
    );
    const quadrados = criar('span', 'quadrados');
    quadrados.setAttribute('aria-hidden', 'true');
    for (const item of resultado.itens) quadrados.append(criar('span', 'quadrado' + (item.certo ? '' : ' errado')));
    placar.append(numero, quadrados);
    caixa.append(placar);
    caixa.append(criar('p', 'placar-frase', resultado.perfeito
      ? 'Tudo certo. Mande para alguém tentar o mesmo exercício.'
      : 'Embaixo de cada resposta errada está o motivo e a resposta pela ordem do maior para o menor.'));

    const texto = Desafio.textoParaCompartilhar(exercicio, resultado, segundos);
    const link = Desafio.linkDoExercicio(exercicio);
    const acoes = criar('div', 'acoes compartilhar');

    if (navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches) {
      const compartilhar = botao('Compartilhar', 'botao');
      compartilhar.addEventListener('click', function () {
        navigator.share({ text: texto }).catch(function () { /* a pessoa desistiu */ });
      });
      acoes.append(compartilhar);
    }

    const copiar = botao('Copiar resultado', 'botao');
    copiar.addEventListener('click', function () { opcoes.copiar(texto, copiar); });

    const whatsapp = criar('a', 'botao botao-discreto', 'Enviar no WhatsApp');
    whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(texto);
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener';

    const nota = criar('p', 'dica nota-linkedin', 'Copiei o resultado. No LinkedIn, cole no texto do post.');
    nota.hidden = true;
    const linkedin = criar('a', 'botao botao-discreto', 'Postar no LinkedIn');
    linkedin.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link);
    linkedin.target = '_blank';
    linkedin.rel = 'noopener';
    linkedin.addEventListener('click', function () {
      opcoes.copiar(texto, linkedin);
      nota.hidden = false;
    });

    const conta = botao('Ver a conta passo a passo', 'botao botao-discreto');
    conta.addEventListener('click', function () { opcoes.abrirNoPlanejador(estadoDoExercicio()); });

    acoes.append(copiar, whatsapp, linkedin, conta);
    caixa.append(acoes, nota);

    if (exercicio.tipo === 'treino') {
      const outro = botao('Outro treino ' + Desafio.NIVEIS[exercicio.nivel].nome, 'botao botao-discreto');
      outro.addEventListener('click', function () { irParaTreino(exercicio.nivel); });
      const linha = criar('div', 'acoes outro-treino');
      linha.append(outro);
      caixa.append(linha);
    } else if (exercicio.data === hoje()) {
      const proximo = criar('p', 'dica proximo-desafio');
      caixa.append(proximo);
      ligarContagem(proximo);
    }
  }

  // ---------- histórico e faixa do planejador ----------

  function desenharEstatisticas() {
    const e = Desafio.estatisticas(dias(), hoje());
    const plural = function (n) { return n + (n === 1 ? ' dia' : ' dias'); };
    el.numeros.textContent = '';
    const item = function (rotulo, valor) {
      const grupo = criar('div', 'numero');
      grupo.append(criar('dt', '', rotulo), criar('dd', '', valor));
      el.numeros.append(grupo);
    };
    item('Desafios feitos', String(e.jogados));
    item('Com tudo certo', String(e.perfeitos));
    item('Sequência', plural(e.sequencia));
    item('Melhor sequência', plural(e.melhorSequencia));
    item('Melhor tempo com tudo certo', e.melhorTempo === null ? 'ainda não tem' : Desafio.formatarTempo(e.melhorTempo));
  }

  function desenharFaixa() {
    const alvo = opcoes.faixa;
    if (!alvo) return;
    const dia = hoje();
    const ex = Desafio.desafioDoDia(dia);
    const feito = dias()[dia];
    alvo.textContent = '';
    const texto = criar('p', 'faixa-texto');
    texto.append(criar('strong', '', 'Desafio do dia' + (ex.numero >= 1 ? ' #' + ex.numero : '')));
    if (feito) {
      const sequencia = Desafio.estatisticas(dias(), dia).sequencia;
      texto.append(' Você fez ' + feito.acertos + ' de ' + feito.total + ' em ' + Desafio.formatarTempo(feito.segundos) + '.' +
        (sequencia > 1 ? ' Sequência de ' + sequencia + ' dias.' : '') + ' Amanhã tem outro.');
    } else {
      texto.append(' Divida ' + ex.redeBase + ' entre ' + ex.setores.length + ' setores. Quanto tempo você leva?');
    }
    const link = criar('a', feito ? 'botao botao-discreto' : 'botao', feito ? 'Ver resultado' : 'Fazer o desafio');
    link.href = '#desafio';
    alvo.append(texto, link);
    alvo.hidden = false;
  }

  function irParaTreino(nivel) {
    location.hash = 'treino=' + Desafio.novaSemente() + '&nivel=' + nivel;
  }

  // ---------- entrada ----------

  // rota = { tipo: 'desafio', data } ou { tipo: 'treino', semente, nivel }
  function abrir(rota) {
    pararRelogio();
    pararContagem();
    exercicio = exercicioDaRota(rota);
    desenharCabecalho();
    desenharEstatisticas();
    const feito = exercicio.tipo === 'desafio' ? dias()[exercicio.data] : null;
    const andamento = andamentos()[chaveDo(exercicio)];
    if (feito && Array.isArray(feito.respostas)) {
      mostrarResultado(feito.respostas, feito.segundos);
    } else if (andamento && typeof andamento.inicio === 'number') {
      comecar(andamento.inicio, andamento.respostas);
    } else {
      mostrarInicio();
    }
  }

  function sair() {
    pararRelogio();
    pararContagem();
  }

  function iniciar(config) {
    opcoes = Object.assign(opcoes, config);

    el.comecar.addEventListener('click', function () {
      comecar();
      const primeiro = el.linhas.querySelector('input');
      if (primeiro) primeiro.focus();
    });

    el.form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      conferir();
    });

    el.linhas.addEventListener('input', function () {
      if (!exercicio || inicio === null) return;
      salvarAndamento(chaveDo(exercicio), { inicio: inicio, respostas: lerRespostas() });
    });

    // Enter vai para o próximo campo; no último, confere.
    el.linhas.addEventListener('keydown', function (evento) {
      if (evento.key !== 'Enter') return;
      const campo = evento.target.closest('input');
      if (!campo || campo.readOnly) return;
      evento.preventDefault();
      const campos = Array.from(el.linhas.querySelectorAll('input'));
      const proximo = campos[campos.indexOf(campo) + 1];
      if (proximo) proximo.focus();
      else conferir();
    });

    for (const b of el.treino) {
      b.addEventListener('click', function () { irParaTreino(b.dataset.nivel); });
    }
  }

  globalThis.TelaDesafio = { iniciar: iniciar, abrir: abrir, sair: sair, desenharFaixa: desenharFaixa };
})();
