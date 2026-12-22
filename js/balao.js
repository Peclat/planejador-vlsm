/*
 * Balão dos botões "?": abre no clique, fecha com Esc, com um clique fora ou
 * quando o foco vai para outro lugar. Fica por cima da página (position:
 * fixed), para a rolagem da tabela não cortar o texto, e acompanha o botão
 * quando a página rola.
 *
 * O texto do balão é lido pelo leitor de tela numa região "status", porque o
 * balão em si fica no fim da página, longe do botão.
 */
(function () {
  'use strict';

  let balao = null;
  let anuncio = null;
  let aberto = null;
  let obterTexto = null;
  let quadro = 0;

  function criar(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto != null) no.textContent = texto;
    return no;
  }

  function posicionar() {
    if (!aberto) return;
    const alvo = aberto.getBoundingClientRect();
    const largura = window.innerWidth;
    const altura = window.innerHeight;
    // O botão saiu da tela: o balão não teria onde ficar.
    if (alvo.bottom < 0 || alvo.top > altura || !aberto.isConnected) {
      fechar(false);
      return;
    }
    const margem = 8;
    const caixa = balao.getBoundingClientRect();
    let esquerda = alvo.left + alvo.width / 2 - caixa.width / 2;
    esquerda = Math.max(margem, Math.min(largura - caixa.width - margem, esquerda));
    let topo = alvo.bottom + 6;
    if (topo + caixa.height > altura - margem && alvo.top - caixa.height - 6 > margem) {
      topo = alvo.top - caixa.height - 6;
    }
    balao.style.left = Math.round(esquerda) + 'px';
    balao.style.top = Math.round(topo) + 'px';
  }

  function agendarPosicao() {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(posicionar);
  }

  function abrir(botao) {
    const ajuda = obterTexto ? obterTexto(botao.dataset.ajuda, botao) : null;
    if (!ajuda) return;
    balao.textContent = '';
    balao.append(criar('p', 'balao-titulo', ajuda.titulo));
    // Contas como "62 − 50 = 12" não quebram no meio da linha.
    for (const texto of ajuda.texto) balao.append(criar('p', '', texto.replace(/ ([−+=×]) /g, '\u00a0$1\u00a0')));
    if (aberto && aberto !== botao) aberto.setAttribute('aria-expanded', 'false');
    aberto = botao;
    botao.setAttribute('aria-expanded', 'true');
    balao.hidden = false;
    balao.style.left = '0px';
    balao.style.top = '0px';
    posicionar();
    // Esvazia antes, para o leitor de tela repetir o texto se for o mesmo balão de novo.
    anuncio.textContent = '';
    setTimeout(function () {
      if (aberto === botao) anuncio.textContent = ajuda.titulo + '. ' + ajuda.texto.join(' ');
    }, 60);
  }

  function fechar(devolverFoco) {
    if (!aberto) return;
    const botao = aberto;
    aberto = null;
    balao.hidden = true;
    anuncio.textContent = '';
    if (botao.isConnected) {
      botao.setAttribute('aria-expanded', 'false');
      if (devolverFoco) botao.focus();
    }
  }

  // Botão de ajuda pronto, para as partes da página desenhadas pelo JavaScript.
  function botao(chave, rotulo) {
    const b = criar('button', 'ajuda');
    b.type = 'button';
    b.dataset.ajuda = chave;
    b.setAttribute('aria-label', 'Ajuda: ' + rotulo);
    b.setAttribute('aria-expanded', 'false');
    b.append(criar('span', '', '?'));
    b.firstChild.setAttribute('aria-hidden', 'true');
    return b;
  }

  function iniciar(fonte) {
    obterTexto = fonte;
    balao = criar('div', 'balao');
    balao.id = 'balao-ajuda';
    balao.hidden = true;
    balao.setAttribute('aria-hidden', 'true');
    anuncio = criar('div', 'sr-only');
    anuncio.setAttribute('role', 'status');
    document.body.append(balao, anuncio);

    for (const b of document.querySelectorAll('button.ajuda')) b.setAttribute('aria-expanded', 'false');

    document.addEventListener('click', function (evento) {
      const alvo = evento.target.closest('button.ajuda');
      if (!alvo) return;
      evento.preventDefault();
      if (aberto === alvo) fechar(false);
      else abrir(alvo);
    });
    document.addEventListener('pointerdown', function (evento) {
      if (aberto && !evento.target.closest('button.ajuda, .balao')) fechar(false);
    });
    document.addEventListener('focusin', function (evento) {
      if (aberto && evento.target !== aberto && !balao.contains(evento.target)) fechar(false);
    });
    document.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape' && aberto) {
        evento.preventDefault();
        evento.stopPropagation();
        fechar(true);
      }
    }, true);
    window.addEventListener('scroll', agendarPosicao, true);
    window.addEventListener('resize', agendarPosicao);
  }

  globalThis.Balao = { iniciar: iniciar, fechar: fechar, botao: botao };
})();
