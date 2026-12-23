/*
 * Desafio de VLSM: gera exercícios a partir de uma semente, corrige as
 * respostas e calcula o histórico de quem joga.
 *
 * O desafio do dia sai da data no horário de Brasília (America/Sao_Paulo),
 * qualquer que seja o fuso do aparelho. Todo mundo recebe o mesmo exercício
 * no mesmo dia sem servidor nenhum, e por isso o gerador não pode mudar:
 * qualquer mudança troca o exercício de todos os dias. Se for preciso mudar,
 * aumente VERSAO.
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
  const FUSO = 'America/Sao_Paulo';
  const PENALIDADE = 10; // segundos somados a cada conferência com erro
  const LINHAS_NO_TEXTO = 8; // conferências mostradas no texto para compartilhar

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

  // Os tipos de erro da correção. Nenhum deles entrega a resposta.
  const ERROS = {
    vazio: 'Sem resposta',
    invalido: 'Endereço de rede inválido',
    pequeno: 'Bloco pequeno demais',
    grande: 'Bloco maior que o necessário',
    sobrepoe: 'Sobrepõe outro setor',
    fora: 'Fora da rede base'
  };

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

  function sortearExercicio(semente, chave) {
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

  // Todo exercício precisa ter solução. O sorteio já garante isso quase
  // sempre; se um dia falhar, tenta sementes derivadas da mesma, sempre na
  // mesma ordem. Exercício que já tinha solução continua igual.
  function gerarExercicio(semente, nivelPedido) {
    const chave = NIVEIS[nivelPedido] ? nivelPedido : 'medio';
    let exercicio = sortearExercicio(semente, chave);
    for (let tentativa = 1; tentativa <= 50 && !temSolucao(exercicio); tentativa++) {
      exercicio = sortearExercicio(semente + '#' + tentativa, chave);
    }
    return exercicio;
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

  function temSolucao(exercicio) {
    return resolver(exercicio).erros.length === 0;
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

  /*
   * Confere as respostas. Vale qualquer divisão em que cada setor tem o menor
   * bloco que comporta os hosts, alinhado, dentro da rede base e sem sobrepor
   * outro setor. Cada item errado traz o tipo do erro (uma chave de ERROS) e
   * um motivo que explica sem dar a resposta. "esperado" é a resposta pela
   * ordem do maior para o menor, para mostrar só no fim.
   */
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
        erro: null,
        motivo: '',
        esperado: e.rede + '/' + e.prefixo,
        normalizada: null,
        n: null
      };
      function errar(tipo, motivo) {
        item.erro = tipo;
        item.motivo = motivo;
        return item;
      }

      const lido = lerResposta(item.resposta);
      if (lido === null) return errar('vazio', 'Ficou sem resposta.');
      if (lido.erro) return errar('invalido', lido.erro);
      const p = lido.prefixo;
      if (p > 30) {
        return errar('pequeno', 'Na conta clássica, um /' + p + ' fica sem endereço útil depois de rede e broadcast. O menor bloco aqui é o /30.');
      }
      if (p < base.prefixo) {
        return errar('fora', 'Um /' + p + ' é maior que a rede base inteira, ' + exercicio.redeBase + '.');
      }
      // Com o prefixo igual ou maior que o da base, o bloco que contém o IP
      // fica inteiro dentro da base ou inteiro fora dela: basta olhar o IP.
      if (lido.ip < base.n.rede || lido.ip > base.n.fim) {
        return errar('fora', 'Fica fora da rede base, ' + exercicio.redeBase + '.');
      }
      const tamanho = VLSM.tamanhoDoBloco(p);
      if (tamanho - 2 < setor.hosts) {
        return errar('pequeno', 'Não cabe: um /' + p + ' tem ' + milhar(tamanho - 2) + ' endereços utilizáveis e o setor precisa de ' +
          milhar(setor.hosts) + '.');
      }
      if (p < e.prefixo) {
        return errar('grande', 'Um /' + p + ' tem ' + milhar(tamanho - 2) + ' endereços utilizáveis, e ' + milhar(setor.hosts) +
          (setor.hosts === 1 ? ' host cabe' : ' hosts cabem') + ' num bloco menor.');
      }
      if (lido.ip % tamanho !== 0) {
        return errar('invalido', VLSM.numeroParaIp(lido.ip) + ' não é o começo de um /' + p + '. Os blocos /' + p +
          ' começam a cada ' + milhar(tamanho) + ' endereços.');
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
      if (!sobrepostas[i].length) return;
      const outro = itens[sobrepostas[i][0]];
      item.certo = false;
      item.erro = 'sobrepoe';
      item.motivo = 'Invade o bloco de ' + outro.nome + ' (' + outro.normalizada + ').';
    });

    const acertos = itens.filter(function (i) { return i.certo; }).length;
    const perfeito = acertos === itens.length;
    return {
      itens: itens,
      acertos: acertos,
      total: itens.length,
      perfeito: perfeito,
      // Tudo certo, mas numa ordem diferente da do maior para o menor.
      outraOrdem: perfeito && itens.some(function (i) { return i.normalizada !== i.esperado; })
    };
  }

  /*
   * Onde cada resposta cai na rede base, para a barra que se preenche
   * enquanto a pessoa digita. Resposta mal escrita ou fora da base não
   * aparece. inicio e largura são frações da base, de 0 a 1.
   */
  function blocosDasRespostas(exercicio, respostas) {
    const base = VLSM.lerRedeBase(exercicio.redeBase);
    const fim = base.rede + base.tamanho - 1;
    const blocos = [];
    (respostas || []).forEach(function (texto, i) {
      const lido = lerResposta(texto);
      if (!lido || lido.erro) return;
      const de = Math.max(lido.ip, base.rede);
      const ate = Math.min(lido.ip + VLSM.tamanhoDoBloco(lido.prefixo) - 1, fim);
      if (de > ate) return;
      blocos.push({
        indice: i,
        prefixo: lido.prefixo,
        de: de,
        ate: ate,
        inicio: (de - base.rede) / base.tamanho,
        largura: (ate - de + 1) / base.tamanho,
        sobreposto: false
      });
    });
    for (let i = 0; i < blocos.length; i++) {
      for (let j = i + 1; j < blocos.length; j++) {
        if (blocos[i].de <= blocos[j].ate && blocos[j].de <= blocos[i].ate) {
          blocos[i].sobreposto = true;
          blocos[j].sobreposto = true;
        }
      }
    }
    // Endereços cobertos, contando uma vez só o que está sobreposto.
    let ocupados = 0;
    let cobertoAte = -1;
    for (const b of blocos.slice().sort(function (x, y) { return x.de - y.de; })) {
      const desde = Math.max(b.de, cobertoAte + 1);
      if (b.ate >= desde) {
        ocupados += b.ate - desde + 1;
        cobertoAte = b.ate;
      }
    }
    return {
      blocos: blocos,
      ocupados: ocupados,
      total: base.tamanho,
      primeiro: VLSM.numeroParaIp(base.rede),
      ultimo: VLSM.numeroParaIp(fim)
    };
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

  function emMilissegundos(instante) {
    if (instante instanceof Date) return instante.getTime();
    return typeof instante === 'number' ? instante : Date.now();
  }

  let relogioDeSaoPaulo = null;

  // Data e hora em São Paulo, até o segundo. Navegador sem fuso no Intl
  // (muito antigo) usa UTC-3, que é o horário de Brasília desde 2019.
  function horaEmSaoPaulo(instante) {
    const ms = emMilissegundos(instante);
    try {
      if (!relogioDeSaoPaulo) {
        relogioDeSaoPaulo = new Intl.DateTimeFormat('en-US', {
          timeZone: FUSO, hourCycle: 'h23',
          year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
        });
      }
      const p = {};
      for (const parte of relogioDeSaoPaulo.formatToParts(new Date(ms))) p[parte.type] = Number(parte.value);
      return { ano: p.year, mes: p.month, dia: p.day, hora: p.hour % 24, minuto: p.minute, segundo: p.second };
    } catch (erro) {
      const d = new Date(ms - 3 * 3600000);
      return {
        ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate(),
        hora: d.getUTCHours(), minuto: d.getUTCMinutes(), segundo: d.getUTCSeconds()
      };
    }
  }

  // A data do desafio que vale agora para todo mundo: a de São Paulo.
  function hoje(instante) {
    const h = horaEmSaoPaulo(instante);
    return h.ano + '-' + doisDigitos(h.mes) + '-' + doisDigitos(h.dia);
  }

  // Instante (em milissegundos) da próxima meia-noite de São Paulo, quando sai o desafio novo.
  function proximaVirada(instante) {
    const ms = emMilissegundos(instante);
    const relogio = function (t) {
      const h = horaEmSaoPaulo(t);
      return Date.UTC(h.ano, h.mes - 1, h.dia, h.hora, h.minuto, h.segundo);
    };
    const agora = horaEmSaoPaulo(ms);
    const meiaNoite = Date.UTC(agora.ano, agora.mes - 1, agora.dia + 1);
    const redondo = ms - (((ms % 1000) + 1000) % 1000);
    let t = meiaNoite - (relogio(redondo) - redondo);
    // Se a diferença para UTC mudar até lá (horário de verão), corrige uma vez.
    t = meiaNoite - (relogio(t) - t);
    return t;
  }

  function dataBR(data) {
    const partes = String(data).split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  function numeroDoDesafio(data) {
    const n = diaNumero(data);
    return n === null ? null : n - diaNumero(PRIMEIRO_DIA) + 1;
  }

  // O contrário de diaNumero: dias desde 1970-01-01 -> "2026-12-22".
  function dataDoDiaNumero(n) {
    return new Date(n * 86400000).toISOString().slice(0, 10);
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
   * Registro de um dia jogado:
   *   { v: 2, concluido, desistiu, segundos, erros, conferencias, respostas,
   *     acertos, total, jogadoEm }
   * segundos já inclui a penalidade; conferencias guarda, para cada vez que
   * a pessoa clicou em Conferir, quais setores estavam certos.
   * Os registros antigos, de antes do relógio com penalidade, tinham uma
   * conferência só: { acertos, total, segundos, jogadoEm, respostas }.
   */
  function normalizarRegistro(registro, exercicio) {
    if (!registro || typeof registro !== 'object') return null;
    if (registro.v === 2) return registro;
    const respostas = Array.isArray(registro.respostas) ? registro.respostas : [];
    const resultado = corrigir(exercicio, respostas);
    return {
      v: 2,
      concluido: resultado.perfeito,
      desistiu: false,
      segundos: registro.segundos,
      erros: 0,
      conferencias: [resultado.itens.map(function (i) { return i.certo; })],
      respostas: respostas,
      acertos: resultado.acertos,
      total: resultado.total,
      jogadoEm: registro.jogadoEm
    };
  }

  function concluiu(registro) {
    return registro.v === 2 ? registro.concluido === true : registro.acertos === registro.total;
  }

  /*
   * dias = { '2026-12-22': registro }
   * Só conta o desafio feito no próprio dia: um desafio antigo aberto por
   * link não entra. A sequência conta os dias concluídos seguidos; um dia
   * jogado sem concluir zera a sequência.
   */
  function estatisticas(dias, hoje) {
    const jogados = new Set();
    const concluidos = [];
    let melhorTempo = null;
    for (const data of Object.keys(dias || {})) {
      const r = dias[data];
      const n = diaNumero(data);
      if (!r || n === null || r.jogadoEm !== data) continue;
      jogados.add(n);
      if (concluiu(r)) {
        concluidos.push(n);
        if (typeof r.segundos === 'number' && (melhorTempo === null || r.segundos < melhorTempo)) melhorTempo = r.segundos;
      }
    }
    concluidos.sort(function (a, b) { return a - b; });
    let melhorSequencia = 0;
    let corrida = 0;
    concluidos.forEach(function (n, i) {
      corrida = i > 0 && n === concluidos[i - 1] + 1 ? corrida + 1 : 1;
      melhorSequencia = Math.max(melhorSequencia, corrida);
    });
    const feitos = new Set(concluidos);
    let dia = diaNumero(hoje);
    // Hoje ainda não jogou: a sequência que vem de ontem continua valendo.
    if (dia !== null && !jogados.has(dia)) dia -= 1;
    let sequencia = 0;
    while (dia !== null && feitos.has(dia)) {
      sequencia++;
      dia--;
    }
    return {
      jogados: jogados.size,
      concluidos: concluidos.length,
      sequencia: sequencia,
      melhorSequencia: melhorSequencia,
      melhorTempo: melhorTempo
    };
  }

  /*
   * Os desafios dos dias anteriores, de ontem até o #1, com a situação de
   * cada um neste navegador. Só lê os registros, não grava nada.
   * dias = { '2026-12-22': registro }; comecados = datas com partida em
   * andamento. situacao: 'concluido', 'desistiu', 'incompleto' (registro
   * antigo, de uma conferência só, que não fechou), 'andamento' ou 'novo'.
   * noDia diz se foi jogado no próprio dia, o único que entra no histórico.
   */
  function desafiosAnteriores(hoje, dias, comecados) {
    const ultimo = diaNumero(hoje);
    const primeiro = diaNumero(PRIMEIRO_DIA);
    const lista = [];
    if (ultimo === null) return lista;
    const emAndamento = new Set(comecados || []);
    for (let n = ultimo - 1; n >= primeiro; n--) {
      const data = dataDoDiaNumero(n);
      const r = dias && dias[data];
      const item = { data: data, numero: n - primeiro + 1, situacao: 'novo', segundos: null, erros: null, noDia: false };
      if (r && typeof r === 'object') {
        item.situacao = concluiu(r) ? 'concluido' : r.desistiu ? 'desistiu' : 'incompleto';
        item.segundos = typeof r.segundos === 'number' ? r.segundos : null;
        item.erros = r.v === 2 && Number.isInteger(r.erros) ? r.erros : 0;
        item.noDia = r.jogadoEm === data;
      } else if (emAndamento.has(data)) {
        item.situacao = 'andamento';
      }
      lista.push(item);
    }
    return lista;
  }

  function linkDoExercicio(exercicio) {
    if (exercicio.tipo === 'desafio') return ENDERECO + '#desafio=' + exercicio.data;
    return ENDERECO + '#treino=' + exercicio.semente + '&nivel=' + exercicio.nivel;
  }

  function textoDosErros(erros) {
    if (!erros) return 'sem erros';
    return erros === 1 ? '1 erro' : erros + ' erros';
  }

  // "com 1 erro", "com 3 erros" ou "sem erros".
  function comErros(erros) {
    return erros ? 'com ' + textoDosErros(erros) : textoDosErros(erros);
  }

  // O tamanho da rede base, sem o endereço: "/24".
  function prefixoDaBase(exercicio) {
    return '/' + String(exercicio.redeBase).split('/')[1];
  }

  /*
   * Texto para colar no LinkedIn ou no WhatsApp. Mostra o tempo e como foi
   * cada conferência, sem a rede base e sem nenhuma resposta: quem vê o post
   * não consegue fazer a conta antes de clicar em Jogar. Os quadrados não são
   * emoji: são caracteres comuns, que aparecem iguais em qualquer lugar.
   * partida = { segundos, erros, conferencias }
   */
  function textoParaCompartilhar(exercicio, partida) {
    const titulo = exercicio.tipo === 'desafio'
      ? 'Desafio de VLSM #' + exercicio.numero + ' · ' + dataBR(exercicio.data)
      : 'Treino de VLSM · nível ' + NIVEIS[exercicio.nivel].nome;
    const conferencias = partida.conferencias || [];
    const linhas = [
      titulo,
      'Dividi uma rede ' + prefixoDaBase(exercicio) + ' entre ' + exercicio.setores.length + ' setores em ' +
        formatarTempo(partida.segundos) + ', ' + comErros(partida.erros) + '.'
    ];
    if (conferencias.length > LINHAS_NO_TEXTO) {
      linhas.push('(' + conferencias.length + ' conferências; as ' + LINHAS_NO_TEXTO + ' últimas:)');
    }
    for (const conferencia of conferencias.slice(-LINHAS_NO_TEXTO)) {
      linhas.push(conferencia.map(function (certo) { return certo ? '■' : '□'; }).join(''));
    }
    linhas.push((exercicio.tipo === 'desafio' ? 'Consegue mais rápido? ' : 'Tente o mesmo exercício: ') + linkDoExercicio(exercicio));
    return linhas.join('\n');
  }

  return {
    VERSAO: VERSAO,
    PRIMEIRO_DIA: PRIMEIRO_DIA,
    ENDERECO: ENDERECO,
    FUSO: FUSO,
    PENALIDADE: PENALIDADE,
    NIVEIS: NIVEIS,
    ERROS: ERROS,
    sorteador: sorteador,
    gerarExercicio: gerarExercicio,
    desafioDoDia: desafioDoDia,
    treino: treino,
    novaSemente: novaSemente,
    resolver: resolver,
    temSolucao: temSolucao,
    lerResposta: lerResposta,
    corrigir: corrigir,
    blocosDasRespostas: blocosDasRespostas,
    diaNumero: diaNumero,
    dataISO: dataISO,
    hoje: hoje,
    proximaVirada: proximaVirada,
    dataBR: dataBR,
    numeroDoDesafio: numeroDoDesafio,
    formatarTempo: formatarTempo,
    normalizarRegistro: normalizarRegistro,
    estatisticas: estatisticas,
    desafiosAnteriores: desafiosAnteriores,
    linkDoExercicio: linkDoExercicio,
    textoDosErros: textoDosErros,
    comErros: comErros,
    prefixoDaBase: prefixoDaBase,
    textoParaCompartilhar: textoParaCompartilhar
  };
});
