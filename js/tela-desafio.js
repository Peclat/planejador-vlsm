/*
 * Tela do desafio: o desafio do dia, os desafios anteriores e os treinos.
 *
 * O jogo segue até todas as respostas ficarem certas, e cada conferência
 * com erro soma Desafio.PENALIDADE segundos ao tempo. O tempo é contado a
 * partir da hora de início, guardada neste navegador (localStorage) com as
 * respostas, então recarregar a página não zera nem pausa o relógio. O
 * resultado de cada dia também fica só neste navegador.
 */
(function () {
  'use strict';

  const Desafio = globalThis.Desafio;
  const VLSM = globalThis.VLSM;
  const Cartao = globalThis.Cartao;
  const TelaSolucao = globalThis.TelaSolucao;
  const $ = (seletor) => document.querySelector(seletor);

  const CHAVE_DIAS = 'planejador-vlsm:desafios';
  const CHAVE_ANDAMENTO = 'planejador-vlsm:andamento';
  const CHAVE_REGRAS = 'planejador-vlsm:regras-vistas';

  const el = {
    rotulo: $('#desafio-rotulo'),
    titulo: $('#titulo-desafio'),
    cronometro: $('#cronometro'),
    penalidade: $('#penalidade'),
    abrirRegras: $('#abrir-regras'),
    regras: $('#regras'),
    inicio: $('#desafio-inicio'),
    inicioNumero: $('#inicio-numero'),
    inicioData: $('#inicio-data'),
    inicioDica: $('#inicio-dica'),
    inicioChamada: $('#inicio-chamada'),
    inicioRegras: $('#inicio-regras'),
    tamanhos: $('#desafio-tamanhos'),
    jogar: $('#desafio-jogar'),
    form: $('#desafio-form'),
    mapaBarra: $('#mapa-barra'),
    mapaPrimeiro: $('#mapa-primeiro'),
    mapaUltimo: $('#mapa-ultimo'),
    mapaResumo: $('#mapa-resumo'),
    linhas: $('#desafio-linhas'),
    aviso: $('#desafio-aviso'),
    acoes: $('#desafio-acoes'),
    placar: $('#desafio-placar'),
    desistir: $('#desistir'),
    confirmar: $('#confirmar-desistir'),
    desistirSim: $('#desistir-sim'),
    desistirNao: $('#desistir-nao'),
    resultado: $('#desafio-resultado'),
    numeros: $('#numeros'),
    anteriores: $('#anteriores'),
    anterioresTitulo: $('#titulo-anteriores'),
    anterioresLista: $('#anteriores-lista'),
    anterioresMais: $('#anteriores-mais'),
    treino: document.querySelectorAll('.treino-botoes [data-nivel]')
  };

  const SVG = 'viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"';
  const ICONES = {
    certo: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 8.3l2.1 2.1 4-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    errado: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    aviso: '<svg ' + SVG + '><path d="M8 1.9 14.9 14H1.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.3v3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.8" r="0.9" fill="currentColor"/></svg>',
    relogio: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.3 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    vazio: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'
  };

  // Desafios anteriores: a lista mostra uma semana e cresce aos poucos.
  const ANTERIORES_NO_COMECO = 7;
  const ANTERIORES_A_MAIS = 14;
  const ICONE_DA_SITUACAO = { concluido: 'certo', desistiu: 'errado', incompleto: 'errado', andamento: 'relogio', novo: 'vazio' };
  const ACAO_DA_SITUACAO = { novo: 'Jogar', andamento: 'Continuar' };

  let opcoes = { faixa: null, abrirNoPlanejador: null, copiar: null };
  let exercicio = null;
  // Jogo em andamento: { inicio, respostas, erros, conferencias, marcas, comecouEm }
  let partida = null;
  let relogio = null;
  let contagem = null;
  let esperaMapa = null;
  let sumirPenalidade = null;
  let anterioresVisiveis = ANTERIORES_NO_COMECO;
  // A pessoa escolheu um desafio na lista: quando ele abrir, a página sobe até ele.
  let levarAoDesafio = false;
  let diaDaSemana = null;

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
      // Navegador sem armazenamento: o desafio funciona, só não guarda nada.
    }
  }

  function hoje() {
    return Desafio.hoje();
  }

  function plural(n, um, varios) {
    return n + ' ' + (n === 1 ? um : varios);
  }

  function semMovimento() {
    return Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function dias() {
    const tudo = ler(CHAVE_DIAS, null);
    return tudo && tudo.dias && typeof tudo.dias === 'object' ? tudo.dias : {};
  }

  function salvarDia(data, registro) {
    const todos = dias();
    if (todos[data]) return; // vale a primeira vez que o desafio terminou
    todos[data] = registro;
    gravar(CHAVE_DIAS, { v: 1, dias: todos });
  }

  // Um exercício começado fica guardado até terminar, um por exercício.
  function chaveDo(ex) {
    return ex.tipo === 'desafio' ? 'desafio:' + ex.data : 'treino:' + ex.semente + ':' + ex.nivel;
  }

  function andamentos() {
    const tudo = ler(CHAVE_ANDAMENTO, null);
    return tudo && typeof tudo === 'object' && !Array.isArray(tudo) ? tudo : {};
  }

  function salvarAndamento() {
    if (!partida) return;
    const tudo = andamentos();
    tudo[chaveDo(exercicio)] = partida;
    // Só os 5 mais recentes, para não acumular treino abandonado.
    const chaves = Object.keys(tudo).sort(function (a, b) { return tudo[b].inicio - tudo[a].inicio; });
    for (const velha of chaves.slice(5)) delete tudo[velha];
    gravar(CHAVE_ANDAMENTO, tudo);
  }

  function apagarAndamento() {
    const tudo = andamentos();
    delete tudo[chaveDo(exercicio)];
    gravar(CHAVE_ANDAMENTO, tudo);
  }

  function dataPorExtenso(data, comAno) {
    const p = data.split('-').map(Number);
    const formato = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' };
    if (comAno) formato.year = 'numeric';
    try {
      return new Intl.DateTimeFormat('pt-BR', formato).format(new Date(Date.UTC(p[0], p[1] - 1, p[2])));
    } catch (erro) {
      return Desafio.dataBR(data);
    }
  }

  function caixa(tipo, texto) {
    const div = criar('div', 'caixa caixa-' + tipo);
    const icone = criar('span', 'icone');
    icone.innerHTML = ICONES[tipo === 'erro' ? 'errado' : 'aviso'];
    div.append(icone, criar('p', '', texto));
    return div;
  }

  function mensagem(tipo, texto) {
    el.aviso.textContent = '';
    if (texto) el.aviso.append(caixa(tipo, texto));
  }

  // ---------- regras ----------

  function abrirRegras(primeiraVez) {
    const janela = el.regras;
    janela.dataset.primeira = primeiraVez ? '1' : '';
    if (janela.open) return;
    if (typeof janela.showModal === 'function') janela.showModal();
    else janela.setAttribute('open', '');
  }

  function fecharRegras() {
    if (typeof el.regras.close === 'function') el.regras.close();
    else {
      el.regras.removeAttribute('open');
      aoFecharRegras();
    }
  }

  function aoFecharRegras() {
    const primeiraVez = el.regras.dataset.primeira === '1';
    el.regras.dataset.primeira = '';
    gravar(CHAVE_REGRAS, true);
    // Na primeira visita, o próximo passo é o Jogar; depois, volta para o "?".
    if (primeiraVez && !el.inicio.hidden) el.jogar.focus();
    else el.abrirRegras.focus();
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

  function doDiaDeHoje() {
    return exercicio.tipo === 'desafio' && exercicio.data === hoje();
  }

  // Antes do Jogar, nada do exercício aparece: nem a rede, nem os setores.
  function desenharCabecalho(jogando) {
    const ex = exercicio;
    let rotulo;
    if (ex.tipo === 'treino') rotulo = 'Treino · nível ' + Desafio.NIVEIS[ex.nivel].nome;
    else if (doDiaDeHoje()) rotulo = 'Desafio do dia #' + ex.numero + ' · ' + dataPorExtenso(ex.data, false);
    else rotulo = 'Desafio anterior #' + ex.numero + ' · ' + Desafio.dataBR(ex.data);
    el.rotulo.textContent = jogando ? rotulo : '';
    el.rotulo.hidden = !jogando;
    if (jogando) el.titulo.textContent = 'Divida ' + ex.redeBase + ' entre ' + ex.setores.length + ' setores';
    else if (ex.tipo === 'treino') el.titulo.textContent = 'Treino';
    else el.titulo.textContent = doDiaDeHoje() ? 'Desafio do dia' : 'Desafio anterior';
  }

  // Os octetos que todo bloco da rede base repete: num /24, "172.27.61.".
  // O campo já vem com eles escritos, e a pessoa só completa o resto.
  function comecoFixo() {
    const partes = exercicio.redeBase.split('/');
    const octetos = Math.floor(Number(partes[1]) / 8);
    return octetos > 0 ? partes[0].split('.').slice(0, octetos).join('.') + '.' : '';
  }

  // Quem escreve o endereço inteiro por hábito fica com o começo repetido
  // ("172.27.61.172.27.61.0/26"): o campo tira a repetição sozinho.
  function semComecoRepetido(campo) {
    const fixo = comecoFixo();
    const valor = campo.value.trimStart();
    if (!fixo || valor.indexOf(fixo) !== 0) return;
    const resto = valor.slice(fixo.length);
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d/.test(resto)) campo.value = resto;
  }

  // Campo só com o começo já escrito conta como resposta em branco.
  function valorDoCampo(campo) {
    semComecoRepetido(campo);
    const fixo = comecoFixo();
    return fixo && campo.value.trim() === fixo ? '' : campo.value;
  }

  function lerRespostas() {
    return Array.from(el.linhas.querySelectorAll('input')).map(valorDoCampo);
  }

  // Referência rápida: quantos endereços tem cada prefixo, da rede base até o /30.
  function desenharTamanhos() {
    el.tamanhos.textContent = '';
    const base = Number(exercicio.redeBase.split('/')[1]);
    for (let p = base; p <= 30; p++) {
      const item = criar('li');
      item.append(criar('span', 'tamanho-prefixo', '/' + p), ' ' + VLSM.milhar(Math.pow(2, 32 - p)));
      el.tamanhos.append(item);
    }
  }

  // marca: { certo, erro, motivo } de uma conferência, { aviso } antes de conferir, ou null.
  function marcarLinha(i, marca, ordem, solucao) {
    const tr = el.linhas.children[i];
    if (!tr) return;
    const campo = tr.querySelector('input');
    const correcao = tr.querySelector('.correcao');
    tr.classList.remove('certo', 'errado', 'pendente');
    correcao.textContent = '';
    correcao.classList.remove('nova');
    campo.removeAttribute('aria-invalid');
    if (!marca) return;

    const status = criar('span', 'status');
    if (marca.aviso) {
      tr.classList.add('pendente');
      campo.setAttribute('aria-invalid', 'true');
      status.classList.add('status-aviso');
      status.innerHTML = ICONES.aviso;
      status.append(criar('strong', '', marca.titulo || 'Confira o formato'));
      correcao.append(status, criar('span', 'motivo', marca.aviso));
    } else {
      tr.classList.add(marca.certo ? 'certo' : 'errado');
      if (!marca.certo) campo.setAttribute('aria-invalid', 'true');
      status.classList.add(marca.certo ? 'status-certo' : 'status-errado');
      status.innerHTML = ICONES[marca.certo ? 'certo' : 'errado'];
      status.append(criar('strong', '', marca.certo ? 'Certo' : (Desafio.ERROS[marca.erro] || 'Errado')));
      correcao.append(status);
      if (marca.motivo) correcao.append(criar('span', 'motivo', marca.motivo));
    }
    if (solucao) {
      const linha = criar('span', 'esperado');
      linha.append('Solução pela ordem do maior para o menor: ', criar('code', '', solucao));
      correcao.append(linha);
    }
    if (ordem != null && !semMovimento()) {
      correcao.style.setProperty('--ordem', String(ordem));
      correcao.classList.add('nova');
    }
  }

  function desenharLinhas(respostas, somenteLeitura) {
    el.linhas.textContent = '';
    exercicio.setores.forEach(function (setor, i) {
      const tr = criar('tr');
      const tdNome = criar('td', 'desafio-setor', setor.nome);
      const tdHosts = criar('td', 'num', VLSM.milhar(setor.hosts));
      const tdResposta = criar('td', 'desafio-resposta');

      const campo = criar('input', 'mono');
      campo.type = 'text';
      campo.id = 'resposta-' + i;
      campo.value = respostas[i] || (somenteLeitura ? '' : comecoFixo());
      campo.placeholder = 'rede/prefixo';
      campo.autocomplete = 'off';
      campo.spellcheck = false;
      campo.inputMode = 'url'; // no celular, o teclado já tem ponto e barra
      campo.readOnly = Boolean(somenteLeitura);
      campo.setAttribute('autocapitalize', 'off');
      campo.setAttribute('aria-label', 'Rede e prefixo de ' + setor.nome + ', ' + setor.hosts + (setor.hosts === 1 ? ' host' : ' hosts'));
      campo.setAttribute('aria-describedby', 'correcao-' + i);

      const correcao = criar('div', 'correcao');
      correcao.id = 'correcao-' + i;
      tdResposta.append(campo, correcao);
      tr.append(tdNome, tdHosts, tdResposta);
      el.linhas.append(tr);
    });
  }

  // ---------- barra da rede base ----------

  function desenharMapa(respostas, marcas) {
    const info = Desafio.blocosDasRespostas(exercicio, respostas);
    el.mapaBarra.textContent = '';
    // Os maiores primeiro: se dois blocos se sobrepõem, o menor fica por cima e continua visível.
    const ordem = info.blocos.slice().sort(function (x, y) { return y.largura - x.largura || x.indice - y.indice; });
    for (const b of ordem) {
      const setor = exercicio.setores[b.indice];
      const marca = marcas && marcas[b.indice];
      const bloco = criar('div', 'mapa-bloco');
      bloco.style.left = (b.inicio * 100) + '%';
      bloco.style.width = (b.largura * 100) + '%';
      if (b.sobreposto) bloco.classList.add('sobreposto');
      if (marca && !marca.aviso) bloco.classList.add(marca.certo ? 'certo' : 'errado');
      bloco.title = setor.nome + ': /' + b.prefixo + (b.sobreposto ? ', sobreposto' : '');
      bloco.append(criar('span', 'mapa-rotulo', setor.nome + ' /' + b.prefixo));
      el.mapaBarra.append(bloco);
    }
    el.mapaPrimeiro.textContent = info.primeiro;
    el.mapaUltimo.textContent = info.ultimo;
    const total = exercicio.setores.length;
    const partes = [
      VLSM.milhar(info.ocupados) + ' de ' + VLSM.milhar(info.total) + ' endereços ocupados',
      info.blocos.length + ' de ' + total + ' setores na barra'
    ];
    if (info.blocos.some(function (b) { return b.sobreposto; })) partes.push('há blocos sobrepostos');
    el.mapaResumo.textContent = partes.join(' · ');
  }

  function agendarMapa() {
    clearTimeout(esperaMapa);
    esperaMapa = setTimeout(function () {
      if (partida) desenharMapa(partida.respostas, partida.marcas);
    }, 60);
  }

  // ---------- relógios ----------

  function segundosDaPartida(agora) {
    return Math.max(0, Math.round((agora - partida.inicio) / 1000)) + partida.erros * Desafio.PENALIDADE;
  }

  function atualizarRelogio() {
    if (partida) el.cronometro.textContent = Desafio.formatarTempo(segundosDaPartida(Date.now()));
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

  function mostrarPenalidade() {
    const aviso = el.penalidade;
    aviso.textContent = '+' + Desafio.PENALIDADE + ' s';
    aviso.hidden = false;
    aviso.classList.remove('animar');
    void aviso.offsetWidth; // recomeça a animação
    aviso.classList.add('animar');
    clearTimeout(sumirPenalidade);
    sumirPenalidade = setTimeout(function () { aviso.hidden = true; }, 1600);
  }

  function ligarContagem(alvo) {
    pararContagem();
    // A meia-noite é fixada agora: com a aba parada em segundo plano, o
    // relógio pode pular por cima dela, e aí a contagem precisa notar.
    const virada = Desafio.proximaVirada();
    const atualizar = function () {
      const falta = virada - Date.now();
      if (falta <= 0) {
        pararContagem();
        alvo.textContent = 'O desafio novo já saiu. ';
        const ir = botao('Jogar o desafio novo', 'botao-texto');
        ir.addEventListener('click', function () {
          if (location.hash === '#desafio') abrir({ tipo: 'desafio', data: '' });
          else location.hash = 'desafio';
        });
        alvo.append(ir);
        return;
      }
      alvo.textContent = 'Próximo desafio em ' + Desafio.formatarTempo(Math.ceil(falta / 1000)) + '.';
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
    partida = null;
    pararRelogio();
    TelaSolucao.esconder();
    desenharCabecalho(false);
    el.inicio.hidden = false;
    el.form.hidden = true;
    el.resultado.hidden = true;
    el.cronometro.textContent = '0:00';
    el.cronometro.classList.remove('parado');

    const ex = exercicio;
    if (ex.tipo === 'treino') {
      el.inicioNumero.textContent = 'Nível ' + Desafio.NIVEIS[ex.nivel].nome;
      el.inicioData.textContent = 'Exercício novo, fora do histórico.';
    } else {
      el.inicioNumero.textContent = '#' + ex.numero;
      el.inicioData.textContent = dataPorExtenso(ex.data, true);
    }
    const n = ex.setores.length;
    el.inicioChamada.textContent = (doDiaDeHoje() ? 'Hoje, uma rede para dividir entre ' : 'Uma rede para dividir entre ') +
      n + ' setores. Quanto tempo você leva?';
    el.inicioDica.textContent = 'O relógio começa quando você clicar em Jogar. Cada conferência com erro soma ' +
      Desafio.PENALIDADE + ' segundos.' +
      (ex.tipo === 'desafio' && !doDiaDeHoje() ? ' Por ser de outro dia, não conta no histórico nem na sequência.' : '');
  }

  function comecar() {
    partida = {
      inicio: Date.now(),
      respostas: exercicio.setores.map(function () { return ''; }),
      erros: 0,
      conferencias: [],
      marcas: [],
      comecouEm: hoje()
    };
    salvarAndamento();
    desenharAnteriores();
    mostrarJogo();
    const primeiro = el.linhas.querySelector('input');
    if (primeiro) {
      primeiro.focus();
      cursorNoFim(primeiro);
    }
  }

  function cursorNoFim(campo) {
    const fim = campo.value.length;
    try { campo.setSelectionRange(fim, fim); } catch (e) { /* campo sem seleção */ }
  }

  function retomar(salvo) {
    const n = exercicio.setores.length;
    const lista = function (valor) { return Array.isArray(valor) ? valor : []; };
    partida = {
      inicio: salvo.inicio,
      respostas: exercicio.setores.map(function (s, i) { return String(lista(salvo.respostas)[i] || ''); }),
      erros: Number.isInteger(salvo.erros) && salvo.erros > 0 ? salvo.erros : 0,
      conferencias: lista(salvo.conferencias).filter(function (c) { return Array.isArray(c) && c.length === n; }),
      marcas: lista(salvo.marcas).slice(0, n),
      comecouEm: typeof salvo.comecouEm === 'string' ? salvo.comecouEm : Desafio.hoje(salvo.inicio)
    };
    mostrarJogo();
  }

  function desenharPlacar() {
    const erros = partida.erros;
    el.placar.textContent = erros === 0
      ? 'Cada conferência com erro soma ' + Desafio.PENALIDADE + ' s.'
      : plural(erros, 'erro', 'erros') + ' até agora: +' + erros * Desafio.PENALIDADE + ' s no tempo.';
  }

  function mostrarJogo() {
    pararContagem();
    TelaSolucao.esconder();
    desenharCabecalho(true);
    el.inicio.hidden = true;
    el.form.hidden = false;
    el.form.classList.remove('terminado');
    el.acoes.hidden = false;
    el.confirmar.hidden = true;
    el.resultado.hidden = true;
    el.aviso.textContent = '';
    desenharLinhas(partida.respostas, false);
    desenharTamanhos();
    partida.marcas.forEach(function (marca, i) { marcarLinha(i, marca || null); });
    desenharMapa(partida.respostas, partida.marcas);
    desenharPlacar();
    ligarRelogio();
  }

  function conferir() {
    if (!partida) return;
    const respostas = lerRespostas();
    partida.respostas = respostas;

    // Resposta faltando ou fora do formato: avisa sem contar como erro.
    const pendentes = [];
    respostas.forEach(function (texto, i) {
      const lido = Desafio.lerResposta(texto);
      if (lido === null) pendentes.push([i, { titulo: 'Falta responder', aviso: 'Escreva a rede e o prefixo deste setor.' }]);
      else if (lido.erro) pendentes.push([i, { titulo: 'Confira o formato', aviso: lido.erro }]);
    });
    if (pendentes.length) {
      for (const [i, marca] of pendentes) {
        partida.marcas[i] = null;
        marcarLinha(i, marca);
      }
      mensagem('aviso', (pendentes.length === 1
        ? 'Uma resposta está faltando ou fora do formato.'
        : pendentes.length + ' respostas estão faltando ou fora do formato.') + ' Isso não conta como erro.');
      el.linhas.querySelectorAll('input')[pendentes[0][0]].focus();
      return;
    }

    const resultado = Desafio.corrigir(exercicio, respostas);
    partida.conferencias.push(resultado.itens.map(function (i) { return i.certo; }));
    partida.marcas = resultado.itens.map(function (i) { return { certo: i.certo, erro: i.erro, motivo: i.motivo }; });
    if (resultado.perfeito) {
      terminar(resultado, false);
      return;
    }

    partida.erros += 1;
    salvarAndamento();
    partida.marcas.forEach(function (marca, i) { marcarLinha(i, marca, i); });
    desenharMapa(partida.respostas, partida.marcas);
    desenharPlacar();
    atualizarRelogio();
    mostrarPenalidade();
    mensagem('erro', resultado.acertos + ' de ' + resultado.total + ' respostas certas. Esta conferência somou ' +
      Desafio.PENALIDADE + ' segundos ao tempo. Corrija as linhas marcadas e confira de novo.');
    const primeiroErrado = resultado.itens.findIndex(function (i) { return !i.certo; });
    el.linhas.querySelectorAll('input')[primeiroErrado].focus();
  }

  // O jogo acabou: tudo certo ou a pessoa desistiu.
  function terminar(resultado, desistiu) {
    const registro = {
      v: 2,
      concluido: !desistiu,
      desistiu: desistiu,
      segundos: segundosDaPartida(Date.now()),
      erros: partida.erros,
      conferencias: partida.conferencias,
      respostas: partida.respostas,
      acertos: resultado.acertos,
      total: resultado.total,
      jogadoEm: partida.comecouEm
    };
    pararRelogio();
    apagarAndamento();
    if (exercicio.tipo === 'desafio') salvarDia(exercicio.data, registro);
    partida = null;
    mostrarFinal(registro, true);
    desenharEstatisticas();
    desenharAnteriores();
    desenharFaixa();
  }

  function desistir() {
    if (!partida) return;
    partida.respostas = lerRespostas();
    terminar(Desafio.corrigir(exercicio, partida.respostas), true);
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

  /*
   * Imagem e texto do resultado, com os botões de compartilhar. Nenhum dos
   * dois mostra a rede base nem as respostas.
   * No celular, "Compartilhar imagem" abre o menu do aparelho com a imagem e
   * o texto juntos (WhatsApp, LinkedIn e o resto). No computador não dá para
   * mandar a imagem direto para o LinkedIn: o botão baixa a imagem, copia o
   * texto e mostra o que fazer lá.
   */
  function areaDeCompartilhar(registro) {
    const texto = Desafio.textoParaCompartilhar(exercicio, registro);
    const extra = {};
    if (exercicio.tipo === 'desafio' && registro.jogadoEm === exercicio.data) {
      extra.sequencia = Desafio.estatisticas(dias(), hoje()).sequencia;
    }
    const dados = Cartao.conteudo(exercicio, registro, extra);
    const nomeArquivo = (exercicio.tipo === 'desafio' ? 'desafio-vlsm-' + exercicio.numero : 'treino-vlsm-' + exercicio.semente) + '.png';

    const area = criar('div', 'compartilhar-area');
    const figura = criar('figure', 'cartao-previa');
    const imagem = criar('img');
    imagem.alt = dados.descricao;
    imagem.width = 1080;
    imagem.height = 1350;
    figura.append(imagem);

    const lado = criar('div', 'compartilhar-lado');
    lado.append(
      criar('h3', 'compartilhar-titulo', 'Compartilhe o resultado'),
      criar('p', 'dica compartilhar-dica', 'A imagem e o texto mostram o tempo e cada conferência, sem a rede e sem as respostas. Quem vir o post ainda pode jogar valendo.')
    );
    const botoes = criar('div', 'acoes compartilhar');
    const nota = criar('p', 'dica nota-compartilhar');
    nota.setAttribute('role', 'status');
    const previa = criar('pre', 'previa-texto', texto);
    previa.setAttribute('aria-label', 'Texto que vai junto com a imagem');
    lado.append(botoes, nota, previa);
    area.append(figura, lado);

    let canvas = null;
    let blob = null;
    try {
      canvas = Cartao.desenhar(document.createElement('canvas'), dados);
      imagem.src = canvas.toDataURL('image/png');
      Cartao.paraBlob(canvas).then(function (b) { blob = b; });
    } catch (erro) {
      // Navegador sem canvas: fica só o texto.
      figura.hidden = true;
    }

    function avisar(partes) {
      nota.textContent = '';
      nota.append.apply(nota, partes);
    }

    function baixar() {
      if (!canvas) return false;
      const endereco = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
      const link = criar('a');
      link.href = endereco;
      link.download = nomeArquivo;
      document.body.append(link);
      link.click();
      link.remove();
      if (blob) setTimeout(function () { URL.revokeObjectURL(endereco); }, 5000);
      return true;
    }

    function arquivo() {
      try {
        return blob ? new File([blob], nomeArquivo, { type: 'image/png' }) : null;
      } catch (erro) {
        return null;
      }
    }

    const toque = Boolean(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    if (toque && navigator.share) {
      const compartilhar = botao('Compartilhar imagem', 'botao');
      compartilhar.addEventListener('click', function () {
        const pacote = { text: texto };
        const png = arquivo();
        if (png && navigator.canShare && navigator.canShare({ files: [png] })) pacote.files = [png];
        // Alguns apps não aceitam texto junto com a imagem: o texto também vai
        // para a área de transferência, antes de o menu do aparelho abrir.
        const copia = Promise.resolve(opcoes.copiar(texto));
        avisar(['Escolha o WhatsApp, o LinkedIn ou outro app.']);
        navigator.share(pacote).then(function () {
          return copia.then(function (copiou) {
            avisar([copiou ? 'Pronto. Se o texto não apareceu no post, cole: ele já está copiado.' : 'Pronto.']);
          });
        }).catch(function () { /* a pessoa fechou o menu */ });
      });
      botoes.append(compartilhar);
    } else {
      const linkedin = botao('Postar no LinkedIn', 'botao');
      linkedin.addEventListener('click', function () {
        const baixou = baixar();
        Promise.resolve(opcoes.copiar(texto)).then(function (copiou) {
          const abrirLinkedin = criar('a', '', 'Abrir o LinkedIn');
          abrirLinkedin.href = 'https://www.linkedin.com/feed/';
          abrirLinkedin.target = '_blank';
          abrirLinkedin.rel = 'noopener';
          let feito;
          if (baixou && copiou) feito = 'Baixei a imagem e copiei o texto. ';
          else if (baixou) feito = 'Baixei a imagem, mas não consegui copiar o texto: copie do quadro abaixo. ';
          else if (copiou) feito = 'Copiei o texto. ';
          else feito = 'Não consegui copiar: copie o texto do quadro abaixo. ';
          avisar([feito + 'No LinkedIn, clique em “Começar um post”, cole o texto' +
            (baixou ? ' e anexe a imagem ' + nomeArquivo : '') + '. ', abrirLinkedin]);
        });
      });
      botoes.append(linkedin);
    }

    const whatsapp = criar('a', 'botao botao-discreto', 'Enviar no WhatsApp');
    whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(texto);
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener';
    if (!toque) {
      whatsapp.addEventListener('click', function () {
        avisar(['O WhatsApp abre com o texto e o link. Para mandar a imagem também, use “Baixar imagem” e anexe o arquivo.']);
      });
    }

    const baixarImagem = botao('Baixar imagem', 'botao botao-discreto');
    baixarImagem.addEventListener('click', function () {
      if (baixar()) avisar(['Baixei a imagem ' + nomeArquivo + '.']);
    });
    if (!canvas) baixarImagem.hidden = true;

    const copiarTexto = botao('Copiar texto', 'botao botao-discreto');
    copiarTexto.addEventListener('click', function () { opcoes.copiar(texto, copiarTexto); });

    botoes.append(whatsapp, baixarImagem, copiarTexto);
    return area;
  }

  function numero(lista, rotulo, valor, detalhe) {
    const grupo = criar('div', 'final-numero');
    const dd = criar('dd', '', valor);
    if (detalhe) dd.append(criar('span', 'final-detalhe', detalhe));
    grupo.append(criar('dt', '', rotulo), dd);
    lista.append(grupo);
  }

  function mostrarFinal(registro, agora) {
    pararRelogio();
    pararContagem();
    partida = null;
    desenharCabecalho(true);
    el.inicio.hidden = true;
    el.form.hidden = false;
    el.form.classList.add('terminado');
    el.acoes.hidden = true;
    el.confirmar.hidden = true;
    el.aviso.textContent = '';

    const resultado = Desafio.corrigir(exercicio, registro.respostas);
    const marcas = resultado.itens.map(function (i) { return { certo: i.certo, erro: i.erro, motivo: i.motivo }; });
    desenharLinhas(registro.respostas, true);
    resultado.itens.forEach(function (item, i) {
      marcarLinha(i, marcas[i], agora ? i : null, item.certo ? '' : item.esperado);
    });
    desenharMapa(registro.respostas, marcas);
    el.cronometro.textContent = Desafio.formatarTempo(registro.segundos);
    el.cronometro.classList.add('parado');

    const caixaFinal = el.resultado;
    caixaFinal.textContent = '';
    caixaFinal.hidden = false;
    caixaFinal.classList.toggle('aparece', Boolean(agora) && !semMovimento());

    const titulo = criar('p', 'final-titulo ' + (registro.concluido ? 'final-certo' : 'final-fim'));
    const icone = criar('span', 'icone');
    icone.innerHTML = ICONES[registro.concluido ? 'certo' : 'errado'];
    let frase;
    if (registro.concluido) frase = 'Tudo certo!';
    else if (registro.desistiu) frase = 'Você desistiu. A solução de cada linha errada está na tabela, e a conta inteira, logo abaixo dela.';
    else frase = 'Terminou com ' + registro.acertos + ' de ' + registro.total + ' respostas certas.';
    titulo.append(icone, criar('strong', '', frase));
    caixaFinal.append(titulo);

    const lista = criar('dl', 'final-numeros');
    const penalidade = registro.erros * Desafio.PENALIDADE;
    numero(lista, 'Tempo', Desafio.formatarTempo(registro.segundos),
      penalidade ? 'com +' + penalidade + ' s de penalidade' : '');
    numero(lista, 'Erros', String(registro.erros || 0),
      plural(registro.conferencias ? registro.conferencias.length : 1, 'conferência', 'conferências'));
    if (exercicio.tipo === 'desafio' && registro.jogadoEm === exercicio.data) {
      const e = Desafio.estatisticas(dias(), hoje());
      numero(lista, 'Sequência', plural(e.sequencia, 'dia', 'dias'), e.melhorSequencia > e.sequencia ? 'melhor: ' + e.melhorSequencia : '');
    }
    caixaFinal.append(lista);

    if (registro.concluido && resultado.outraOrdem) {
      caixaFinal.append(criar('p', 'dica', 'Você usou uma ordem diferente da do maior para o menor, e ela também vale: nenhum bloco sobrepõe outro.'));
    }

    if (registro.concluido) caixaFinal.append(areaDeCompartilhar(registro));

    // A conta fica nesta mesma aba, logo abaixo da tabela.
    const acoes = criar('div', 'acoes final-acoes');
    const conta = botao('Ver a conta passo a passo', registro.concluido ? 'botao botao-discreto' : 'botao');
    conta.id = 'ver-solucao';
    conta.addEventListener('click', function () { TelaSolucao.abrir(true); });
    acoes.append(conta);

    if (exercicio.tipo === 'treino') {
      const outro = botao('Outro treino ' + Desafio.NIVEIS[exercicio.nivel].nome, 'botao botao-discreto');
      outro.addEventListener('click', function () { irParaTreino(exercicio.nivel); });
      acoes.append(outro);
    } else if (!doDiaDeHoje()) {
      const hojeLink = criar('a', 'botao botao-discreto', 'Ir para o desafio de hoje');
      hojeLink.href = '#desafio';
      acoes.append(hojeLink);
    }
    // Quem terminou e quer mais: um desafio de outro dia que ainda não fez.
    if (exercicio.tipo === 'desafio' && primeiroAnteriorPendente(listaDeAnteriores()) >= 0) {
      const outro = botao(doDiaDeHoje() ? 'Jogar um desafio anterior' : 'Jogar outro desafio anterior', 'botao botao-discreto');
      outro.addEventListener('click', irParaAnteriores);
      acoes.append(outro);
    }
    caixaFinal.append(acoes);

    if (exercicio.tipo === 'desafio' && doDiaDeHoje()) {
      const proximo = criar('p', 'proximo-desafio');
      caixaFinal.append(proximo);
      ligarContagem(proximo);
    }

    TelaSolucao.preparar(exercicio, registro);
    // Quem desistiu quer ver a conta: a solução já aparece aberta.
    if (registro.desistiu) TelaSolucao.abrir(false);

    if (agora) {
      caixaFinal.focus({ preventScroll: true });
      el.rotulo.closest('.painel').scrollIntoView({ block: 'start', behavior: semMovimento() ? 'auto' : 'smooth' });
    }
  }

  // ---------- histórico e faixa do planejador ----------

  function desenharEstatisticas() {
    const e = Desafio.estatisticas(dias(), hoje());
    el.numeros.textContent = '';
    const item = function (rotulo, valor) {
      const grupo = criar('div', 'numero');
      grupo.append(criar('dt', '', rotulo), criar('dd', '', valor));
      el.numeros.append(grupo);
    };
    item('Jogados', String(e.jogados));
    item('Concluídos', String(e.concluidos));
    item('Sequência', plural(e.sequencia, 'dia', 'dias'));
    item('Melhor sequência', plural(e.melhorSequencia, 'dia', 'dias'));
    item('Melhor tempo', e.melhorTempo === null ? 'nenhum ainda' : Desafio.formatarTempo(e.melhorTempo));
  }

  // ---------- desafios anteriores ----------

  // Lê os mesmos registros do histórico, sem mudar nada neles.
  function listaDeAnteriores() {
    const comecados = Object.keys(andamentos())
      .filter(function (chave) { return chave.indexOf('desafio:') === 0; })
      .map(function (chave) { return chave.slice('desafio:'.length); });
    return Desafio.desafiosAnteriores(hoje(), dias(), comecados);
  }

  function pendente(item) {
    return item.situacao === 'novo' || item.situacao === 'andamento';
  }

  // O primeiro da lista que a pessoa ainda não fez, sem contar o que está aberto.
  function primeiroAnteriorPendente(lista) {
    const aberto = exercicio && exercicio.tipo === 'desafio' ? exercicio.data : '';
    return lista.findIndex(function (item) { return pendente(item) && item.data !== aberto; });
  }

  function textoDaSituacao(item) {
    if (item.situacao === 'concluido') {
      return item.segundos === null ? 'Concluído'
        : 'Concluído em ' + Desafio.formatarTempo(item.segundos) + ', ' + Desafio.comErros(item.erros);
    }
    if (item.situacao === 'desistiu') return 'Você desistiu';
    if (item.situacao === 'incompleto') return 'Terminou sem concluir';
    if (item.situacao === 'andamento') return 'Em andamento';
    return 'Ainda não jogado';
  }

  // "terça-feira, 22/12"; de outro ano, "terça-feira, 22/12/2026".
  function dataDaLista(data) {
    const p = data.split('-');
    let semana = '';
    try {
      if (!diaDaSemana) diaDaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' });
      semana = diaDaSemana.format(new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])))) + ', ';
    } catch (erro) {
      // Navegador sem Intl: fica só a data.
    }
    return semana + p[2] + '/' + p[1] + (p[0] !== hoje().slice(0, 4) ? '/' + p[0] : '');
  }

  function desenharAnteriores() {
    const lista = listaDeAnteriores();
    el.anterioresLista.textContent = '';
    el.anteriores.hidden = lista.length === 0;
    if (!lista.length) {
      el.anterioresMais.hidden = true;
      return;
    }
    const aberto = exercicio && exercicio.tipo === 'desafio' ? exercicio.data : '';
    // O desafio aberto sempre aparece na lista, mesmo que seja antigo.
    const posicao = lista.findIndex(function (item) { return item.data === aberto; });
    if (posicao >= anterioresVisiveis) anterioresVisiveis = posicao + 1;

    for (const item of lista.slice(0, anterioresVisiveis)) {
      const link = criar('a', 'anterior');
      link.href = '#desafio=' + item.data;
      link.dataset.data = item.data;
      if (item.data === aberto) link.setAttribute('aria-current', 'true');

      const numero = criar('span', 'anterior-numero');
      // As partes escondidas só servem para o leitor de tela ler a linha como uma frase.
      numero.append(criar('span', 'sr-only', 'Desafio '), '#' + item.numero, criar('span', 'sr-only', ', '));
      const situacao = criar('span', 'anterior-situacao situacao-' + item.situacao);
      const icone = criar('span', 'icone');
      icone.innerHTML = ICONES[ICONE_DA_SITUACAO[item.situacao]];
      situacao.append(icone, textoDaSituacao(item), criar('span', 'sr-only', '. '));
      const data = criar('span', 'anterior-data', dataDaLista(item.data));
      data.append(criar('span', 'sr-only', ': '));
      link.append(numero, data, situacao, criar('span', 'anterior-acao', ACAO_DA_SITUACAO[item.situacao] || 'Ver resultado'));

      const li = criar('li');
      li.append(link);
      el.anterioresLista.append(li);
    }
    const faltam = lista.length - anterioresVisiveis;
    el.anterioresMais.hidden = faltam <= 0;
    el.anterioresMais.textContent = 'Mostrar mais antigos (' + faltam + ')';
  }

  // Escolheu um desafio na lista: a página sobe até ele, pronto para jogar.
  function irParaODesafio() {
    el.titulo.closest('.painel').scrollIntoView({ block: 'start', behavior: semMovimento() ? 'auto' : 'smooth' });
    let alvo;
    if (!el.inicio.hidden) alvo = el.jogar;
    else if (!el.resultado.hidden) alvo = el.resultado;
    else alvo = el.linhas.querySelector('input');
    if (alvo) alvo.focus({ preventScroll: true });
  }

  // Do fim do jogo até a lista, já no primeiro desafio que falta fazer.
  function irParaAnteriores() {
    const lista = listaDeAnteriores();
    const primeiro = primeiroAnteriorPendente(lista);
    if (primeiro >= anterioresVisiveis) anterioresVisiveis = primeiro + 1;
    desenharAnteriores();
    if (el.anteriores.hidden) return;
    el.anteriores.scrollIntoView({ block: 'start', behavior: semMovimento() ? 'auto' : 'smooth' });
    const alvo = primeiro >= 0 ? el.anterioresLista.querySelector('a[data-data="' + lista[primeiro].data + '"]') : null;
    (alvo || el.anterioresTitulo).focus({ preventScroll: true });
  }

  function desenharFaixa() {
    const alvo = opcoes.faixa;
    if (!alvo) return;
    const dia = hoje();
    const ex = Desafio.desafioDoDia(dia);
    const feito = Desafio.normalizarRegistro(dias()[dia], ex);
    alvo.textContent = '';
    const texto = criar('p', 'faixa-texto');
    texto.append(criar('strong', '', 'Desafio do dia #' + ex.numero));
    if (feito && feito.concluido) {
      const sequencia = Desafio.estatisticas(dias(), dia).sequencia;
      texto.append(' Você concluiu em ' + Desafio.formatarTempo(feito.segundos) + ', ' + Desafio.comErros(feito.erros) + '.' +
        (sequencia > 1 ? ' Sequência de ' + sequencia + ' dias.' : '') + ' Amanhã tem outro.');
    } else if (feito) {
      texto.append(' Você já jogou o de hoje. Amanhã tem outro.');
    } else {
      texto.append(' Uma rede nova para dividir entre os setores. Quanto tempo você leva?');
    }
    const link = criar('a', feito ? 'botao botao-discreto' : 'botao', feito ? 'Ver resultado' : 'Jogar');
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
    desenharEstatisticas();
    const feito = exercicio.tipo === 'desafio' ? Desafio.normalizarRegistro(dias()[exercicio.data], exercicio) : null;
    const salvo = andamentos()[chaveDo(exercicio)];
    if (feito) mostrarFinal(feito, false);
    else if (salvo && typeof salvo.inicio === 'number') retomar(salvo);
    else mostrarInicio();
    desenharAnteriores();
    if (levarAoDesafio) {
      levarAoDesafio = false;
      irParaODesafio();
    }
    // Primeira visita: as regras abrem sozinhas, antes do Jogar.
    if (!ler(CHAVE_REGRAS, false)) abrirRegras(true);
  }

  function sair() {
    pararRelogio();
    pararContagem();
  }

  function iniciar(config) {
    opcoes = Object.assign(opcoes, config);
    TelaSolucao.iniciar({
      abrirNoPlanejador: function () { opcoes.abrirNoPlanejador(estadoDoExercicio()); },
      aoFechar: function () {
        const voltar = document.getElementById('ver-solucao');
        if (voltar) voltar.focus();
      }
    });

    el.jogar.addEventListener('click', comecar);
    el.abrirRegras.addEventListener('click', function () { abrirRegras(false); });
    el.inicioRegras.addEventListener('click', function () { abrirRegras(true); });

    // Ao entrar num campo que só tem o começo escrito, o cursor vai para o fim.
    el.linhas.addEventListener('focusin', function (evento) {
      const campo = evento.target.closest('input');
      if (campo && !campo.readOnly && valorDoCampo(campo) === '') setTimeout(function () { cursorNoFim(campo); }, 0);
    });
    el.regras.addEventListener('close', aoFecharRegras);
    el.regras.addEventListener('click', function (evento) {
      // Clique no fundo escuro, fora da caixa, também fecha.
      if (evento.target === el.regras || evento.target.closest('[data-fechar]')) fecharRegras();
    });

    el.form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      conferir();
    });

    el.linhas.addEventListener('input', function (evento) {
      if (!partida) return;
      const campo = evento.target.closest('input');
      if (!campo) return;
      const i = Array.from(el.linhas.querySelectorAll('input')).indexOf(campo);
      partida.respostas[i] = valorDoCampo(campo);
      // A marca da conferência anterior não vale mais para a resposta nova.
      if (partida.marcas[i]) partida.marcas[i] = null;
      marcarLinha(i, null);
      salvarAndamento();
      agendarMapa();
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

    el.desistir.addEventListener('click', function () {
      el.acoes.hidden = true;
      el.confirmar.hidden = false;
      el.desistirNao.focus();
    });
    el.desistirNao.addEventListener('click', function () {
      el.confirmar.hidden = true;
      el.acoes.hidden = false;
      el.desistir.focus();
    });
    el.desistirSim.addEventListener('click', desistir);

    for (const b of el.treino) {
      b.addEventListener('click', function () { irParaTreino(b.dataset.nivel); });
    }

    // Cada desafio da lista é um link comum (#desafio=AAAA-MM-DD): dá para
    // abrir numa aba nova ou copiar. No clique normal, a página sobe até ele.
    el.anterioresLista.addEventListener('click', function (evento) {
      const link = evento.target.closest('a.anterior');
      if (!link || evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      if (link.hash === location.hash) {
        // É o desafio que já está aberto: o endereço não muda, então só sobe até ele.
        evento.preventDefault();
        irParaODesafio();
        return;
      }
      levarAoDesafio = true;
    });
    el.anterioresMais.addEventListener('click', function () {
      const antes = anterioresVisiveis;
      anterioresVisiveis += ANTERIORES_A_MAIS;
      desenharAnteriores();
      // O foco vai para o primeiro que apareceu agora.
      const novo = el.anterioresLista.querySelectorAll('a.anterior')[antes];
      (novo || el.anterioresTitulo).focus();
    });
  }

  globalThis.TelaDesafio = { iniciar: iniciar, abrir: abrir, sair: sair, desenharFaixa: desenharFaixa };
})();
