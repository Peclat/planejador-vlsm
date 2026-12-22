/*
 * Desafio de VLSM: gera exercícios a partir de uma semente, corrige as
 * respostas e calcula o histórico de quem joga.
 *
 * O desafio do dia sai da data. Todo mundo recebe o mesmo exercício no mesmo
 * dia sem servidor nenhum, e por isso o gerador não pode mudar: qualquer
 * mudança troca o exercício de todos os dias. Se for preciso mudar, aumente
 * VERSAO.
 *
 * Funciona no navegador (window.Desafio) e no Node (require('./desafio.js')).
 */
(function (fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = fabrica(require('./vlsm.js'));
  } else {
    globalThis.Desafio = fabrica(globalThis.VLSM);
  }
})(function (VLSM) {
  'use strict';

  const VERSAO = 1;
  const PRIMEIRO_DIA = '2026-12-22'; // desafio #1
  const ENDERECO = 'https://peclat.github.io/planejador-vlsm/';

  // Os blocos saem como frações da rede base: divisor 4 num /24 dá um bloco de 64.
  const NIVEIS = {
    facil: {
      nome: 'fácil',
      prefixos: [24],
      setores: [3, 4],
      divisores: [[4, 3], [8, 3], [16, 2], [32, 1]],
      link: 0,
      ocupacao: 0.4,
      distintos: 2
    },
    medio: {
      nome: 'médio',
      prefixos: [24],
      setores: [5, 6],
      divisores: [[2, 1], [4, 3], [8, 4], [16, 3], [32, 2]],
      link: 0.6,
      ocupacao: 0.6,
      distintos: 3
    },
    dificil: {
      nome: 'difícil',
      prefixos: [23, 22],
      setores: [6, 8],
      divisores: [[2, 1], [4, 3], [8, 3], [16, 3], [32, 2], [64, 1]],
      link: 0.8,
      ocupacao: 0.55,
      distintos: 4
    }
  };

  // Nomes agrupados pelo tamanho que costumam ter numa empresa ou escola.
  const NOMES = {
    grandes: ['Alunos', 'Wi-Fi Visitantes', 'Produção', 'Atendimento', 'Vendas', 'Professores', 'Call Center', 'Operacional'],
    medios: ['Financeiro', 'Marketing', 'Engenharia', 'Suporte', 'Compras', 'Logística', 'Comercial', 'Câmeras',
      'Telefonia IP', 'Laboratório', 'Biblioteca', 'Estoque'],
    pequenos: ['RH', 'TI', 'Diretoria', 'Jurídico', 'Recepção', 'Impressoras', 'Servidores', 'Contabilidade',
      'Qualidade', 'Secretaria', 'Manutenção', 'Expedição']
  };
  const LINKS = ['Link WAN', 'Link entre roteadores', 'Link Matriz-Filial'];

  // ---------- sorteio com semente ----------
  // Os operadores de bit daqui são de propósito: o sorteio trabalha com
  // inteiros de 32 bits. Nenhum endereço IP passa por eles.

  function misturar(texto) {
    let h = 1779033703 ^ texto.length;
    for (let i = 0; i < texto.length; i++) {
      h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // Mulberry32: a mesma semente dá a mesma sequência em qualquer navegador.
  function sorteador(texto) {
    let estado = misturar(String(texto));
    function numero() {
      estado = (estado + 0x6D2B79F5) | 0;
      let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      numero: numero,
      inteiro: function (minimo, maximo) {
        return minimo + Math.floor(numero() * (maximo - minimo + 1));
      },
      item: function (lista) {
        return lista[Math.floor(numero() * lista.length)];
      },
      // lista de [valor, peso]
      pesado: function (lista) {
        const total = lista.reduce(function (soma, par) { return soma + par[1]; }, 0);
        let r = numero() * total;
        for (const par of lista) {
          r -= par[1];
          if (r < 0) return par[0];
        }
        return lista[lista.length - 1][0];
      },
      embaralhar: function (lista) {
        const copia = lista.slice();
        for (let i = copia.length - 1; i > 0; i--) {
          const j = Math.floor(numero() * (i + 1));
          const troca = copia[i];
          copia[i] = copia[j];
          copia[j] = troca;
        }
        return copia;
      }
    };
  }

  // ---------- geração ----------

  function sortearRedeBase(s, prefixo) {
    const passo = Math.pow(2, 24 - prefixo); // quanto o 3º octeto anda: 1 num /24, 2 num /23, 4 num /22
    const terceiro = passo * s.inteiro(0, 256 / passo - 1);
    const faixa = s.pesado([['192', 2], ['172', 1], ['10', 1]]);
    let inicio;
    if (faixa === '192') inicio = '192.168';
    else if (faixa === '172') inicio = '172.' + s.inteiro(16, 31);
    else inicio = '10.' + s.inteiro(0, 255);
    return inicio + '.' + terceiro + '.0/' + prefixo;
  }

  function sortearTamanhos(s, nivel, tamanhoBase, quantidade, comLink) {
    const semLink = quantidade - (comLink ? 1 : 0);
    for (let tentativa = 0; tentativa < 500; tentativa++) {
      const tamanhos = [];
      for (let i = 0; i < semLink; i++) tamanhos.push(tamanhoBase / s.pesado(nivel.divisores));
      if (comLink) tamanhos.push(4);
      const soma = tamanhos.reduce(function (a, b) { return a + b; }, 0);
      if (soma > tamanhoBase || soma < tamanhoBase * nivel.ocupacao) continue;
      const contagem = new Map();
      for (const t of tamanhos) contagem.set(t, (contagem.get(t) || 0) + 1);
      if (contagem.size < nivel.distintos) continue;
      if (Math.max.apply(null, Array.from(contagem.values())) > 3) continue;
      return tamanhos;
    }
    // Quase nunca chega aqui. Se chegar, cada bloco tem metade do anterior.
    const tamanhos = [];
    let t = tamanhoBase / 2;
    for (let i = 0; i < semLink; i++) {
      tamanhos.push(Math.max(t, 8));
      t /= 2;
    }
    if (comLink) tamanhos.push(4);
    return tamanhos;
  }

  // Hosts que pedem exatamente esse bloco: um a mais do que cabe na metade.
  // Às vezes sai a ponta da faixa, que é onde mais se erra.
  function sortearHosts(s, tamanho) {
    if (tamanho === 4) return 2;
    const minimo = tamanho / 2 - 1;
    const maximo = tamanho - 2;
    const r = s.numero();
    if (r < 0.12) return maximo;
    if (r < 0.24) return minimo;
    return s.inteiro(minimo, maximo);
  }

  function sortearNome(s, hosts, usados) {
    const grupo = hosts >= 50 ? 'grandes' : hosts >= 13 ? 'medios' : 'pequenos';
    let opcoes = NOMES[grupo].filter(function (n) { return !usados.has(n); });
    if (!opcoes.length) {
      opcoes = NOMES.grandes.concat(NOMES.medios, NOMES.pequenos).filter(function (n) { return !usados.has(n); });
    }
    return s.item(opcoes);
  }

  function gerarExercicio(semente, nivelPedido) {
    const chave = NIVEIS[nivelPedido] ? nivelPedido : 'medio';
    const nivel = NIVEIS[chave];
    const s = sorteador('vlsm-v' + VERSAO + '|' + semente + '|' + chave);
    const prefixo = s.item(nivel.prefixos);
    const redeBase = sortearRedeBase(s, prefixo);
    const quantidade = s.inteiro(nivel.setores[0], nivel.setores[1]);
    const comLink = s.numero() < nivel.link;
    const tamanhos = sortearTamanhos(s, nivel, VLSM.tamanhoDoBloco(prefixo), quantidade, comLink);
    const usados = new Set();
    const setores = tamanhos.map(function (tamanho) {
      const hosts = sortearHosts(s, tamanho);
      const nome = tamanho === 4 ? s.item(LINKS) : sortearNome(s, hosts, usados);
      usados.add(nome);
      return { nome: nome, hosts: hosts };
    });
    return { nivel: chave, redeBase: redeBase, setores: s.embaralhar(setores) };
  }

  function desafioDoDia(data) {
    const exercicio = gerarExercicio('dia:' + data, 'medio');
    exercicio.tipo = 'desafio';
    exercicio.data = data;
    exercicio.numero = numeroDoDesafio(data);
    return exercicio;
  }

  function treino(semente, nivel) {
    const exercicio = gerarExercicio('treino:' + semente, nivel);
    exercicio.tipo = 'treino';
    exercicio.semente = semente;
    return exercicio;
  }

  function novaSemente(aleatorio) {
    const sortear = aleatorio || Math.random;
    const letras = '0123456789abcdefghijklmnopqrstuvwxyz';
    let semente = '';
    for (let i = 0; i < 6; i++) semente += letras[Math.floor(sortear() * letras.length)];
    return semente;
  }

  // ---------- correção ----------

  // A resposta "oficial": a ordem do maior para o menor, a mesma do planejador.
  function resolver(exercicio) {
    return VLSM.calcular({
      redeBase: exercicio.redeBase,
      setores: exercicio.setores.map(function (s) {
        return { nome: s.nome, local: '', vlan: '', hosts: s.hosts, dhcp: true };
      }),
      opcoes: { gateway: 'primeiro', somarGateway: false }
    });
  }

  // "192.168.1.64/27" ou "192.168.1.64 255.255.255.224".
  // Devolve null se estiver vazio, { erro } ou { ip, prefixo }.
  function lerResposta(texto) {
    const limpo = String(texto == null ? '' : texto).trim().replace(/\s+/g, ' ');
    if (limpo === '') return null;
    const comBarra = /^(\S+) ?\/ ?(\d{1,3})$/.exec(limpo);
    const comMascara = /^(\S+) (\S+)$/.exec(limpo);
    const partes = comBarra || comMascara;
    if (!partes) return { erro: 'Não entendi. Escreva a rede e o prefixo, como 192.168.1.64/27.' };
    const ip = VLSM.ipParaNumero(partes[1]);
    if (ip === null) return { erro: 'Esse endereço não existe: são quatro números de 0 a 255 separados por ponto.' };
    let prefixo;
    if (comBarra) {
      prefixo = Number(comBarra[2]);
      if (prefixo > 32) return { erro: 'O prefixo vai de /0 a /32.' };
    } else {
      const mascara = VLSM.ipParaNumero(comMascara[2]);
      prefixo = mascara === null ? null : VLSM.prefixoDaMascara(mascara);
      if (prefixo === null) return { erro: 'A máscara ' + comMascara[2] + ' não existe. Use o prefixo, como /27.' };
    }
    return { ip: ip, prefixo: prefixo };
  }

  function corrigir(exercicio, respostas) {
    const plano = resolver(exercicio);
    const porOrdem = [];
    for (const s of plano.subredes) porOrdem[s.ordem] = s;
    const base = plano.base;
    const lista = respostas || [];
    const milhar = VLSM.milhar;

    const itens = exercicio.setores.map(function (setor, i) {
      const e = porOrdem[i];
      const item = {
        nome: setor.nome,
        hosts: setor.hosts,
        resposta: String(lista[i] == null ? '' : lista[i]).trim(),
        certo: false,
        motivo: '',
        esperado: e.rede + '/' + e.prefixo,
        normalizada: null,
        n: null
      };
      const lido = lerResposta(item.resposta);
      if (lido === null) {
        item.motivo = 'Ficou sem resposta.';
        return item;
      }
      if (lido.erro) {
        item.motivo = lido.erro;
        return item;
      }
      const p = lido.prefixo;
      if (p > 30) {
        item.motivo = 'Na conta clássica, um /' + p + ' fica sem endereço útil depois de rede e broadcast. O menor bloco aqui é o /30.';
        return item;
      }
      if (p < base.prefixo) {
        item.motivo = 'Um /' + p + ' é maior que a rede base inteira, ' + exercicio.redeBase + '.';
        return item;
      }
      // Com o prefixo igual ou maior que o da base, o bloco que contém o IP
      // fica inteiro dentro da base ou inteiro fora dela: basta olhar o IP.
      if (lido.ip < base.n.rede || lido.ip > base.n.fim) {
        item.motivo = 'Fica fora da rede base, ' + exercicio.redeBase + '.';
        return item;
      }
      const tamanho = VLSM.tamanhoDoBloco(p);
      if (tamanho - 2 < setor.hosts) {
        item.motivo = 'Não cabe: um /' + p + ' tem ' + milhar(tamanho - 2) + ' endereços utilizáveis e o setor precisa de ' +
          milhar(setor.hosts) + '.';
        return item;
      }
      if (p < e.prefixo) {
        item.motivo = 'Cabe, mas desperdiça: um /' + e.prefixo + ', com ' + milhar(e.uteis) + ' utilizáveis, já bastava.';
        return item;
      }
      if (lido.ip % tamanho !== 0) {
        const inicio = lido.ip - (lido.ip % tamanho);
        item.motivo = VLSM.numeroParaIp(lido.ip) + ' não é o começo de um /' + p + '. Os blocos /' + p + ' começam a cada ' +
          milhar(tamanho) + ' endereços, e esse IP fica dentro de ' + VLSM.numeroParaIp(inicio) + '/' + p + '.';
        return item;
      }
      item.certo = true;
      item.normalizada = VLSM.numeroParaIp(lido.ip) + '/' + p;
      item.n = { rede: lido.ip, fim: lido.ip + tamanho - 1 };
      return item;
    });

    // Duas respostas no mesmo espaço: não dá para saber qual delas a pessoa
    // queria mudar, então as duas ficam erradas.
    const sobrepostas = itens.map(function () { return []; });
    for (let i = 0; i < itens.length; i++) {
      for (let j = i + 1; j < itens.length; j++) {
        const a = itens[i].n;
        const b = itens[j].n;
        if (a && b && a.rede <= b.fim && b.rede <= a.fim) {
          sobrepostas[i].push(j);
          sobrepostas[j].push(i);
        }
      }
    }
    itens.forEach(function (item, i) {
      if (sobrepostas[i].length) {
        const outro = itens[sobrepostas[i][0]];
        item.certo = false;
        item.motivo = 'Sobrepõe a resposta de ' + outro.nome + ' (' + outro.normalizada + ').';
      } else if (item.certo && item.normalizada !== item.esperado) {
        item.motivo = 'A ordem do maior para o menor daria ' + item.esperado + ', mas a sua também vale: não sobrepõe nada.';
      }
    });

    const acertos = itens.filter(function (i) { return i.certo; }).length;
    return { itens: itens, acertos: acertos, total: itens.length, perfeito: acertos === itens.length };
  }

  // ---------- datas ----------

  function doisDigitos(n) {
    return String(n).padStart(2, '0');
  }

  // "2026-12-22" -> dias desde 1970-01-01, sem fuso. null se a data não existir.
  function diaNumero(data) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(data == null ? '' : data));
    if (!m) return null;
    const ano = Number(m[1]);
    const mes = Number(m[2]);
    const dia = Number(m[3]);
    const tempo = Date.UTC(ano, mes - 1, dia);
    const d = new Date(tempo);
    if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    return Math.round(tempo / 86400000);
  }

  // Data local do aparelho, no formato "2026-12-22".
  function dataISO(data) {
    return data.getFullYear() + '-' + doisDigitos(data.getMonth() + 1) + '-' + doisDigitos(data.getDate());
  }

  function dataBR(data) {
    const partes = String(data).split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  function numeroDoDesafio(data) {
    const n = diaNumero(data);
    return n === null ? null : n - diaNumero(PRIMEIRO_DIA) + 1;
  }

  function formatarTempo(segundos) {
    const total = Math.max(0, Math.round(segundos));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? h + ':' + doisDigitos(m) + ':' + doisDigitos(s) : m + ':' + doisDigitos(s);
  }

  // ---------- histórico e compartilhamento ----------

  /*
   * dias = { '2026-12-22': { acertos, total, segundos, jogadoEm } }
   * Só conta o desafio feito no próprio dia: um desafio antigo aberto por
   * link não entra na sequência.
   */
  function estatisticas(dias, hoje) {
    const numeros = [];
    let perfeitos = 0;
    let melhorTempo = null;
    for (const data of Object.keys(dias || {})) {
      const r = dias[data];
      const n = diaNumero(data);
      if (!r || n === null || r.jogadoEm !== data) continue;
      numeros.push(n);
      if (r.acertos === r.total) {
        perfeitos++;
        if (typeof r.segundos === 'number' && (melhorTempo === null || r.segundos < melhorTempo)) melhorTempo = r.segundos;
      }
    }
    numeros.sort(function (a, b) { return a - b; });
    let melhorSequencia = 0;
    let corrida = 0;
    numeros.forEach(function (n, i) {
      corrida = i > 0 && n === numeros[i - 1] + 1 ? corrida + 1 : 1;
      melhorSequencia = Math.max(melhorSequencia, corrida);
    });
    const feitos = new Set(numeros);
    let dia = diaNumero(hoje);
    if (dia !== null && !feitos.has(dia)) dia -= 1; // hoje ainda não jogou: a sequência de ontem continua valendo
    let sequencia = 0;
    while (dia !== null && feitos.has(dia)) {
      sequencia++;
      dia--;
    }
    return {
      jogados: numeros.length,
      perfeitos: perfeitos,
      sequencia: sequencia,
      melhorSequencia: melhorSequencia,
      melhorTempo: melhorTempo
    };
  }

  function linkDoExercicio(exercicio) {
    if (exercicio.tipo === 'desafio') return ENDERECO + '#desafio=' + exercicio.data;
    return ENDERECO + '#treino=' + exercicio.semente + '&nivel=' + exercicio.nivel;
  }

  // Texto para colar no LinkedIn ou no WhatsApp. Os quadrados não são emoji:
  // são caracteres comuns, que aparecem iguais em qualquer lugar.
  function textoParaCompartilhar(exercicio, resultado, segundos) {
    const titulo = exercicio.tipo === 'desafio'
      ? 'Desafio VLSM #' + exercicio.numero + ' · ' + dataBR(exercicio.data)
      : 'Treino de VLSM · nível ' + NIVEIS[exercicio.nivel].nome;
    return [
      titulo,
      resultado.acertos + '/' + resultado.total + ' sub-redes certas em ' + formatarTempo(segundos),
      resultado.itens.map(function (i) { return i.certo ? '■' : '□'; }).join(''),
      'Tente também: ' + linkDoExercicio(exercicio)
    ].join('\n');
  }

  return {
    VERSAO: VERSAO,
    PRIMEIRO_DIA: PRIMEIRO_DIA,
    ENDERECO: ENDERECO,
    NIVEIS: NIVEIS,
    sorteador: sorteador,
    gerarExercicio: gerarExercicio,
    desafioDoDia: desafioDoDia,
    treino: treino,
    novaSemente: novaSemente,
    resolver: resolver,
    lerResposta: lerResposta,
    corrigir: corrigir,
    diaNumero: diaNumero,
    dataISO: dataISO,
    dataBR: dataBR,
    numeroDoDesafio: numeroDoDesafio,
    formatarTempo: formatarTempo,
    estatisticas: estatisticas,
    linkDoExercicio: linkDoExercicio,
    textoParaCompartilhar: textoParaCompartilhar
  };
});
