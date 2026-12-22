/*
 * Tutorial para iniciantes, no topo do planejador: abre e fecha, mostra um
 * passo por vez e tem o botão que põe o exemplo do tutorial no formulário.
 * O texto e as contas vêm de explicacao.js; aqui fica só o desenho.
 */
(function () {
  'use strict';

  const Explicacao = globalThis.Explicacao;
  const $ = (seletor) => document.querySelector(seletor);

  let el = null;
  let passos = [];
  let atual = 0;
  let acoes = {};
  let desfazer = null;

  function criar(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto != null) no.textContent = texto;
    return no;
  }

  // Contas como "256 − 64 = 192" não quebram no meio da linha.
  function semQuebra(texto) {
    return texto.replace(/ ([−+=×]) /g, '\u00a0$1\u00a0');
  }

  function paragrafo(texto, classe) {
    return criar('p', classe || 'tutorial-texto', semQuebra(texto));
  }

  // "192.168.10.2 a 192.168.10.254" -> ".2 a .254"
  function curto(valor) {
    return valor.replace(/\d+\.\d+\.\d+\./g, '.');
  }

  // "endereços = 2^(32 − prefixo)", com o expoente em sobrescrito.
  function formula(texto) {
    const linha = criar('p', 'tutorial-formula');
    const partes = /^(.*)2\^\((.+)\)(.*)$/.exec(texto);
    if (!partes) {
      linha.textContent = texto;
      return linha;
    }
    linha.append(partes[1] + '2', criar('sup', '', partes[2]), partes[3]);
    return linha;
  }

  // Bits de rede e de host separados, como no passo a passo do plano.
  function linhaBinaria(item, prefixo) {
    let rede = '';
    let host = '';
    let contados = 0;
    for (const c of item.bits) {
      // O ponto entre um octeto de rede e um de host fica com a rede.
      if (contados < prefixo || (c === '.' && contados === prefixo)) rede += c;
      else host += c;
      if (c !== '.') contados++;
    }
    const linha = criar('div', 'binario-linha');
    const bits = criar('code', 'binario-bits');
    bits.append(criar('span', 'bits-rede', rede), criar('span', 'bits-host', host));
    linha.append(criar('span', 'binario-rotulo', item.rotulo), bits, criar('code', 'binario-decimal', item.decimal));
    return linha;
  }

  // Barra do exemplo: os blocos na rede base, com o começo de cada um embaixo.
  function barraDaSoma(p) {
    const total = 256;
    const figura = criar('div', 'tutorial-barra');
    figura.setAttribute('aria-hidden', 'true');
    const barra = criar('div', 'exemplo-barra');
    const regua = criar('div', 'tutorial-regua');
    let fim = 0;
    for (const l of p.linhas) {
      const bloco = criar('span', 'exemplo-bloco');
      bloco.style.width = 'calc(' + (l.tamanho / total) * 100 + '% - 2px)';
      // Bloco estreito leva só o nome, para o rótulo não ficar cortado.
      bloco.append(criar('span', '', l.tamanho / total < 0.1 ? l.nome : l.nome + ' /' + l.prefixo));
      barra.append(bloco);
      const marca = criar('span', '', String(l.inicio));
      marca.style.left = (l.inicio / total) * 100 + '%';
      regua.append(marca);
      fim = l.inicio + l.tamanho;
    }
    const livre = criar('span', 'exemplo-livre');
    livre.append(criar('span', '', 'livre'));
    barra.append(livre);
    const marca = criar('span', 'tutorial-regua-livre', String(fim));
    marca.style.left = (fim / total) * 100 + '%';
    regua.append(marca);
    figura.append(barra, regua);
    return figura;
  }

  const DESENHOS = {
    conceitos: function (p, alvo) {
      const faixa = criar('div', 'tutorial-faixa');
      faixa.setAttribute('aria-hidden', 'true');
      for (const t of p.termos) {
        const parte = criar('div', 'tutorial-faixa-parte tutorial-faixa-' + t.id);
        parte.append(criar('span', 'tutorial-faixa-nome', t.nome), criar('span', 'tutorial-faixa-valor', curto(t.valor)));
        faixa.append(parte);
      }
      const termos = criar('dl', 'tutorial-termos');
      for (const t of p.termos) {
        const dt = criar('dt');
        dt.append(criar('strong', '', t.nome), ' ', criar('code', '', t.valor));
        termos.append(dt, criar('dd', '', semQuebra(t.texto)));
      }
      alvo.append(paragrafo(p.texto), faixa, termos, paragrafo(p.fecho));
    },

    prefixo: function (p, alvo) {
      const grade = criar('div', 'binario tutorial-binario');
      grade.style.setProperty('--cor', 'var(--serie-1)');
      for (const item of p.binario) grade.append(linhaBinaria(item, p.prefixo));
      alvo.append(
        paragrafo(p.texto),
        criar('p', 'tutorial-destaque', semQuebra(p.conta)),
        grade,
        paragrafo('Os ' + p.prefixo + ' primeiros bits são da rede. Os ' + (32 - p.prefixo) + ' bits em destaque são dos hosts.', 'dica'),
        paragrafo(p.fecho)
      );
    },

    conta: function (p, alvo) {
      const caixa = criar('div', 'tutorial-formulas');
      for (const f of p.formulas) caixa.append(formula(f));
      const lista = criar('ul', 'tutorial-lista');
      for (const e of p.exemplos) lista.append(criar('li', '', semQuebra(e.texto)));
      alvo.append(caixa, criar('p', 'tutorial-subtitulo', 'Três exemplos:'), lista, paragrafo(p.fecho));
    },

    tabela: function (p, alvo) {
      const rolagem = criar('div', 'tabela-rolagem tutorial-tabela');
      const tabela = criar('table', 'tabela');
      tabela.append(criar('caption', 'sr-only', 'Prefixos de /24 a /30'));
      const cabeca = criar('thead');
      const linhaCabeca = criar('tr');
      for (const [titulo, num] of [['Prefixo', false], ['Máscara', false], ['Endereços', true], ['Hosts úteis', true]]) {
        const th = criar('th', num ? 'num' : '', titulo);
        th.scope = 'col';
        linhaCabeca.append(th);
      }
      cabeca.append(linhaCabeca);
      const corpo = criar('tbody');
      for (const l of p.linhas) {
        const tr = criar('tr');
        tr.append(
          criar('td', 'mono', '/' + l.prefixo),
          criar('td', 'mono', l.mascara),
          criar('td', 'num', String(l.enderecos)),
          criar('td', 'num', String(l.uteis))
        );
        corpo.append(tr);
      }
      tabela.append(cabeca, corpo);
      rolagem.append(tabela);
      alvo.append(paragrafo(p.texto), rolagem, paragrafo(p.fecho));
    },

    escolher: function (p, alvo) {
      const lista = criar('ul', 'tutorial-lista');
      for (const s of p.setores) lista.append(criar('li', '', semQuebra(s.texto)));
      alvo.append(
        paragrafo(p.texto),
        criar('p', 'tutorial-destaque', semQuebra(p.caso)),
        criar('p', 'tutorial-subtitulo', 'No exemplo do tutorial:'),
        lista,
        paragrafo(p.fecho)
      );
    },

    somar: function (p, alvo) {
      const lista = criar('ol', 'tutorial-soma');
      for (const l of p.linhas) {
        const li = criar('li');
        li.append(criar('span', 'tutorial-seta', l.seta), criar('span', 'tutorial-conta', l.soma));
        lista.append(li);
      }
      const proximo = criar('p', 'tutorial-destaque');
      proximo.append('Próximo endereço livre: ', criar('code', '', p.proximo));
      alvo.append(
        paragrafo(p.texto + ' Rede base: ' + p.base + '.'),
        lista,
        proximo,
        barraDaSoma(p),
        paragrafo(p.fecho),
        paragrafo('Clique em "Preencher com exemplo" e o planejador faz esta mesma conta, com a tabela, o passo a passo e os comandos.', 'dica')
      );
    }
  };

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

  function desenhar(focarTitulo) {
    const p = passos[atual];
    el.contador.textContent = 'Passo ' + (atual + 1) + ' de ' + passos.length;
    el.passo.textContent = '';
    const titulo = criar('h3', 'tutorial-titulo', p.titulo);
    titulo.id = 'tutorial-titulo-passo';
    titulo.tabIndex = -1;
    el.passo.append(titulo);
    DESENHOS[p.id](p, el.passo);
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

  function abrir() {
    el.corpo.hidden = false;
    el.alternar.setAttribute('aria-expanded', 'true');
    el.alternar.textContent = 'Fechar o tutorial';
    desenhar(false);
  }

  function fechar(devolverFoco) {
    el.corpo.hidden = true;
    el.alternar.setAttribute('aria-expanded', 'false');
    el.alternar.textContent = 'Abrir o tutorial';
    if (devolverFoco) el.alternar.focus();
  }

  function aviso(texto, comAcoes) {
    el.aviso.textContent = texto;
    el.avisoAcoes.hidden = !comAcoes;
  }

  // Chamado pelo planejador quando a pessoa mexe no plano: o "Desfazer" perderia a edição.
  function esquecer() {
    if (!desfazer) return;
    desfazer = null;
    aviso('', false);
  }

  function ligar() {
    el.alternar.addEventListener('click', function () {
      if (el.corpo.hidden) abrir();
      else fechar(false);
    });
    el.anterior.addEventListener('click', function () { irPara(atual - 1); });
    el.proximo.addEventListener('click', function () { irPara(atual + 1); });
    el.trilha.addEventListener('click', function (evento) {
      const botao = evento.target.closest('button[data-passo]');
      if (botao) irPara(Number(botao.dataset.passo));
    });
    el.corpo.addEventListener('keydown', function (evento) {
      if (evento.target.matches('input, select, textarea')) return;
      if (evento.key === 'ArrowRight') irPara(atual + 1);
      else if (evento.key === 'ArrowLeft') irPara(atual - 1);
      else if (evento.key === 'Escape') fechar(true);
      else return;
      evento.preventDefault();
    });

    el.preencher.addEventListener('click', function () {
      desfazer = acoes.preencher();
      const ex = Explicacao.exemploDoTutorial();
      const nomes = ex.setores.map(function (s) { return s.nome; });
      aviso('Pronto: o planejador abaixo agora divide ' + ex.redeBase + ' entre ' + nomes.slice(0, -1).join(', ') + ' e ' +
        nomes[nomes.length - 1] + '.', true);
    });
    el.ver.addEventListener('click', function () {
      acoes.verPassos();
    });
    el.desfazer.addEventListener('click', function () {
      if (!desfazer) return;
      const volta = desfazer;
      desfazer = null;
      volta();
      aviso('Voltei o planejador para como estava antes do exemplo.', false);
      el.preencher.focus();
    });
  }

  /*
   * opcoes.preencher(): põe o exemplo no formulário e devolve a função que desfaz.
   * opcoes.verPassos(): abre o passo a passo do plano.
   */
  function iniciar(opcoes) {
    acoes = opcoes || {};
    el = {
      secao: $('#tutorial'),
      alternar: $('#tutorial-alternar'),
      corpo: $('#tutorial-corpo'),
      contador: $('#tutorial-contador'),
      trilha: $('#tutorial-trilha'),
      passo: $('#tutorial-passo'),
      anterior: $('#tutorial-anterior'),
      proximo: $('#tutorial-proximo'),
      preencher: $('#tutorial-preencher'),
      aviso: $('#tutorial-aviso'),
      avisoAcoes: $('#tutorial-aviso-acoes'),
      ver: $('#tutorial-ver'),
      desfazer: $('#tutorial-desfazer'),
      anuncio: $('#tutorial-anuncio')
    };
    passos = Explicacao.tutorial();
    desenharTrilha();
    ligar();
  }

  globalThis.TelaTutorial = { iniciar: iniciar, esquecer: esquecer };
})();
