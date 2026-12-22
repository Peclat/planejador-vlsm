/*
 * Imagem do resultado do desafio, para postar no LinkedIn ou mandar no
 * WhatsApp, e a capa que aparece quando alguém cola o link do site.
 * As duas são desenhadas num <canvas>, com as cores do tema escuro.
 *
 * conteudo() só monta os textos e roda também no Node (testes);
 * desenhar() e capa() precisam do canvas do navegador.
 *
 * Funciona no navegador (window.Cartao) e no Node (require('./cartao.js')).
 */
(function (fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = fabrica(require('./desafio.js'));
  } else {
    globalThis.Cartao = fabrica(globalThis.Desafio);
  }
})(function (Desafio) {
  'use strict';

  const LARGURA = 1080; // 4:5, o formato que ocupa mais espaço no feed do celular
  const ALTURA = 1350;
  const MAX_LINHAS = 6; // conferências desenhadas; as mais antigas viram um aviso
  const ENDERECO = 'peclat.github.io/planejador-vlsm';

  const COR = {
    fundo: '#0b0b0b',
    painel: '#171717',
    borda: '#2c2c2c',
    linha: '#2c2c2c',
    tinta: '#efefef',
    tinta2: '#a3a3a3',
    destaque: '#6aabf1',
    certo: '#3ccf91',
    vazado: '#777777',
    vazadoFundo: '#202020',
    livre: '#383838',
    serie: ['#338ced', '#e76624', '#00a888']
  };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const MONO = '"Cascadia Mono", "SF Mono", Menlo, Consolas, "Roboto Mono", "Liberation Mono", monospace';

  function plural(n, um, varios) {
    return n + ' ' + (n === 1 ? um : varios);
  }

  function dataPorExtenso(data) {
    const p = String(data).split('-').map(Number);
    try {
      return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(Date.UTC(p[0], p[1] - 1, p[2])));
    } catch (erro) {
      return Desafio.dataBR(data);
    }
  }

  /*
   * Os textos da imagem. Como no texto para compartilhar, nada da rede base
   * nem das respostas: quem vê o post ainda pode jogar valendo.
   * registro = { segundos, erros, conferencias }; extra = { sequencia }, que
   * só entra no desafio feito no próprio dia.
   */
  function conteudo(exercicio, registro, extra) {
    const desafio = exercicio.tipo === 'desafio';
    const conferencias = (registro.conferencias || []).filter(Array.isArray);
    const quantas = Math.max(conferencias.length, 1);
    const erros = registro.erros || 0;
    const numeros = [
      { rotulo: 'Erros', valor: String(erros) },
      { rotulo: 'Conferências', valor: String(quantas) }
    ];
    const sequencia = extra && extra.sequencia;
    if (desafio && sequencia > 0) numeros.push({ rotulo: 'Sequência', valor: plural(sequencia, 'dia', 'dias') });

    const titulo = desafio ? '#' + exercicio.numero : 'Nível ' + Desafio.NIVEIS[exercicio.nivel].nome;
    const data = desafio ? dataPorExtenso(exercicio.data) : 'Exercício de treino';
    const tempo = Desafio.formatarTempo(registro.segundos);
    return {
      rotulo: desafio ? 'DESAFIO DE VLSM DO DIA' : 'TREINO DE VLSM',
      titulo: titulo,
      data: data,
      enunciado: 'Uma rede ' + Desafio.prefixoDaBase(exercicio) + ' dividida entre ' + exercicio.setores.length + ' setores',
      tempo: tempo,
      numeros: numeros,
      conferencias: conferencias.slice(-MAX_LINHAS),
      antes: Math.max(0, conferencias.length - MAX_LINHAS),
      legenda: 'Cada linha é uma conferência. Quadrado cheio: setor certo. Vazado: errado.',
      chamada: desafio ? 'Consegue mais rápido?' : 'Tente o mesmo exercício.',
      endereco: ENDERECO,
      descricao: (desafio ? 'Resultado do desafio de VLSM ' + titulo + ', de ' + data : 'Resultado de um treino de VLSM, nível ' +
        Desafio.NIVEIS[exercicio.nivel].nome) + ': ' + tempo + ', ' + Desafio.comErros(erros) + ', ' +
        plural(quantas, 'conferência', 'conferências') + '.'
    };
  }

  // ---------- desenho ----------

  function preparar(canvas, largura, altura) {
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'alphabetic';
    return ctx;
  }

  function arredondado(ctx, x, y, largura, altura, raio) {
    const r = Math.min(raio, largura / 2, altura / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + largura, y, x + largura, y + altura, r);
    ctx.arcTo(x + largura, y + altura, x, y + altura, r);
    ctx.arcTo(x, y + altura, x, y, r);
    ctx.arcTo(x, y, x + largura, y, r);
    ctx.closePath();
  }

  // Escreve o texto e diminui a letra até caber em "maximo", se houver.
  function escrever(ctx, valor, x, y, estilo) {
    const familia = estilo.familia || SANS;
    const peso = estilo.peso || 400;
    let tamanho = estilo.tamanho;
    ctx.font = peso + ' ' + tamanho + 'px ' + familia;
    while (estilo.maximo && tamanho > 12 && ctx.measureText(valor).width > estilo.maximo) {
      tamanho -= 2;
      ctx.font = peso + ' ' + tamanho + 'px ' + familia;
    }
    ctx.fillStyle = estilo.cor || COR.tinta;
    ctx.textAlign = estilo.alinhar || 'left';
    ctx.fillText(valor, x, y);
    return ctx.measureText(valor).width;
  }

  function divisoria(ctx, de, ate, y) {
    ctx.fillStyle = COR.linha;
    ctx.fillRect(de, y, ate - de, 2);
  }

  // As três barras do ícone da página: azul, laranja e verde.
  function marca(ctx, x, y) {
    const partes = [[0, 28, COR.serie[0]], [32, 14, COR.serie[1]], [50, 10, COR.serie[2]]];
    for (const [deslocamento, largura, cor] of partes) {
      arredondado(ctx, x + deslocamento, y, largura, 24, 4);
      ctx.fillStyle = cor;
      ctx.fill();
    }
  }

  function painel(ctx, largura, altura, margem, raio) {
    ctx.fillStyle = COR.fundo;
    ctx.fillRect(0, 0, largura, altura);
    arredondado(ctx, margem, margem, largura - 2 * margem, altura - 2 * margem, raio);
    ctx.fillStyle = COR.painel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COR.borda;
    ctx.stroke();
  }

  // Um quadrado por setor, uma linha por conferência. Certo é cheio; errado é vazado.
  function quadrados(ctx, linhas, x, y, lado, folga) {
    linhas.forEach(function (linha, l) {
      linha.forEach(function (certo, c) {
        const qx = x + c * (lado + folga);
        const qy = y + l * (lado + folga);
        const raio = Math.max(4, Math.round(lado * 0.18));
        if (certo) {
          arredondado(ctx, qx, qy, lado, lado, raio);
          ctx.fillStyle = COR.certo;
          ctx.fill();
        } else {
          const borda = Math.max(3, Math.round(lado * 0.07));
          arredondado(ctx, qx + borda / 2, qy + borda / 2, lado - borda, lado - borda, raio);
          ctx.fillStyle = COR.vazadoFundo;
          ctx.fill();
          ctx.lineWidth = borda;
          ctx.strokeStyle = COR.vazado;
          ctx.stroke();
        }
      });
    });
  }

  // A imagem do resultado, 1080 x 1350.
  function desenhar(canvas, c) {
    const ctx = preparar(canvas, LARGURA, ALTURA);
    painel(ctx, LARGURA, ALTURA, 40, 36);
    const esquerda = 104;
    const direita = LARGURA - 104;
    const largura = direita - esquerda;

    escrever(ctx, c.rotulo, esquerda, 150, { peso: 650, tamanho: 30, cor: COR.destaque, maximo: largura - 90 });
    marca(ctx, direita - 60, 128);
    escrever(ctx, c.titulo, esquerda, 272, { peso: 750, tamanho: 120, maximo: largura });
    escrever(ctx, c.data, esquerda, 332, { tamanho: 36, cor: COR.tinta2, maximo: largura });
    escrever(ctx, c.enunciado, esquerda, 388, { peso: 550, tamanho: 36, maximo: largura });
    divisoria(ctx, esquerda, direita, 432);

    escrever(ctx, 'Tempo', esquerda, 494, { peso: 500, tamanho: 30, cor: COR.tinta2 });
    escrever(ctx, c.tempo, esquerda - 6, 652, { peso: 700, tamanho: 176, familia: MONO, maximo: largura });
    const coluna = largura / c.numeros.length;
    c.numeros.forEach(function (n, i) {
      const x = esquerda + i * coluna;
      escrever(ctx, n.rotulo, x, 728, { tamanho: 28, cor: COR.tinta2, maximo: coluna - 20 });
      escrever(ctx, n.valor, x, 788, { peso: 650, tamanho: 52, maximo: coluna - 20 });
    });
    divisoria(ctx, esquerda, direita, 834);

    escrever(ctx, c.legenda, esquerda, 888, { tamanho: 26, cor: COR.tinta2, maximo: largura });
    let topo = 918;
    if (c.antes) {
      escrever(ctx, 'Antes destas, mais ' + plural(c.antes, 'conferência', 'conferências') + '.', esquerda, topo + 26,
        { tamanho: 24, cor: COR.tinta2, maximo: largura });
      topo += 46;
    }
    const linhas = c.conferencias.length ? c.conferencias : [[]];
    const colunas = Math.max(1, Math.max.apply(null, linhas.map(function (l) { return l.length; })));
    const folga = 12;
    const espaco = 1136 - topo;
    const lado = Math.max(14, Math.min(64,
      Math.floor((espaco - (linhas.length - 1) * folga) / linhas.length),
      Math.floor((largura - (colunas - 1) * folga) / colunas)));
    quadrados(ctx, linhas, esquerda, topo, lado, folga);

    divisoria(ctx, esquerda, direita, 1166);
    escrever(ctx, c.chamada, esquerda, 1236, { peso: 700, tamanho: 46, maximo: largura });
    escrever(ctx, c.endereco, esquerda, 1286, { peso: 550, tamanho: 32, cor: COR.destaque, maximo: largura });
    return canvas;
  }

  // A capa do link (og:image), 1200 x 630, com o exemplo das regras.
  function capa(canvas) {
    const largura = 1200;
    const altura = 630;
    const ctx = preparar(canvas, largura, altura);
    painel(ctx, largura, altura, 28, 28);
    const esquerda = 84;
    const direita = largura - 84;
    const util = direita - esquerda;

    escrever(ctx, 'DESAFIO DE VLSM DO DIA', esquerda, 116, { peso: 650, tamanho: 26, cor: COR.destaque });
    marca(ctx, direita - 60, 96);
    escrever(ctx, 'Divida a rede entre os setores.', esquerda, 200, { peso: 750, tamanho: 60, maximo: util });
    escrever(ctx, 'Quanto tempo você leva?', esquerda, 270, { peso: 750, tamanho: 60, maximo: util });
    escrever(ctx, 'Um desafio novo por dia, o mesmo para todo mundo. Sem cadastro.', esquerda, 322,
      { tamanho: 28, cor: COR.tinta2, maximo: util });

    // 192.168.1.0/24 dividida entre Vendas, TI e RH, como no exemplo do "Como jogar".
    const topoBarra = 360;
    const alturaBarra = 56;
    const folga = 4;
    const blocos = [
      { nome: 'Vendas /26', curto: 'Vendas', parte: 64, cor: COR.serie[0] },
      { nome: 'TI /27', curto: 'TI', parte: 32, cor: COR.serie[1] },
      { nome: 'RH /28', curto: 'RH', parte: 16, cor: COR.serie[2] },
      { nome: 'livre', curto: '', parte: 144, cor: COR.livre }
    ];
    let x = esquerda;
    for (const b of blocos) {
      const w = (b.parte / 256) * util - (b.nome === 'livre' ? 0 : folga);
      arredondado(ctx, x, topoBarra, w, alturaBarra, 6);
      ctx.fillStyle = b.cor;
      ctx.fill();
      ctx.font = '650 22px ' + SANS;
      const rotulo = ctx.measureText(b.nome).width + 24 <= w ? b.nome : ctx.measureText(b.curto).width + 16 <= w ? b.curto : '';
      if (rotulo) escrever(ctx, rotulo, x + 12, topoBarra + 36, { peso: 650, tamanho: 22, cor: b.nome === 'livre' ? COR.tinta2 : '#ffffff' });
      x += w + folga;
    }
    escrever(ctx, '192.168.1.0', esquerda, topoBarra + alturaBarra + 32, { tamanho: 22, familia: MONO, cor: COR.tinta2 });
    escrever(ctx, '192.168.1.255', direita, topoBarra + alturaBarra + 32, { tamanho: 22, familia: MONO, cor: COR.tinta2, alinhar: 'right' });
    divisoria(ctx, esquerda, direita, 482);

    escrever(ctx, ENDERECO, esquerda, 534, { peso: 600, tamanho: 30, cor: COR.destaque, maximo: util });
    escrever(ctx, 'Tem também um planejador com a conta passo a passo e os comandos Cisco.', esquerda, 574,
      { tamanho: 22, cor: COR.tinta2, maximo: util });
    return canvas;
  }

  // O PNG do canvas. toBlob é assíncrono; navegador sem ele usa o dataURL.
  function paraBlob(canvas) {
    return new Promise(function (resolver) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) { resolver(blob); }, 'image/png');
        return;
      }
      const dados = canvas.toDataURL('image/png').split(',')[1];
      const bytes = atob(dados);
      const lista = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) lista[i] = bytes.charCodeAt(i);
      resolver(new Blob([lista], { type: 'image/png' }));
    });
  }

  return {
    LARGURA: LARGURA,
    ALTURA: ALTURA,
    MAX_LINHAS: MAX_LINHAS,
    conteudo: conteudo,
    desenhar: desenhar,
    capa: capa,
    paraBlob: paraBlob
  };
});
