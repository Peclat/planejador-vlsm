// O exemplo da matriz e da filial: plano e comandos conferidos à mão.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const VLSM = require('../js/vlsm.js');
const Comandos = require('../js/comandos.js');
const EXEMPLO = require('../js/exemplo.js');

function calcularExemplo() {
  const r = VLSM.calcular(EXEMPLO);
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.avisos, []);
  return r;
}

test('os 9 setores cabem em 192.168.10.0/24', () => {
  const r = calcularExemplo();
  const tabela = r.subredes.map((s) => [s.nome, s.vlan, s.local, s.rede + '/' + s.prefixo, s.gateway, s.broadcast, s.sobra]);
  assert.deepEqual(tabela, [
    ['Visitantes Matriz', 40, 'Matriz', '192.168.10.0/26', '192.168.10.1', '192.168.10.63', 12],
    ['Operacional', 70, 'Filial', '192.168.10.64/27', '192.168.10.65', '192.168.10.95', 2],
    ['Administração', 10, 'Matriz', '192.168.10.96/27', '192.168.10.97', '192.168.10.127', 5],
    ['Atendimento', 60, 'Filial', '192.168.10.128/27', '192.168.10.129', '192.168.10.159', 10],
    ['Visitantes Filial', 80, 'Filial', '192.168.10.160/27', '192.168.10.161', '192.168.10.191', 10],
    ['Financeiro', 30, 'Matriz', '192.168.10.192/28', '192.168.10.193', '192.168.10.207', 2],
    ['TI', 20, 'Matriz', '192.168.10.208/28', '192.168.10.209', '192.168.10.223', 4],
    ['Servidores', 50, 'Matriz', '192.168.10.224/29', '192.168.10.225', '192.168.10.231', 0],
    ['Link Matriz-Filial', null, '', '192.168.10.232/30', '192.168.10.233', '192.168.10.235', 0]
  ]);
  assert.equal(r.usados, 236);
  assert.equal(r.livre, 20);
  assert.deepEqual(r.livres.map((b) => b.rede + '/' + b.prefixo), ['192.168.10.236/30', '192.168.10.240/28']);
});

test('o DNS do exemplo fica na rede de servidores', () => {
  const r = calcularExemplo();
  const servidores = r.subredes.find((s) => s.nome === 'Servidores');
  assert.ok(VLSM.contem(servidores, VLSM.ipParaNumero(EXEMPLO.comandos.dns)));
  assert.notEqual(EXEMPLO.comandos.dns, servidores.gateway);
});

test('comandos da matriz e da filial, com DHCP em cada roteador', () => {
  const c = Comandos.gerar(calcularExemplo(), EXEMPLO.comandos);
  assert.deepEqual(c.erros, []);
  assert.deepEqual(c.grupos.map((g) => g.local), ['Matriz', 'Filial']);

  const [matriz, filial] = c.grupos;
  assert.equal(matriz.switch, [
    'enable',
    'configure terminal',
    '!',
    'vlan 10',
    ' name ADMINISTRACAO',
    'vlan 20',
    ' name TI',
    'vlan 30',
    ' name FINANCEIRO',
    'vlan 40',
    ' name VISITANTES_MATRIZ',
    'vlan 50',
    ' name SERVIDORES',
    '!',
    'interface FastEthernet0/1',
    ' switchport mode trunk',
    ' switchport trunk allowed vlan 10,20,30,40,50',
    '!',
    'end',
    'write memory'
  ].join('\n'));

  assert.equal(filial.roteador, [
    'enable',
    'configure terminal',
    '!',
    'interface GigabitEthernet0/0',
    ' no shutdown',
    '!',
    'interface GigabitEthernet0/0.60',
    ' description ATENDIMENTO',
    ' encapsulation dot1Q 60',
    ' ip address 192.168.10.129 255.255.255.224',
    '!',
    'interface GigabitEthernet0/0.70',
    ' description OPERACIONAL',
    ' encapsulation dot1Q 70',
    ' ip address 192.168.10.65 255.255.255.224',
    '!',
    'interface GigabitEthernet0/0.80',
    ' description VISITANTES_FILIAL',
    ' encapsulation dot1Q 80',
    ' ip address 192.168.10.161 255.255.255.224',
    '!',
    'ip dhcp excluded-address 192.168.10.129',
    'ip dhcp excluded-address 192.168.10.65',
    'ip dhcp excluded-address 192.168.10.161',
    '!',
    'ip dhcp pool ATENDIMENTO',
    ' network 192.168.10.128 255.255.255.224',
    ' default-router 192.168.10.129',
    ' dns-server 192.168.10.226',
    '!',
    'ip dhcp pool OPERACIONAL',
    ' network 192.168.10.64 255.255.255.224',
    ' default-router 192.168.10.65',
    ' dns-server 192.168.10.226',
    '!',
    'ip dhcp pool VISITANTES_FILIAL',
    ' network 192.168.10.160 255.255.255.224',
    ' default-router 192.168.10.161',
    ' dns-server 192.168.10.226',
    '!',
    'end',
    'write memory'
  ].join('\n'));

  // Servidores tem IP fixo: subinterface sim, pool não.
  assert.match(matriz.roteador, /^interface GigabitEthernet0\/0\.50\n description SERVIDORES\n encapsulation dot1Q 50\n ip address 192\.168\.10\.225 255\.255\.255\.248$/m);
  assert.doesNotMatch(matriz.roteador, /pool SERVIDORES/);
  assert.equal((matriz.roteador.match(/^ip dhcp pool /gm) || []).length, 4);
  assert.doesNotMatch(matriz.roteador + filial.roteador, /helper-address/);

  assert.deepEqual(c.semVlan, [{
    nome: 'Link Matriz-Filial', rede: '192.168.10.232/30', primeiro: '192.168.10.233', ultimo: '192.168.10.234', mascara: '255.255.255.252'
  }]);
});

test('DHCP central na matriz: a filial usa ip helper-address', () => {
  const opcoes = Object.assign({}, EXEMPLO.comandos, { dhcp: { modo: 'central', local: 'Matriz', ip: '192.168.10.233' } });
  const c = Comandos.gerar(calcularExemplo(), opcoes);
  assert.deepEqual(c.erros, []);
  const [matriz, filial] = c.grupos;

  assert.equal((filial.roteador.match(/^ ip helper-address 192\.168\.10\.233$/gm) || []).length, 3);
  assert.doesNotMatch(filial.roteador, /ip dhcp/);
  assert.doesNotMatch(matriz.roteador, /helper-address/);
  assert.equal((matriz.roteador.match(/^ip dhcp pool /gm) || []).length, 7);
  assert.match(matriz.roteador, /^ip dhcp pool VISITANTES_FILIAL\n network 192\.168\.10\.160 255\.255\.255\.224\n default-router 192\.168\.10\.161$/m);
  assert.deepEqual(c.notas, ['O ip helper-address só funciona se os roteadores tiverem rota até 192.168.10.233 (estática ou OSPF).']);
});

test('DHCP num servidor: tabela para o Server-PT', () => {
  const opcoes = Object.assign({}, EXEMPLO.comandos, { dhcp: { modo: 'servidor', ip: '192.168.10.226' } });
  const c = Comandos.gerar(calcularExemplo(), opcoes);
  assert.deepEqual(c.erros, []);
  const helpers = c.grupos.map((g) => (g.roteador.match(/helper-address/g) || []).length);
  assert.deepEqual(helpers, [4, 3]);
  assert.equal(c.servidor.tabela.length, 7);
  assert.deepEqual(c.servidor.tabela[0], {
    pool: 'ADMINISTRACAO', gateway: '192.168.10.97', dns: '192.168.10.226', inicio: '192.168.10.98', mascara: '255.255.255.224', maximo: 29
  });
});
