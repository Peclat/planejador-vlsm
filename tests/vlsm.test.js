// Testes do cálculo de VLSM. Os valores esperados foram calculados à mão.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const VLSM = require('../js/vlsm.js');

function setor(nome, hosts, extra) {
  return Object.assign({ nome: nome, local: '', vlan: '', hosts: hosts, dhcp: true }, extra);
}

// Resumo de uma sub-rede no formato da tabela da página.
function linha(s) {
  return [s.nome, s.rede + '/' + s.prefixo, s.mascara, s.gateway, s.primeiro + ' - ' + s.ultimo, s.broadcast, s.sobra];
}

function cidr(b) {
  return b.rede + '/' + b.prefixo;
}

test('exercício clássico em 192.168.10.0/24, digitado fora de ordem', () => {
  const r = VLSM.calcular({
    redeBase: '192.168.10.0/24',
    setores: [setor('D', 10), setor('A', 100), setor('E', 2), setor('C', 25), setor('B', 50)]
  });
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.subredes.map(linha), [
    ['A', '192.168.10.0/25', '255.255.255.128', '192.168.10.1', '192.168.10.1 - 192.168.10.126', '192.168.10.127', 26],
    ['B', '192.168.10.128/26', '255.255.255.192', '192.168.10.129', '192.168.10.129 - 192.168.10.190', '192.168.10.191', 12],
    ['C', '192.168.10.192/27', '255.255.255.224', '192.168.10.193', '192.168.10.193 - 192.168.10.222', '192.168.10.223', 5],
    ['D', '192.168.10.224/28', '255.255.255.240', '192.168.10.225', '192.168.10.225 - 192.168.10.238', '192.168.10.239', 4],
    ['E', '192.168.10.240/30', '255.255.255.252', '192.168.10.241', '192.168.10.241 - 192.168.10.242', '192.168.10.243', 0]
  ]);
  assert.equal(r.usados, 244);
  assert.equal(r.livre, 12);
  assert.deepEqual(r.livres.map(cidr), ['192.168.10.244/30', '192.168.10.248/29']);
});

test('menor prefixo para cada quantidade de hosts', () => {
  const casos = [[1, 30], [2, 30], [3, 29], [6, 29], [7, 28], [14, 28], [15, 27], [30, 27], [31, 26],
    [62, 26], [63, 25], [126, 25], [127, 24], [254, 24], [255, 23], [500, 23], [1000, 22]];
  for (const [hosts, prefixo] of casos) {
    assert.equal(VLSM.prefixoParaHosts(hosts), prefixo, hosts + ' hosts');
  }
  assert.equal(VLSM.prefixoParaHosts(4294967294), 0);
  assert.equal(VLSM.prefixoParaHosts(4294967295), null);
});

test('somar o gateway muda o bloco quando o setor cabe exato', () => {
  const entrada = { redeBase: '192.168.1.0/24', setores: [setor('Vendas', 30)] };
  const sem = VLSM.calcular(entrada).subredes[0];
  assert.equal(sem.prefixo, 27);
  assert.equal(sem.sobra, 0);

  entrada.opcoes = { somarGateway: true };
  const com = VLSM.calcular(entrada).subredes[0];
  assert.equal(com.prefixo, 26);
  assert.equal(com.necessarios, 31);
  assert.equal(com.sobra, 31);
});

test('somar o gateway não mexe em link ponto a ponto', () => {
  const r = VLSM.calcular({
    redeBase: '192.168.1.0/24',
    setores: [setor('Link WAN', 2), setor('Impressoras', 2, { vlan: 30 })],
    opcoes: { somarGateway: true }
  });
  // Impressoras: 2 hosts + gateway = 3, vai para /29. O link segue com 2, em /30.
  assert.deepEqual(r.subredes.map((s) => [s.nome, s.rede + '/' + s.prefixo, s.link, s.sobra]), [
    ['Impressoras', '192.168.1.0/29', false, 3],
    ['Link WAN', '192.168.1.8/30', true, 0]
  ]);
});

test('gateway no último IP útil', () => {
  const r = VLSM.calcular({
    redeBase: '192.168.1.0/24',
    setores: [setor('TI', 10)],
    opcoes: { gateway: 'ultimo' }
  });
  assert.equal(r.subredes[0].gateway, '192.168.1.14');
  assert.equal(r.subredes[0].ultimo, '192.168.1.14');
});

test('empate na quantidade de hosts mantém a ordem digitada', () => {
  const r = VLSM.calcular({
    redeBase: '172.16.0.0/24',
    setores: [setor('X', 10), setor('Y', 20), setor('Z', 10)]
  });
  assert.deepEqual(r.subredes.map((s) => s.nome + ' ' + s.rede + '/' + s.prefixo), [
    'Y 172.16.0.0/27',
    'X 172.16.0.32/28',
    'Z 172.16.0.48/28'
  ]);
});

test('rede base maior: 10.0.0.0/16 com 1000 e 500 hosts', () => {
  const r = VLSM.calcular({ redeBase: '10.0.0.0/16', setores: [setor('Fábrica', 1000), setor('Escritório', 500)] });
  assert.deepEqual(r.subredes.map(linha), [
    ['Fábrica', '10.0.0.0/22', '255.255.252.0', '10.0.0.1', '10.0.0.1 - 10.0.3.254', '10.0.3.255', 22],
    ['Escritório', '10.0.4.0/23', '255.255.254.0', '10.0.4.1', '10.0.4.1 - 10.0.5.254', '10.0.5.255', 10]
  ]);
  assert.equal(r.usados, 1536);
  assert.equal(r.livre, 64000);
  assert.deepEqual(r.livres.map(cidr), [
    '10.0.6.0/23', '10.0.8.0/21', '10.0.16.0/20', '10.0.32.0/19', '10.0.64.0/18', '10.0.128.0/17'
  ]);
});

test('endereços acima de 128.0.0.0 não quebram a conta', () => {
  assert.equal(VLSM.ipParaNumero('255.255.255.255'), 4294967295);
  assert.equal(VLSM.numeroParaIp(4294967295), '255.255.255.255');
  assert.equal(VLSM.numeroParaIp(VLSM.mascaraDoPrefixo(1)), '128.0.0.0');

  const r = VLSM.calcular({ redeBase: '203.0.113.0/24', setores: [setor('A', 50), setor('B', 20)] });
  assert.deepEqual(r.subredes.map(linha), [
    ['A', '203.0.113.0/26', '255.255.255.192', '203.0.113.1', '203.0.113.1 - 203.0.113.62', '203.0.113.63', 12],
    ['B', '203.0.113.64/27', '255.255.255.224', '203.0.113.65', '203.0.113.65 - 203.0.113.94', '203.0.113.95', 10]
  ]);
  assert.deepEqual(r.livres.map(cidr), ['203.0.113.96/27', '203.0.113.128/25']);
});

test('bloco usado por inteiro', () => {
  const r = VLSM.calcular({ redeBase: '192.168.10.0/24', setores: [setor('Tudo', 254)] });
  assert.deepEqual(r.erros, []);
  assert.equal(r.subredes[0].prefixo, 24);
  assert.equal(r.livre, 0);
  assert.deepEqual(r.livres, []);
});

test('quando não cabe, diz quanto falta e sugere um prefixo maior', () => {
  const r = VLSM.calcular({
    redeBase: '192.168.10.0/24',
    setores: [setor('A', 120), setor('B', 100), setor('C', 50)]
  });
  assert.equal(r.subredes, undefined);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /precisam de 320 endereços, mas um \/24 tem 256\. Faltam 64\./);
  assert.match(r.erros[0], /Com um \/23 cabe tudo, por exemplo 192\.168\.10\.0\/23\./);

  const impar = VLSM.calcular({ redeBase: '192.168.11.0/24', setores: [setor('A', 255)] });
  assert.match(impar.erros[0], /por exemplo 192\.168\.10\.0\/23\./);
});

test('rede base com bits de host é ajustada com aviso', () => {
  const r = VLSM.calcular({ redeBase: '192.168.10.77/24', setores: [setor('A', 10)] });
  assert.deepEqual(r.erros, []);
  assert.equal(r.base.rede, '192.168.10.0');
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /Usei 192\.168\.10\.0\/24/);
  assert.equal(r.subredes[0].rede, '192.168.10.0');
});

test('rede base com máscara decimal e com espaços', () => {
  assert.deepEqual(VLSM.lerRedeBase('10.0.0.0 255.255.0.0'), { rede: 167772160, prefixo: 16, tamanho: 65536 });
  assert.equal(VLSM.lerRedeBase('  192.168.0.0 / 22 ').prefixo, 22);
});

test('rede base inválida explica o problema', () => {
  const casos = [
    ['', /Digite a rede base/],
    ['192.168.10.0', /Falta o prefixo\. Escreva, por exemplo, 192\.168\.10\.0\/24/],
    ['192.168.10.0/33', /vai de \/0 a \/32/],
    ['192.168.10.0/31', /Um \/31 não tem espaço/],
    ['300.1.1.0/24', /300\.1\.1\.0 não é um endereço IPv4 válido/],
    ['192.168.10/24', /não é um endereço IPv4 válido/],
    ['192.168.10.0 255.0.255.0', /os bits 1 precisam vir todos antes/],
    ['192.168.10.0 255.255.255.x', /Não entendi a máscara/],
    ['192.168.10.0/abc', /Depois da barra vem o prefixo/],
    ['rede da empresa', /Não entendi a rede base/]
  ];
  for (const [texto, esperado] of casos) {
    const lido = VLSM.lerRedeBase(texto);
    assert.ok(lido.erro, 'deveria recusar: ' + JSON.stringify(texto));
    assert.match(lido.erro, esperado);
  }
});

test('setores inválidos', () => {
  const erros = (setores) => VLSM.calcular({ redeBase: '192.168.10.0/24', setores: setores }).erros;

  assert.deepEqual(erros([]), ['Adicione pelo menos um setor.']);
  assert.match(erros([setor('A', 10), setor('', 5)])[0], /^Linha 2: falta o nome do setor\.$/);
  assert.match(erros([setor('???', 5)])[0], /use letras ou números/);

  for (const hosts of [0, -1, '2.5', 'abc', '']) {
    assert.match(erros([setor('A', hosts)])[0], /hosts precisa ser um número inteiro maior que zero/, String(hosts));
  }

  assert.match(erros([setor('A', 5, { vlan: 1 })])[0], /VLAN 1 é a padrão/);
  assert.match(erros([setor('A', 5, { vlan: 1003 })])[0], /1002 a 1005 são reservadas/);
  assert.match(erros([setor('A', 5, { vlan: 5000 })])[0], /vai de 2 a 4094/);
  assert.match(erros([setor('A', 5, { vlan: 'dez' })])[0], /precisa ser um número/);

  const repetida = erros([setor('A', 5, { vlan: 10, local: 'Matriz' }), setor('B', 5, { vlan: 10, local: 'matriz' })]);
  assert.match(repetida[0], /A VLAN 10 aparece em A e em B \(local matriz\)/);

  const nomes = erros([setor('Administração', 5), setor('ADMINISTRACAO', 5)]);
  assert.match(nomes[0], /mesmo nome nos comandos \(ADMINISTRACAO\)/);
});

test('mesma VLAN em locais diferentes é permitida', () => {
  const r = VLSM.calcular({
    redeBase: '192.168.10.0/24',
    setores: [setor('Vendas Matriz', 20, { vlan: 10, local: 'Matriz' }), setor('Vendas Filial', 20, { vlan: 10, local: 'Filial' })]
  });
  assert.deepEqual(r.erros, []);
});

test('VLAN da faixa estendida passa com aviso', () => {
  const r = VLSM.calcular({ redeBase: '192.168.10.0/24', setores: [setor('A', 5, { vlan: 2000 })] });
  assert.deepEqual(r.erros, []);
  assert.match(r.avisos[0], /faixa estendida/);
});

test('hosts com separador de milhar', () => {
  assert.equal(VLSM.lerInteiro('1.000'), 1000);
  assert.equal(VLSM.lerInteiro(' 25 '), 25);
  assert.equal(VLSM.lerInteiro('1.00'), null);
  assert.equal(VLSM.lerInteiro(2.5), null);
});

test('nome para os comandos Cisco', () => {
  assert.equal(VLSM.nomeCisco('Administração'), 'ADMINISTRACAO');
  assert.equal(VLSM.nomeCisco('Visitantes Matriz'), 'VISITANTES_MATRIZ');
  assert.equal(VLSM.nomeCisco(' TI / Suporte '), 'TI_SUPORTE');
  assert.equal(VLSM.nomeCisco('Link Matriz-Filial'), 'LINK_MATRIZ_FILIAL');
  const longo = VLSM.nomeCisco('Departamento de Recursos Humanos e Folha');
  assert.ok(longo.length <= 32);
  assert.doesNotMatch(longo, /_$/);
});

test('blocos livres alinhados', () => {
  assert.deepEqual(VLSM.blocosLivres(0, 255).map(cidr), ['0.0.0.0/24']);
  assert.deepEqual(VLSM.blocosLivres(4, 15).map(cidr), ['0.0.0.4/30', '0.0.0.8/29']);
  assert.deepEqual(VLSM.blocosLivres(10, 9), []);
});

test('rede /0 inteira com um link /30', () => {
  const r = VLSM.calcular({ redeBase: '0.0.0.0/0', setores: [setor('Link', 2)] });
  assert.equal(r.subredes[0].rede, '0.0.0.0');
  assert.equal(r.livres.length, 30);
  assert.equal(cidr(r.livres[0]), '0.0.0.4/30');
  assert.equal(cidr(r.livres[29]), '128.0.0.0/1');
  assert.equal(r.livre, 4294967292);
});
