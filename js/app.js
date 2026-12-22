/*
 * Página do planejador: lê o formulário, chama o cálculo (vlsm.js) e o
 * gerador de comandos (comandos.js) e desenha o resultado, com a conta
 * passo a passo (explicacao.js). Também troca entre o desafio do dia
 * (tela-desafio.js), que é a página inicial, e o planejador.
 *
 * Depois da primeira edição, o plano também vai para o endereço da página
 * (depois do #), então dá para compartilhar um plano mandando o link.
 * O planejador sem plano fica em #planejador; o desafio usa #desafio e
 * #treino no mesmo lugar.
 */
(function () {
  'use strict';

  const VLSM = globalThis.VLSM;
  const Comandos = globalThis.Comandos;
  const EXEMPLO = globalThis.EXEMPLO;
  const Explicacao = globalThis.Explicacao;
  const TelaDesafio = globalThis.TelaDesafio;
  const TelaTutorial = globalThis.TelaTutorial;
  const Ajuda = globalThis.Ajuda;
  const Balao = globalThis.Balao;

  const $ = (seletor) => document.querySelector(seletor);
  const TITULO_DESAFIO = 'Desafio de VLSM do dia';
  const TITULO_PLANEJADOR = 'Planejador de VLSM: calculadora de sub-redes com comandos Cisco';

  const el = {
    vistaPlanejador: $('#vista-planejador'),
    vistaDesafio: $('#vista-desafio'),
    abaPlanejador: $('#aba-planejador'),
    abaDesafio: $('#aba-desafio'),
    faixa: $('#faixa-desafio'),
    painelPlano: $('#painel-plano'),
    comparacao: $('#comparacao'),
    abrirPassos: $('#abrir-passos'),
    verPassos: $('#ver-passos'),
    passos: $('#passo-a-passo'),
    passosContador: $('#passos-contador'),
    passosConteudo: $('#passos-conteudo'),
    passoAnterior: $('#passo-anterior'),
    passoProximo: $('#passo-proximo'),
    passoTocar: $('#passo-tocar'),
    rede: $('#rede-base'),
    lista: $('#lista-setores'),
    listaLocais: $('#locais'),
    adicionar: $('#adicionar-setor'),
    exemplo: $('#carregar-exemplo'),
    limpar: $('#limpar'),
    notaExemplo: $('#nota-exemplo'),
    somarGateway: $('#somar-gateway'),
    mensagens: $('#mensagens'),
    conteudo: $('#conteudo-resultado'),
    resumo: $('#resumo'),
    barraArea: $('#barra-area'),
    barra: $('#barra'),
    dica: $('#dica-barra'),
    legenda: $('#legenda'),
    livres: $('#livres'),
    corpoTabela: $('#tabela tbody'),
    copiarTabela: $('#copiar-tabela'),
    copiarLink: $('#copiar-link'),
    interfaceRoteador: $('#interface-roteador'),
    portaSwitch: $('#porta-switch'),
    dns: $('#dns'),
    reservados: $('#reservados'),
    opcaoCentral: $('#opcao-central'),
    campoDhcpLocal: $('#campo-dhcp-local'),
    dhcpLocal: $('#dhcp-local'),
    campoDhcpIp: $('#campo-dhcp-ip'),
    rotuloDhcpIp: $('#rotulo-dhcp-ip'),
    dhcpIp: $('#dhcp-ip'),
    dicaDhcp: $('#dica-dhcp'),
    mensagensComandos: $('#mensagens-comandos'),
    dicaColar: $('#dica-colar'),
    explicarComandos: $('#explicar-comandos'),
    blocos: $('#blocos-comandos')
  };

  const CHAVE_EXPLICAR = 'planejador-vlsm:explicar-comandos';

  const VAZIO = {
    redeBase: '',
    setores: [{ nome: '', local: '', vlan: '', hosts: '', dhcp: true }],
    opcoes: { gateway: 'primeiro', somarGateway: false },
    comandos: {
      interfaceRoteador: 'GigabitEthernet0/0',
      portaSwitch: 'GigabitEthernet0/1',
      dns: '8.8.8.8',
      reservados: '0',
      dhcp: { modo: 'local', ip: '', local: '' }
    }
  };

  const DICAS_DHCP = {
    local: 'Cada roteador recebe os pools dos próprios setores.',
    central: 'Os outros roteadores repassam os pedidos para este IP com ip helper-address. Use um IP que eles alcancem, como o do link entre os roteadores.',
    servidor: 'As subinterfaces com DHCP recebem ip helper-address, menos a da rede onde o servidor está.'
  };

  const SVG = 'viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"';
  const ICONES = {
    erro: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6v4.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.1" r="0.95" fill="currentColor"/></svg>',
    aviso: '<svg ' + SVG + '><path d="M8 1.9 14.9 14H1.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.3v3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.8" r="0.9" fill="currentColor"/></svg>',
    nota: '<svg ' + SVG + '><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.3v4.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="4.9" r="0.95" fill="currentColor"/></svg>',
    remover: '<svg ' + SVG + '><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  };

  let editado = false;
  let localCentral = '';
  let locaisAtuais = '';
  let ultimoPlano = null;
  let ultimasCores = null;
  let infoDosBlocos = new Map();
  let espera = null;
  let passos = [];
  let passo = null; // índice do passo aberto; null com o passo a passo fechado
  let tocando = null;

  // ---------- utilidades ----------

  function criar(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto != null) no.textContent = texto;
    return no;
  }

  function percentual(parte, total) {
    const p = (parte / total) * 100;
    if (p > 0 && p < 0.1) return 'menos de 0,1%';
    if (p < 100 && p >= 99.95) return '99,9%';
    return p.toFixed(1).replace('.', ',').replace(/,0$/, '') + '%';
  }

  function radioMarcado(nome) {
    const marcado = document.querySelector('input[name="' + nome + '"]:checked');
    return marcado ? marcado.value : '';
  }

  function marcarRadio(nome, valor) {
    for (const radio of document.querySelectorAll('input[name="' + nome + '"]')) {
      radio.checked = radio.value === valor;
    }
  }

  // Copia o texto. Com um botão, ele mostra "Copiado" por um instante. Devolve se deu certo.
  async function copiar(texto, botao) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(texto);
      ok = true;
    } catch (erro) {
      const area = criar('textarea');
      area.value = texto;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      area.remove();
    }
    if (botao) {
      if (!botao.dataset.rotulo) botao.dataset.rotulo = botao.textContent;
      botao.textContent = ok ? 'Copiado' : 'Não consegui copiar';
      clearTimeout(botao._volta);
      botao._volta = setTimeout(function () {
        botao.textContent = botao.dataset.rotulo;
      }, 1600);
    }
    return ok;
  }

  // ---------- linhas de setores ----------

  function celulaTexto(campo, rotulo, valor, opcoes) {
    const label = criar('label', 'celula celula-' + campo);
    const input = criar('input', opcoes.mono ? 'mono' : '');
    input.type = 'text';
    input.dataset.campo = campo;
    input.value = valor == null ? '' : String(valor);
    input.autocomplete = 'off';
    input.spellcheck = false;
    if (opcoes.placeholder) input.placeholder = opcoes.placeholder;
    if (opcoes.inputmode) input.inputMode = opcoes.inputmode;
    if (opcoes.lista) input.setAttribute('list', opcoes.lista);
    label.append(criar('span', 'rotulo-celula', rotulo), input);
    return label;
  }

  function criarLinha(setor) {
    const linha = criar('div', 'linha-setor');

    const dhcp = criar('label', 'celula celula-dhcp');
    const caixa = criar('input');
    caixa.type = 'checkbox';
    caixa.dataset.campo = 'dhcp';
    caixa.checked = setor.dhcp !== false;
    dhcp.append(caixa, criar('span', 'rotulo-celula', 'DHCP'));

    const remover = criar('button', 'remover');
    remover.type = 'button';
    remover.title = 'Remover setor';
    remover.setAttribute('aria-label', 'Remover setor');
    remover.innerHTML = ICONES.remover;

    // O bloco do setor ("/26"), que muda enquanto a pessoa digita os hosts.
    // Clicar nele abre o balão com a conta daquela linha.
    const bloco = criar('div', 'celula celula-bloco');
    const chip = criar('button', 'ajuda chip-bloco');
    chip.type = 'button';
    chip.dataset.ajuda = 'bloco-setor';
    chip.setAttribute('aria-expanded', 'false');
    chip.hidden = true;
    bloco.append(criar('span', 'rotulo-celula', 'Bloco'), chip);

    linha.append(
      celulaTexto('nome', 'Setor', setor.nome, { placeholder: 'Nome do setor' }),
      celulaTexto('local', 'Local', setor.local, { placeholder: 'Opcional', lista: 'locais' }),
      celulaTexto('vlan', 'VLAN', setor.vlan, { placeholder: 'Opcional', inputmode: 'numeric', mono: true }),
      celulaTexto('hosts', 'Hosts', setor.hosts, { placeholder: 'Qtd.', inputmode: 'numeric', mono: true }),
      bloco,
      dhcp,
      remover
    );
    atualizarBloco(linha);
    return linha;
  }

  function setorDaLinha(linha) {
    const valor = (campo) => linha.querySelector('[data-campo="' + campo + '"]').value;
    return { nome: valor('nome'), vlan: valor('vlan'), hosts: valor('hosts') };
  }

  function atualizarBloco(linha) {
    const chip = linha.querySelector('.chip-bloco');
    const setor = setorDaLinha(linha);
    const info = Ajuda.blocoDoSetor(setor, el.somarGateway.checked);
    chip.hidden = !info;
    if (!info) {
      chip.textContent = '';
      chip.removeAttribute('aria-label');
      chip.removeAttribute('title');
      return;
    }
    const nome = setor.nome.trim();
    chip.textContent = '/' + info.prefixo;
    chip.setAttribute('aria-label', (nome ? 'Bloco de ' + nome : 'Bloco deste setor') + ': /' + info.prefixo + ', ' +
      VLSM.milhar(info.tamanho) + ' endereços. Ver a conta');
    chip.title = VLSM.milhar(info.tamanho) + ' endereços. Clique para ver a conta.';
  }

  function atualizarBlocosDasLinhas() {
    for (const linha of el.lista.querySelectorAll('.linha-setor')) atualizarBloco(linha);
  }

  function lerSetores() {
    const setores = [];
    for (const linha of el.lista.querySelectorAll('.linha-setor')) {
      const valor = (campo) => linha.querySelector('[data-campo="' + campo + '"]').value;
      const setor = {
        nome: valor('nome'),
        local: valor('local'),
        vlan: valor('vlan'),
        hosts: valor('hosts'),
        dhcp: linha.querySelector('[data-campo="dhcp"]').checked
      };
      // Linha em branco não conta: costuma ser a que acabou de ser adicionada.
      if ([setor.nome, setor.local, setor.vlan, setor.hosts].every((v) => v.trim() === '')) continue;
      setores.push(setor);
    }
    return setores;
  }

  // Borda vermelha só nos campos preenchidos com valor impossível.
  function marcarCampos() {
    const rede = el.rede.value.trim();
    el.rede.setAttribute('aria-invalid', String(rede !== '' && Boolean(VLSM.lerRedeBase(rede).erro)));
    for (const linha of el.lista.querySelectorAll('.linha-setor')) {
      const hosts = linha.querySelector('[data-campo="hosts"]');
      const h = hosts.value.trim();
      const nHosts = VLSM.lerInteiro(h);
      hosts.setAttribute('aria-invalid', String(h !== '' && (nHosts === null || nHosts < 1)));

      const vlan = linha.querySelector('[data-campo="vlan"]');
      const v = vlan.value.trim();
      const nVlan = VLSM.lerInteiro(v);
      const vlanOk = nVlan !== null && nVlan >= 2 && nVlan <= 4094 && !(nVlan >= 1002 && nVlan <= 1005);
      vlan.setAttribute('aria-invalid', String(v !== '' && !vlanOk));
    }
  }

  // ---------- estado ----------

  function lerEstado() {
    return {
      redeBase: el.rede.value,
      setores: lerSetores(),
      opcoes: {
        gateway: radioMarcado('gateway') === 'ultimo' ? 'ultimo' : 'primeiro',
        somarGateway: el.somarGateway.checked
      },
      comandos: {
        interfaceRoteador: el.interfaceRoteador.value,
        portaSwitch: el.portaSwitch.value,
        dns: el.dns.value,
        reservados: el.reservados.value,
        dhcp: { modo: radioMarcado('modo-dhcp') || 'local', ip: el.dhcpIp.value, local: el.dhcpLocal.value || localCentral }
      }
    };
  }

  function aplicarEstado(estado) {
    el.rede.value = estado.redeBase || '';
    el.lista.textContent = '';
    const setores = estado.setores && estado.setores.length ? estado.setores : VAZIO.setores;
    for (const setor of setores) el.lista.append(criarLinha(setor));

    const opcoes = estado.opcoes || {};
    marcarRadio('gateway', opcoes.gateway === 'ultimo' ? 'ultimo' : 'primeiro');
    el.somarGateway.checked = Boolean(opcoes.somarGateway);

    const c = Object.assign({}, VAZIO.comandos, estado.comandos);
    const d = Object.assign({}, VAZIO.comandos.dhcp, c.dhcp);
    el.interfaceRoteador.value = c.interfaceRoteador;
    el.portaSwitch.value = c.portaSwitch;
    el.dns.value = c.dns;
    el.reservados.value = String(c.reservados);
    marcarRadio('modo-dhcp', ['local', 'central', 'servidor'].includes(d.modo) ? d.modo : 'local');
    el.dhcpIp.value = d.ip || '';
    localCentral = d.local || '';
    locaisAtuais = null;
    ajustarCamposDhcp();
  }

  const campoDoLink = (v) => String(v == null ? '' : v).trim().replace(/\|/g, '/');

  function parametrosDoEstado(estado) {
    const p = new URLSearchParams();
    p.set('rede', estado.redeBase.trim());
    for (const s of estado.setores) {
      p.append('s', [s.nome, s.local, s.vlan, s.hosts].map(campoDoLink).concat(s.dhcp ? '1' : '0').join('|'));
    }
    if (estado.opcoes.gateway === 'ultimo') p.set('gw', 'ultimo');
    if (estado.opcoes.somarGateway) p.set('soma', '1');
    const c = estado.comandos;
    p.set('if', c.interfaceRoteador.trim());
    p.set('sw', c.portaSwitch.trim());
    p.set('dns', c.dns.trim());
    p.set('res', String(c.reservados).trim());
    p.set('dhcp', c.dhcp.modo);
    if (c.dhcp.modo !== 'local') p.set('dip', c.dhcp.ip.trim());
    if (c.dhcp.modo === 'central') p.set('dloc', c.dhcp.local);
    return p.toString();
  }

  function enderecoSemHash() {
    return location.href.split('#')[0];
  }

  function salvarNoEndereco(estado) {
    const novo = '#' + parametrosDoEstado(estado);
    if (location.hash === novo) return;
    try {
      history.replaceState(null, '', novo);
    } catch (erro) {
      // Alguns navegadores não deixam mexer no endereço de um arquivo aberto do disco.
    }
  }

  // Sem plano no endereço, o planejador continua aberto: sem o #planejador,
  // recarregar a página levaria para o desafio, que é a página inicial.
  function limparEndereco() {
    if (location.hash === '#planejador') return;
    try {
      history.replaceState(null, '', enderecoSemHash() + '#planejador');
    } catch (erro) {
      // idem
    }
  }

  function lerDoEndereco() {
    const bruto = location.hash.replace(/^#/, '');
    if (!bruto) return null;
    const p = new URLSearchParams(bruto);
    if (!p.has('rede') && !p.has('s')) return null;
    const padrao = VAZIO.comandos;
    return {
      redeBase: p.get('rede') || '',
      setores: p.getAll('s').map(function (texto) {
        const [nome = '', local = '', vlan = '', hosts = '', dhcp = '1'] = texto.split('|');
        return { nome: nome, local: local, vlan: vlan, hosts: hosts, dhcp: dhcp !== '0' };
      }),
      opcoes: { gateway: p.get('gw') === 'ultimo' ? 'ultimo' : 'primeiro', somarGateway: p.get('soma') === '1' },
      comandos: {
        interfaceRoteador: p.get('if') ?? padrao.interfaceRoteador,
        portaSwitch: p.get('sw') ?? padrao.portaSwitch,
        dns: p.get('dns') ?? padrao.dns,
        reservados: p.get('res') ?? padrao.reservados,
        dhcp: { modo: p.get('dhcp') || 'local', ip: p.get('dip') || '', local: p.get('dloc') || '' }
      }
    };
  }

  // ---------- locais e DHCP ----------

  function locaisDe(setores) {
    const vistos = new Map();
    for (const s of setores) {
      const nome = String(s.local || '').trim();
      if (nome && !vistos.has(nome.toLowerCase())) vistos.set(nome.toLowerCase(), nome);
    }
    return Array.from(vistos.values());
  }

  function atualizarLocais(setores) {
    const locais = locaisDe(setores);
    const chave = locais.join('\n');
    if (chave !== locaisAtuais) {
      locaisAtuais = chave;
      el.listaLocais.textContent = '';
      el.dhcpLocal.textContent = '';
      for (const nome of locais) {
        const sugestao = criar('option');
        sugestao.value = nome;
        el.listaLocais.append(sugestao);
        const opcao = criar('option', '', nome);
        opcao.value = nome;
        el.dhcpLocal.append(opcao);
      }
      const escolhido = locais.find((n) => n.toLowerCase() === localCentral.toLowerCase());
      if (escolhido) el.dhcpLocal.value = escolhido;
    }
    const radioCentral = el.opcaoCentral.querySelector('input');
    radioCentral.disabled = locais.length === 0;
    el.opcaoCentral.classList.toggle('indisponivel', locais.length === 0);
    el.opcaoCentral.title = locais.length === 0 ? 'Preencha o local dos setores para usar esta opção.' : '';
  }

  function ajustarCamposDhcp() {
    const modo = radioMarcado('modo-dhcp') || 'local';
    el.campoDhcpLocal.hidden = modo !== 'central';
    el.campoDhcpIp.hidden = modo === 'local';
    el.rotuloDhcpIp.textContent = modo === 'central' ? 'IP do roteador central' : 'IP do servidor DHCP';
    el.dicaDhcp.textContent = DICAS_DHCP[modo] || '';
  }

  // ---------- mensagens ----------

  function caixa(tipo, rotulo, texto) {
    const div = criar('div', 'caixa caixa-' + tipo);
    const icone = criar('span', 'icone');
    icone.innerHTML = ICONES[tipo];
    const p = criar('p');
    if (rotulo) p.append(criar('strong', '', rotulo + ': '));
    p.append(document.createTextNode(texto));
    div.append(icone, p);
    return div;
  }

  function mostrarMensagens(alvo, erros, avisos, notas) {
    alvo.textContent = '';
    for (const texto of erros) alvo.append(caixa('erro', 'Erro', texto));
    for (const texto of avisos) alvo.append(caixa('aviso', 'Aviso', texto));
    for (const texto of notas || []) alvo.append(caixa('nota', '', texto));
  }

  // ---------- plano ----------

  // Cor por local, na ordem em que os locais aparecem. A paleta tem 3 cores
  // que se distinguem bem em qualquer combinação; do quarto local em diante,
  // todos ficam em cinza como "Outros locais".
  function coresPorLocal(plano) {
    const ordem = [];
    const emOrdem = plano.subredes.slice().sort((a, b) => a.ordem - b.ordem);
    for (const s of emOrdem) {
      const chave = s.local.toLowerCase();
      if (!ordem.some((o) => o.chave === chave)) ordem.push({ chave: chave, nome: s.local });
    }
    const mapa = new Map();
    const legenda = [];
    ordem.forEach(function (o, i) {
      let item;
      if (i < 3) {
        item = { cor: 'var(--serie-' + (i + 1) + ')', texto: '#ffffff', rotulo: o.nome || 'Sem local' };
        legenda.push(item);
      } else {
        item = { cor: 'var(--outros)', texto: 'var(--rotulo-outros)', rotulo: 'Outros locais' };
        if (i === 3) legenda.push(item);
      }
      mapa.set(o.chave, item);
    });
    return { mapa: mapa, legenda: ordem.length > 1 ? legenda : [], primeira: legenda[0] };
  }

  function desenharResumo(plano) {
    el.resumo.textContent = '';
    const n = plano.subredes.length;
    el.resumo.append(
      criar('strong', '', plano.base.rede + '/' + plano.base.prefixo),
      ' dividido em ' + n + (n === 1 ? ' sub-rede: ' : ' sub-redes: '),
      criar('strong', '', VLSM.milhar(plano.usados)),
      ' de ' + VLSM.milhar(plano.total) + ' endereços em uso (' + percentual(plano.usados, plano.total) + ') e ',
      criar('strong', '', VLSM.milhar(plano.livre)),
      plano.livre === 1 ? ' livre.' : ' livres.'
    );
    if (plano.subredes.some((s) => s.necessarios > s.hosts)) {
      const temLink = plano.subredes.some((s) => s.link);
      el.resumo.append(' Cada setor conta um endereço a mais para o gateway' + (temLink ? ', menos os links ponto a ponto.' : '.'));
    }
    el.resumo.append(' ', Balao.botao('resumo', 'endereços em uso e livres'));
  }

  function descrever(s) {
    const partes = [s.nome];
    if (s.vlan !== null) partes.push('VLAN ' + s.vlan);
    if (s.local) partes.push(s.local);
    return partes.join(' · ');
  }

  function desenharBarra(plano, cores) {
    el.barra.textContent = '';
    infoDosBlocos = new Map();
    el.barra.setAttribute('aria-label', 'Ocupação de ' + plano.base.rede + '/' + plano.base.prefixo);

    plano.subredes.forEach(function (s, i) {
      const cor = cores.mapa.get(s.local.toLowerCase());
      const bloco = criar('div', 'bloco');
      const indice = String(i);
      bloco.dataset.indice = indice;
      bloco.tabIndex = 0;
      bloco.setAttribute('role', 'listitem');
      bloco.style.flexGrow = String(s.tamanho);
      bloco.style.setProperty('--cor', cor.cor);

      const uso = criar('div', 'uso');
      uso.style.width = ((s.necessarios + 2) / s.tamanho) * 100 + '%';
      const rotulo = criar('span', 'rotulo-bloco', '/' + s.prefixo);
      rotulo.style.color = cor.texto;
      uso.append(rotulo);
      bloco.append(uso);

      const info = {
        valor: s.rede + '/' + s.prefixo,
        nome: descrever(s),
        cor: cor.cor,
        extra: VLSM.milhar(s.tamanho) + ' endereços · ' + VLSM.milhar(s.hosts) + ' hosts · sobra ' + VLSM.milhar(s.sobra)
      };
      infoDosBlocos.set(indice, info);
      bloco.setAttribute('aria-label', info.nome + ': ' + info.valor + ', ' + info.extra);
      el.barra.append(bloco);
    });

    if (plano.livre > 0) {
      const livre = criar('div', 'bloco bloco-livre');
      livre.dataset.indice = 'livre';
      livre.tabIndex = 0;
      livre.setAttribute('role', 'listitem');
      livre.style.flexGrow = String(plano.livre);
      livre.append(criar('span', 'rotulo-bloco', 'livre'));
      const blocos = plano.livres.map((b) => b.rede + '/' + b.prefixo);
      const info = {
        valor: VLSM.milhar(plano.livre) + (plano.livre === 1 ? ' endereço livre' : ' endereços livres'),
        nome: blocos.length > 4 ? blocos.slice(0, 4).join(', ') + ' e mais ' + (blocos.length - 4) : blocos.join(', '),
        cor: null,
        extra: 'Espaço para setores novos'
      };
      infoDosBlocos.set('livre', info);
      livre.setAttribute('aria-label', info.valor + ': ' + blocos.join(', '));
      el.barra.append(livre);
    }
  }

  function mostrarDica(bloco) {
    const info = infoDosBlocos.get(bloco.dataset.indice);
    if (!info) return;
    el.dica.textContent = '';
    const nome = criar('div', 'nome');
    if (info.cor) {
      const chave = criar('span', 'chave');
      chave.style.setProperty('--cor', info.cor);
      nome.append(chave);
    }
    nome.append(document.createTextNode(info.nome));
    el.dica.append(criar('div', 'valor', info.valor), nome, criar('div', 'extra', info.extra));
    el.dica.hidden = false;

    const area = el.barraArea.getBoundingClientRect();
    const alvo = bloco.getBoundingClientRect();
    const largura = el.dica.offsetWidth;
    let centro = alvo.left + alvo.width / 2 - area.left;
    centro = Math.max(largura / 2, Math.min(area.width - largura / 2, centro));
    el.dica.style.left = centro + 'px';
  }

  function esconderDica() {
    el.dica.hidden = true;
  }

  function realcar(indice) {
    for (const ativo of document.querySelectorAll('.bloco.ativo, .tabela tr.ativa')) {
      ativo.classList.remove('ativo', 'ativa');
    }
    if (indice == null) return;
    const bloco = el.barra.querySelector('[data-indice="' + indice + '"]');
    const linha = el.corpoTabela.querySelector('tr[data-indice="' + indice + '"]');
    if (bloco) bloco.classList.add('ativo');
    if (linha) linha.classList.add('ativa');
  }

  function desenharLegenda(plano, cores) {
    el.legenda.textContent = '';
    const item = function (classe, cor, texto) {
      const li = criar('li');
      const amostra = criar('span', 'amostra ' + classe);
      if (cor) amostra.style.setProperty('--cor', cor);
      li.append(amostra, document.createTextNode(texto));
      el.legenda.append(li);
    };
    for (const local of cores.legenda) item('', local.cor, local.rotulo);
    item('amostra-sobra', cores.primeira.cor, 'Parte apagada: sobra dentro do bloco');
    if (plano.livre > 0) item('amostra-livre', null, 'Livre');
    const ajuda = criar('li', 'legenda-ajuda');
    ajuda.append('Como ler a barra', Balao.botao('barra', 'como ler a barra'));
    el.legenda.append(ajuda);
  }

  function desenharLivres(plano) {
    el.livres.textContent = '';
    if (!plano.livres.length) {
      el.livres.append('O bloco foi usado por inteiro. ', Balao.botao('livres', 'espaço livre'));
      return;
    }
    const limite = 10;
    const mostrados = plano.livres.slice(0, limite);
    el.livres.append('Livre para crescer: ');
    mostrados.forEach(function (b, i) {
      if (i > 0) el.livres.append(i === mostrados.length - 1 && plano.livres.length <= limite ? ' e ' : ', ');
      el.livres.append(criar('code', '', b.rede + '/' + b.prefixo));
    });
    if (plano.livres.length > limite) el.livres.append(' e mais ' + (plano.livres.length - limite) + ' blocos');
    el.livres.append('. ', Balao.botao('livres', 'livre para crescer'));
  }

  function celula(texto, classe) {
    return criar('td', classe || '', texto);
  }

  function desenharTabela(plano, cores) {
    el.corpoTabela.textContent = '';
    plano.subredes.forEach(function (s, i) {
      const tr = criar('tr');
      tr.dataset.indice = String(i);

      const tdSetor = criar('td');
      const nome = criar('div', 'setor-nome');
      const ponto = criar('span', 'ponto');
      ponto.style.setProperty('--cor', cores.mapa.get(s.local.toLowerCase()).cor);
      nome.append(ponto, document.createTextNode(s.nome));
      tdSetor.append(nome);
      const detalhes = [];
      if (s.vlan !== null) detalhes.push('VLAN ' + s.vlan);
      if (s.local) detalhes.push(s.local);
      if (s.link) detalhes.push('ponto a ponto');
      if (detalhes.length) tdSetor.append(criar('div', 'setor-detalhe', detalhes.join(' · ')));

      // A faixa ocupa duas linhas, como o nome do setor, para a tabela caber na tela.
      const faixa = criar('td', 'mono faixa');
      const ultimo = criar('span', 'ate');
      ultimo.append(criar('span', 'conector', 'até '), s.ultimo);
      faixa.append(criar('span', '', s.primeiro), ultimo);

      tr.append(
        tdSetor,
        celula(VLSM.milhar(s.hosts), 'num'),
        celula(s.rede + '/' + s.prefixo, 'mono'),
        celula(s.mascara, 'mono'),
        celula(s.gateway, 'mono'),
        faixa,
        celula(s.broadcast, 'mono'),
        celula(VLSM.milhar(s.sobra), 'num')
      );
      el.corpoTabela.append(tr);
    });
  }

  function tabelaComoTexto(plano) {
    const linhas = [['Setor', 'Local', 'VLAN', 'Hosts', 'Rede', 'Prefixo', 'Máscara', 'Gateway', 'Primeiro IP', 'Último IP', 'Broadcast', 'Sobra']];
    for (const s of plano.subredes) {
      linhas.push([s.nome, s.local, s.vlan === null ? '' : s.vlan, s.hosts, s.rede, '/' + s.prefixo, s.mascara, s.gateway, s.primeiro, s.ultimo, s.broadcast, s.sobra]);
    }
    return linhas.map((l) => l.join('\t')).join('\n');
  }

  // ---------- passo a passo ----------

  // Quantos blocos já foram distribuídos no passo e qual deles está em foco.
  function situacaoDoPasso(p) {
    if (!p || p.tipo === 'ordem') return { alocados: 0, atual: null };
    if (p.tipo === 'subrede') return { alocados: p.indice + 1, atual: String(p.indice) };
    return { alocados: Infinity, atual: 'livre' };
  }

  // Na barra e na tabela, o que ainda não foi distribuído fica apagado.
  function marcarPasso() {
    const aberto = passo !== null && passos.length > 0;
    const s = aberto ? situacaoDoPasso(passos[passo]) : null;
    el.barra.classList.toggle('em-passos', aberto);
    el.corpoTabela.classList.toggle('em-passos', aberto);
    for (const bloco of el.barra.querySelectorAll('.bloco')) {
      const i = bloco.dataset.indice;
      const pendente = aberto && (i === 'livre' ? s.atual !== 'livre' : Number(i) >= s.alocados);
      bloco.classList.toggle('pendente', pendente);
      bloco.classList.toggle('atual', aberto && s.atual === i);
    }
    for (const tr of el.corpoTabela.querySelectorAll('tr')) {
      const i = Number(tr.dataset.indice);
      tr.classList.toggle('pendente', aberto && i >= s.alocados);
      tr.classList.toggle('atual', aberto && s.atual === String(i));
    }
  }

  // Bits de rede e de host separados, com o ponto dos octetos no lugar.
  function linhaBinaria(rotulo, valor, prefixo) {
    let rede = '';
    let host = '';
    let contados = 0;
    for (const c of valor.bits) {
      // O ponto entre um octeto de rede e um de host fica com a rede.
      if (contados < prefixo || (c === '.' && contados === prefixo)) rede += c;
      else host += c;
      if (c !== '.') contados++;
    }
    const linha = criar('div', 'binario-linha');
    const bits = criar('code', 'binario-bits');
    bits.append(criar('span', 'bits-rede', rede), criar('span', 'bits-host', host));
    linha.append(criar('span', 'binario-rotulo', rotulo), bits, criar('code', 'binario-decimal', valor.decimal));
    return linha;
  }

  function desenharPasso() {
    const p = passos[passo];
    const ultimo = passos.length - 1;
    el.passosContador.textContent = 'Passo ' + (passo + 1) + ' de ' + passos.length;
    el.passoAnterior.disabled = passo === 0;
    el.passoProximo.disabled = passo === ultimo;
    el.passoTocar.textContent = tocando ? 'Pausar' : passo === ultimo ? 'Ver de novo' : 'Reproduzir';

    const conteudo = el.passosConteudo;
    conteudo.textContent = '';
    conteudo.append(criar('h3', 'passos-titulo', p.titulo));
    if (p.texto) conteudo.append(criar('p', 'passos-texto', p.texto));
    if (p.itens) {
      const lista = criar('ol', 'passos-ordem');
      for (const texto of p.itens) lista.append(criar('li', '', texto));
      conteudo.append(lista);
    }
    // A conta do setor em pedaços: 50 hosts, + 2 = 52 endereços, bloco de 64...
    if (p.cadeia) {
      const cadeia = criar('ol', 'cadeia');
      cadeia.setAttribute('aria-label', 'A conta em resumo');
      for (const pedaco of p.cadeia) {
        const item = criar('li');
        item.append(criar('span', '', pedaco));
        cadeia.append(item);
      }
      conteudo.append(cadeia);
    }
    if (p.linhas) {
      const lista = criar('ul', 'passos-linhas');
      for (const texto of p.linhas) lista.append(criar('li', '', texto));
      conteudo.append(lista);
    }
    if (p.binario) {
      const s = ultimoPlano.subredes[p.indice];
      const binario = criar('div', 'binario');
      binario.style.setProperty('--cor', ultimasCores.mapa.get(s.local.toLowerCase()).cor);
      const b = p.binario;
      binario.append(
        linhaBinaria('Máscara', b.mascara, b.prefixo),
        linhaBinaria('Rede', b.rede, b.prefixo),
        linhaBinaria('Broadcast', b.broadcast, b.prefixo)
      );
      conteudo.append(binario);
      conteudo.append(criar('p', 'dica binario-dica',
        'Os ' + b.prefixo + ' primeiros bits são de rede e não mudam. Nos bits de host, destacados, a rede tem tudo em 0 e o broadcast tem tudo em 1.'));
    }
    marcarPasso();
  }

  function irParaPasso(indice, continuarTocando) {
    if (!passos.length) return;
    if (!continuarTocando) pararReproducao();
    passo = Math.max(0, Math.min(indice, passos.length - 1));
    desenharPasso();
  }

  function abrirPassos(indice) {
    if (!ultimoPlano) return;
    el.passos.hidden = false;
    el.abrirPassos.setAttribute('aria-pressed', 'true');
    irParaPasso(indice || 0);
  }

  // A conta de um setor (ou do espaço livre), vinda de um clique na barra ou na tabela.
  function abrirContaDe(indice) {
    if (!ultimoPlano || !passos.length) return;
    const alvo = indice === 'livre' ? passos.length - 1 : Number(indice) + 1;
    if (!Number.isInteger(alvo)) return;
    if (passo === null) abrirPassos(alvo);
    else irParaPasso(alvo);
    const rolagem = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    el.passos.scrollIntoView({ block: 'nearest', behavior: rolagem });
  }

  function fecharPassos() {
    pararReproducao();
    passo = null;
    el.passos.hidden = true;
    el.abrirPassos.setAttribute('aria-pressed', 'false');
    marcarPasso();
  }

  function pararReproducao() {
    clearInterval(tocando);
    tocando = null;
  }

  function alternarReproducao() {
    if (tocando) {
      pararReproducao();
      desenharPasso();
      return;
    }
    if (passo >= passos.length - 1) passo = 0;
    tocando = setInterval(function () {
      if (passo >= passos.length - 1) {
        pararReproducao();
        desenharPasso();
      } else {
        irParaPasso(passo + 1, true);
      }
    }, 2600);
    desenharPasso();
  }

  // ---------- comandos ----------

  function blocoDeCodigo(titulo, texto) {
    const figura = criar('figure', 'bloco-codigo');
    const legenda = criar('figcaption');
    const botao = criar('button', 'botao-copiar', 'Copiar');
    botao.type = 'button';
    botao.addEventListener('click', function () {
      copiar(texto, botao);
    });
    legenda.append(criar('span', '', titulo), botao);

    const pre = criar('pre', 'codigo-inteiro');
    const codigo = criar('code');
    for (const linha of texto.split('\n')) {
      codigo.append(criar('span', linha === '!' ? 'sep' : '', linha + '\n'));
    }
    pre.append(codigo);

    // A mesma configuração em partes, cada uma com o que ela faz. Aparece com "Explicar cada parte".
    const partes = criar('ol', 'partes');
    for (const parte of Comandos.explicarBloco(texto)) {
      const li = criar('li', 'parte');
      const trecho = criar('pre', 'parte-codigo');
      trecho.append(criar('code', '', parte.linhas.join('\n')));
      li.append(trecho, criar('p', 'parte-texto', parte.texto));
      partes.append(li);
    }
    figura.append(legenda, pre, partes);
    return figura;
  }

  function tabelaDoServidor(servidor) {
    const caixaTabela = criar('div', 'tabela-rolagem tabela-servidor');
    const tabela = criar('table', 'tabela');
    const cabeca = criar('thead');
    const linhaCabeca = criar('tr');
    for (const titulo of ['Pool Name', 'Default Gateway', 'DNS Server', 'Start IP Address', 'Subnet Mask', 'Maximum Number of Users']) {
      const th = criar('th', '', titulo);
      th.scope = 'col';
      linhaCabeca.append(th);
    }
    cabeca.append(linhaCabeca);
    const corpo = criar('tbody');
    for (const p of servidor.tabela) {
      const tr = criar('tr');
      tr.append(
        celula(p.pool, 'mono'),
        celula(p.gateway, 'mono'),
        celula(p.dns || '-', 'mono'),
        celula(p.inicio || '-', 'mono'),
        celula(p.mascara, 'mono'),
        celula(String(p.maximo), 'num')
      );
      corpo.append(tr);
    }
    tabela.append(cabeca, corpo);
    caixaTabela.append(tabela);
    return caixaTabela;
  }

  function tituloDoRoteador(texto) {
    const partes = [];
    if (texto.includes('encapsulation dot1Q')) partes.push('subinterfaces');
    if (texto.includes('ip dhcp pool')) partes.push('DHCP');
    else if (texto.includes('ip helper-address')) partes.push('ip helper-address');
    return 'Roteador: ' + partes.join(' e ');
  }

  function desenharComandos(resultado) {
    mostrarMensagens(el.mensagensComandos, resultado.erros, resultado.avisos, []);
    if (resultado.erros.length) {
      el.blocos.classList.add('desatualizado');
      return;
    }
    el.blocos.classList.remove('desatualizado');
    el.blocos.textContent = '';

    const umGrupoSemNome = resultado.grupos.length === 1 && !resultado.grupos[0].local;
    for (const grupo of resultado.grupos) {
      const secao = criar('div', 'grupo-comandos');
      if (!umGrupoSemNome) secao.append(criar('h3', '', grupo.local || 'Sem local'));
      const lado = criar('div', 'lado-a-lado' + (grupo.switch && grupo.roteador ? ' dois' : ''));
      if (grupo.switch) lado.append(blocoDeCodigo('Switch: VLANs e trunk', grupo.switch));
      if (grupo.roteador) lado.append(blocoDeCodigo(tituloDoRoteador(grupo.roteador), grupo.roteador));
      secao.append(lado);
      el.blocos.append(secao);
    }

    if (resultado.servidor) {
      const secao = criar('div', 'grupo-comandos');
      secao.append(criar('h3', '', 'Servidor DHCP (' + resultado.servidor.ip + ')'));
      secao.append(blocoDeCodigo('Se o servidor for um roteador Cisco', resultado.servidor.texto));
      secao.append(criar('p', 'dica', 'Se for um Server-PT do Packet Tracer, cadastre um pool por linha em Services > DHCP:'));
      secao.append(tabelaDoServidor(resultado.servidor));
      el.blocos.append(secao);
    }

    const temBlocos = resultado.grupos.length > 0 || Boolean(resultado.servidor);
    el.dicaColar.hidden = !temBlocos;
    if (!temBlocos) {
      el.blocos.append(caixa('nota', '', 'Nenhum setor tem VLAN nem DHCP, então não há comandos para gerar.'));
    }

    if (resultado.semVlan.length) {
      const secao = criar('div', 'extra-comandos');
      secao.append(criar('h3', '', 'Redes sem VLAN'));
      secao.append(criar('p', 'dica', 'Ficam fora dos blocos acima. Configure direto na interface física.'));
      const lista = criar('ul');
      for (const s of resultado.semVlan) {
        const li = criar('li');
        li.append(criar('strong', '', s.nome), ': ' + s.rede + ', ');
        if (s.rede.endsWith('/30')) {
          li.append('use ' + s.primeiro + ' numa ponta e ' + s.ultimo + ' na outra, máscara ' + s.mascara + '.');
        } else {
          li.append('IPs de ' + s.primeiro + ' a ' + s.ultimo + ', máscara ' + s.mascara + '.');
        }
        lista.append(li);
      }
      secao.append(lista);
      el.blocos.append(secao);
    }

    const notas = resultado.notas.slice();
    if (resultado.grupos.some((g) => g.switch)) {
      notas.push('Num switch 3560, rode switchport trunk encapsulation dot1q antes do switchport mode trunk.');
    }
    if (notas.length) {
      const secao = criar('div', 'extra-comandos');
      for (const nota of notas) secao.append(caixa('nota', '', nota));
      el.blocos.append(secao);
    }
  }

  // ---------- atualização ----------

  function semPlano(mensagem) {
    fecharPassos();
    ultimoPlano = null;
    mostrarMensagens(el.mensagens, [], [], [mensagem]);
    el.conteudo.hidden = true;
    el.blocos.textContent = '';
    el.mensagensComandos.textContent = '';
    el.dicaColar.hidden = true;
    el.copiarTabela.disabled = true;
    el.copiarLink.disabled = true;
    el.abrirPassos.disabled = true;
  }

  function atualizar() {
    clearTimeout(espera);
    Balao.fechar(false);
    // O bloco de cada linha muda mesmo quando o plano ainda tem erro.
    atualizarBlocosDasLinhas();
    // Os locais vêm antes, para o seletor do DHCP central já ter as opções certas.
    atualizarLocais(lerSetores());
    const estado = lerEstado();
    marcarCampos();
    if (editado) salvarNoEndereco(estado);

    if (estado.redeBase.trim() === '' && estado.setores.length === 0) {
      semPlano('Preencha a rede base e pelo menos um setor para ver o plano.');
      return;
    }
    el.copiarLink.disabled = false;

    const plano = VLSM.calcular(estado);
    mostrarMensagens(el.mensagens, plano.erros, plano.avisos, []);
    if (plano.erros.length) {
      el.copiarTabela.disabled = true;
      el.abrirPassos.disabled = !ultimoPlano;
      if (ultimoPlano) {
        el.conteudo.classList.add('desatualizado');
        el.blocos.classList.add('desatualizado');
      } else {
        el.conteudo.hidden = true;
      }
      el.mensagensComandos.textContent = '';
      return;
    }

    ultimoPlano = plano;
    el.conteudo.hidden = false;
    el.conteudo.classList.remove('desatualizado');
    el.copiarTabela.disabled = false;
    el.abrirPassos.disabled = false;

    const cores = coresPorLocal(plano);
    ultimasCores = cores;
    desenharResumo(plano);
    const comparacao = Explicacao.textoDaComparacao(Explicacao.comparacao(plano));
    el.comparacao.textContent = comparacao;
    if (comparacao) el.comparacao.append(' ', Balao.botao('comparacao', 'comparação sem VLSM'));
    el.comparacao.hidden = !comparacao;
    desenharBarra(plano, cores);
    desenharLegenda(plano, cores);
    desenharLivres(plano);
    desenharTabela(plano, cores);
    esconderDica();

    passos = Explicacao.passos(plano);
    if (passo !== null) irParaPasso(passo, true);

    desenharComandos(Comandos.gerar(plano, estado.comandos));
  }

  // ---------- planejador e desafio ----------

  // A página abre no desafio do dia. O planejador fica em #planejador e nos
  // links de plano (#rede=...), que continuam abrindo como antes.
  function lerRota() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ''));
    if (p.has('desafio')) return { vista: 'desafio', tipo: 'desafio', data: p.get('desafio') };
    if (p.has('treino')) return { vista: 'desafio', tipo: 'treino', semente: p.get('treino'), nivel: p.get('nivel') };
    if (p.has('planejador') || p.has('rede') || p.has('s')) return { vista: 'planejador' };
    return { vista: 'desafio', tipo: 'desafio', data: '' };
  }

  function mostrarVista(nome) {
    const desafio = nome === 'desafio';
    el.vistaPlanejador.hidden = desafio;
    el.vistaDesafio.hidden = !desafio;
    if (desafio) {
      el.abaDesafio.setAttribute('aria-current', 'page');
      el.abaPlanejador.removeAttribute('aria-current');
      pararReproducao();
    } else {
      el.abaPlanejador.setAttribute('aria-current', 'page');
      el.abaDesafio.removeAttribute('aria-current');
      TelaDesafio.sair();
      TelaDesafio.desenharFaixa();
    }
    document.title = desafio ? TITULO_DESAFIO : TITULO_PLANEJADOR;
  }

  function rotear() {
    const rota = lerRota();
    if (rota.vista === 'desafio') {
      const vinhaDoPlanejador = !el.vistaPlanejador.hidden;
      mostrarVista('desafio');
      TelaDesafio.abrir(rota);
      if (vinhaDoPlanejador) window.scrollTo(0, 0);
    } else {
      mostrarVista('planejador');
    }
  }

  // Chamado pelo desafio: abre o exercício no planejador, já no passo a passo.
  function abrirNoPlanejador(estado) {
    aplicarEstado(estado);
    el.notaExemplo.hidden = true;
    editado = true;
    try {
      history.pushState(null, '', '#' + parametrosDoEstado(lerEstado()));
    } catch (erro) {
      // Arquivo aberto do disco em navegador que não deixa mexer no endereço.
    }
    mostrarVista('planejador');
    atualizar();
    abrirPassos(0);
    el.painelPlano.scrollIntoView({ block: 'start' });
  }

  function agendar() {
    clearTimeout(espera);
    espera = setTimeout(atualizar, 120);
  }

  function aoEditar() {
    editado = true;
    TelaTutorial.esquecer();
    agendar();
  }

  // ---------- tutorial e ajudas ----------

  // "Preencher com exemplo" do tutorial: devolve a função que desfaz.
  function preencherComExemplo() {
    const antes = { estado: lerEstado(), nota: !el.notaExemplo.hidden, editado: editado };
    aplicarEstado(Explicacao.exemploDoTutorial());
    el.notaExemplo.hidden = true;
    editado = true;
    atualizar();
    return function () {
      aplicarEstado(antes.estado);
      el.notaExemplo.hidden = !antes.nota;
      editado = antes.editado;
      if (!editado) limparEndereco();
      atualizar();
    };
  }

  function verPassosDoPlano() {
    if (!ultimoPlano) return;
    abrirPassos(0);
    el.painelPlano.scrollIntoView({ block: 'start' });
    el.passoProximo.focus({ preventScroll: true });
  }

  // botao: o "?" clicado. O chip do bloco usa a linha dele para fazer a conta.
  function textoDaAjuda(chave, botao) {
    if (chave === 'bloco-setor') {
      const linha = botao && botao.closest('.linha-setor');
      return linha ? Ajuda.blocoDoSetor(setorDaLinha(linha), el.somarGateway.checked) : null;
    }
    return Ajuda.campo(chave) || Ajuda.resultado(chave, ultimoPlano);
  }

  function explicarComandos(ligado) {
    el.blocos.classList.toggle('explicando', ligado);
    el.explicarComandos.setAttribute('aria-pressed', String(ligado));
  }

  // ---------- eventos ----------

  function ligarEventos() {
    el.rede.addEventListener('input', aoEditar);
    el.lista.addEventListener('input', aoEditar);
    el.lista.addEventListener('change', function (evento) {
      if (evento.target.type === 'checkbox') aoEditar();
    });

    el.lista.addEventListener('click', function (evento) {
      const botao = evento.target.closest('.remover');
      if (!botao) return;
      TelaTutorial.esquecer();
      const linha = botao.closest('.linha-setor');
      if (el.lista.children.length > 1) {
        const vizinha = linha.nextElementSibling || linha.previousElementSibling;
        linha.remove();
        vizinha.querySelector('[data-campo="nome"]').focus();
      } else {
        for (const campo of linha.querySelectorAll('input[type="text"]')) campo.value = '';
        linha.querySelector('[data-campo="nome"]').focus();
      }
      editado = true;
      atualizar();
    });

    el.adicionar.addEventListener('click', function () {
      const linha = criarLinha({ nome: '', local: '', vlan: '', hosts: '', dhcp: true });
      el.lista.append(linha);
      linha.querySelector('[data-campo="nome"]').focus();
    });

    el.exemplo.addEventListener('click', function () {
      TelaTutorial.esquecer();
      aplicarEstado(EXEMPLO);
      el.notaExemplo.hidden = false;
      editado = false;
      limparEndereco();
      atualizar();
    });

    el.limpar.addEventListener('click', function () {
      TelaTutorial.esquecer();
      aplicarEstado(VAZIO);
      el.notaExemplo.hidden = true;
      editado = false;
      limparEndereco();
      atualizar();
      el.rede.focus();
    });

    for (const radio of document.querySelectorAll('input[name="gateway"]')) radio.addEventListener('change', aoEditar);
    el.somarGateway.addEventListener('change', aoEditar);
    for (const campo of [el.interfaceRoteador, el.portaSwitch, el.dns, el.reservados, el.dhcpIp]) {
      campo.addEventListener('input', aoEditar);
    }
    for (const radio of document.querySelectorAll('input[name="modo-dhcp"]')) {
      radio.addEventListener('change', function () {
        ajustarCamposDhcp();
        aoEditar();
      });
    }
    el.dhcpLocal.addEventListener('change', function () {
      localCentral = el.dhcpLocal.value;
      aoEditar();
    });

    el.copiarTabela.addEventListener('click', function () {
      if (ultimoPlano) copiar(tabelaComoTexto(ultimoPlano), el.copiarTabela);
    });
    el.copiarLink.addEventListener('click', function () {
      copiar(enderecoSemHash() + '#' + parametrosDoEstado(lerEstado()), el.copiarLink);
    });

    el.explicarComandos.addEventListener('click', function () {
      const ligado = el.explicarComandos.getAttribute('aria-pressed') !== 'true';
      explicarComandos(ligado);
      try {
        if (ligado) localStorage.setItem(CHAVE_EXPLICAR, '1');
        else localStorage.removeItem(CHAVE_EXPLICAR);
      } catch (erro) {
        // Sem localStorage, a escolha vale só até recarregar.
      }
    });

    el.barra.addEventListener('pointerover', function (evento) {
      const bloco = evento.target.closest('.bloco');
      if (!bloco) return;
      mostrarDica(bloco);
      realcar(bloco.dataset.indice);
    });
    el.barra.addEventListener('pointerleave', function () {
      esconderDica();
      realcar(null);
    });
    el.barra.addEventListener('focusin', function (evento) {
      const bloco = evento.target.closest('.bloco');
      if (!bloco) return;
      mostrarDica(bloco);
      realcar(bloco.dataset.indice);
    });
    el.barra.addEventListener('focusout', function () {
      esconderDica();
      realcar(null);
    });

    el.corpoTabela.addEventListener('pointerover', function (evento) {
      const linha = evento.target.closest('tr');
      if (linha) realcar(linha.dataset.indice);
    });
    el.corpoTabela.addEventListener('pointerleave', function () {
      realcar(null);
    });

    // Passo a passo
    el.abrirPassos.addEventListener('click', function () {
      if (passo === null) abrirPassos(0);
      else fecharPassos();
    });
    el.verPassos.addEventListener('click', function () {
      abrirPassos(0);
      el.painelPlano.scrollIntoView({ block: 'start' });
    });
    el.passoAnterior.addEventListener('click', function () { irParaPasso(passo - 1); });
    el.passoProximo.addEventListener('click', function () { irParaPasso(passo + 1); });
    el.passoTocar.addEventListener('click', alternarReproducao);
    el.passos.addEventListener('keydown', function (evento) {
      if (evento.key === 'ArrowRight') {
        irParaPasso(passo + 1);
      } else if (evento.key === 'ArrowLeft') {
        irParaPasso(passo - 1);
      } else if (evento.key === 'Escape') {
        fecharPassos();
        el.abrirPassos.focus();
      } else {
        return;
      }
      evento.preventDefault();
    });
    // Clicar num bloco da barra ou numa linha da tabela abre a conta daquele
    // setor, com o passo a passo aberto ou fechado. Enter no bloco também.
    el.barra.addEventListener('click', function (evento) {
      const bloco = evento.target.closest('.bloco');
      if (bloco) abrirContaDe(bloco.dataset.indice);
    });
    el.barra.addEventListener('keydown', function (evento) {
      if (evento.key !== 'Enter' && evento.key !== ' ') return;
      const bloco = evento.target.closest('.bloco');
      if (!bloco) return;
      evento.preventDefault();
      abrirContaDe(bloco.dataset.indice);
    });
    el.corpoTabela.addEventListener('click', function (evento) {
      const linha = evento.target.closest('tr');
      // Quem está selecionando um IP para copiar não quer abrir nada.
      const selecao = window.getSelection ? String(window.getSelection()) : '';
      if (linha && !selecao) abrirContaDe(linha.dataset.indice);
    });

    // Abas: clicar na aba que já está aberta não faz nada.
    el.abaPlanejador.addEventListener('click', function (evento) {
      if (!el.vistaPlanejador.hidden) evento.preventDefault();
    });
    el.abaDesafio.addEventListener('click', function (evento) {
      const rota = lerRota();
      if (!el.vistaDesafio.hidden && rota.tipo === 'desafio' && !rota.data) evento.preventDefault();
    });

    window.addEventListener('hashchange', function () {
      if (lerRota().vista === 'planejador') {
        const estado = lerDoEndereco();
        if (estado) {
          aplicarEstado(estado);
          el.notaExemplo.hidden = true;
          editado = true;
          atualizar();
        } else if (editado) {
          // Voltou pela aba: o plano editado volta para o endereço.
          salvarNoEndereco(lerEstado());
        }
      }
      rotear();
    });
  }

  function iniciar() {
    TelaDesafio.iniciar({ faixa: el.faixa, abrirNoPlanejador: abrirNoPlanejador, copiar: copiar });
    TelaTutorial.iniciar({ preencher: preencherComExemplo, verPassos: verPassosDoPlano });
    Balao.iniciar(textoDaAjuda);
    try {
      explicarComandos(localStorage.getItem(CHAVE_EXPLICAR) === '1');
    } catch (erro) {
      explicarComandos(false);
    }
    ligarEventos();
    const doEndereco = lerDoEndereco();
    if (doEndereco) {
      aplicarEstado(doEndereco);
      el.notaExemplo.hidden = true;
      editado = true;
    } else {
      aplicarEstado(EXEMPLO);
      el.notaExemplo.hidden = false;
    }
    atualizar();
    rotear();
  }

  iniciar();
})();
