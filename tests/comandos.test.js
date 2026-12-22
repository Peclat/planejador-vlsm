// Testes da configuração Cisco gerada a partir do plano.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const VLSM = require('../js/vlsm.js');
const Comandos = require('../js/comandos.js');

function plano(setores, opcoes) {
  const r = VLSM.calcular({ redeBase: '192.168.10.0/24', setores: setores, opcoes: opcoes });
  assert.deepEqual(r.erros, []);
  return r;
}

const DOIS_SETORES = [
  { nome: 'Vendas', local: '', vlan: 10, hosts: 50, dhcp: true },
  { nome: 'TI', local: '', vlan: 20, hosts: 10, dhcp: true }
];

test('roteador e switch de um local só, com DHCP no roteador', () => {
  const c = Comandos.gerar(plano(DOIS_SETORES), { dns: '8.8.8.8' });
  assert.deepEqual(c.erros, []);
  assert.equal(c.grupos.length, 1);
  assert.equal(c.grupos[0].local, '');

  assert.equal(c.grupos[0].roteador, [
    'enable',
    'configure terminal',
    '!',
    'interface GigabitEthernet0/0',
    ' no shutdown',
    '!',
    'interface GigabitEthernet0/0.10',
    ' description VENDAS',
    ' encapsulation dot1Q 10',
    ' ip address 192.168.10.1 255.255.255.192',
    '!',
    'interface GigabitEthernet0/0.20',
    ' description TI',
    ' encapsulation dot1Q 20',
    ' ip address 192.168.10.65 255.255.255.240',
    '!',
    'ip dhcp excluded-address 192.168.10.1',
    'ip dhcp excluded-address 192.168.10.65',
    '!',
    'ip dhcp pool VENDAS',
    ' network 192.168.10.0 255.255.255.192',
    ' default-router 192.168.10.1',
    ' dns-server 8.8.8.8',
    '!',
    'ip dhcp pool TI',
    ' network 192.168.10.64 255.255.255.240',
    ' default-router 192.168.10.65',
    ' dns-server 8.8.8.8',
    '!',
    'end',
    'write memory'
  ].join('\n'));

  assert.equal(c.grupos[0].switch, [
    'enable',
    'configure terminal',
    '!',
    'vlan 10',
    ' name VENDAS',
    'vlan 20',
    ' name TI',
    '!',
    'interface GigabitEthernet0/1',
    ' switchport mode trunk',
    ' switchport trunk allowed vlan 10,20',
    '!',
    'end',
    'write memory'
  ].join('\n'));

  assert.equal(c.servidor, null);
  assert.deepEqual(c.notas, []);
});

test('sem DNS, o pool sai sem dns-server', () => {
  const c = Comandos.gerar(plano(DOIS_SETORES), { dns: '' });
  assert.doesNotMatch(c.grupos[0].roteador, /dns-server/);
});

test('interfaces escolhidas pelo usuário', () => {
  const c = Comandos.gerar(plano(DOIS_SETORES), { interfaceRoteador: 'GigabitEthernet0/0/1', portaSwitch: 'FastEthernet0/24' });
  assert.match(c.grupos[0].roteador, /^interface GigabitEthernet0\/0\/1\.10$/m);
  assert.match(c.grupos[0].switch, /^interface FastEthernet0\/24$/m);
});

test('IPs reservados no início da rede saem do DHCP', () => {
  const c = Comandos.gerar(plano(DOIS_SETORES), { reservados: 10 });
  assert.match(c.grupos[0].roteador, /^ip dhcp excluded-address 192\.168\.10\.1 192\.168\.10\.10$/m);
  assert.match(c.grupos[0].roteador, /^ip dhcp excluded-address 192\.168\.10\.65 192\.168\.10\.74$/m);
});

test('gateway no último IP: exclui a reserva e o gateway separados', () => {
  const p = plano(DOIS_SETORES, { gateway: 'ultimo' });
  const vendas = p.subredes[0];
  const faixas = Comandos.faixasExcluidas(vendas, 10).map((f) => f.map(VLSM.numeroParaIp));
  assert.deepEqual(faixas, [['192.168.10.1', '192.168.10.10'], ['192.168.10.62', '192.168.10.62']]);
  assert.deepEqual(Comandos.pool(vendas, 10).inicio, '192.168.10.11');
  assert.equal(Comandos.pool(vendas, 10).quantidade, 51);

  const c = Comandos.gerar(p, { reservados: 10 });
  assert.match(c.grupos[0].roteador, /^ip dhcp excluded-address 192\.168\.10\.62$/m);
  assert.match(c.grupos[0].roteador, /^ ip address 192\.168\.10\.62 255\.255\.255\.192$/m);
  assert.match(c.grupos[0].roteador, /^ default-router 192\.168\.10\.62$/m);
});

test('pool sem reserva começa logo depois do gateway', () => {
  const vendas = plano(DOIS_SETORES).subredes[0];
  const p = Comandos.pool(vendas, 0);
  assert.equal(p.inicio, '192.168.10.2');
  assert.equal(p.quantidade, 61);
});

test('reserva maior que a sub-rede gera aviso', () => {
  const c = Comandos.gerar(plano(DOIS_SETORES), { reservados: 20 });
  assert.deepEqual(c.avisos, ['Em TI, os IPs reservados ocupam a sub-rede inteira e o DHCP fica sem endereço para entregar.']);
});

test('setor sem DHCP não ganha pool nem exclusão', () => {
  const c = Comandos.gerar(plano([
    { nome: 'Vendas', local: '', vlan: 10, hosts: 50, dhcp: true },
    { nome: 'Servidores', local: '', vlan: 50, hosts: 6, dhcp: false }
  ]), {});
  assert.match(c.grupos[0].roteador, /^interface GigabitEthernet0\/0\.50$/m);
  assert.doesNotMatch(c.grupos[0].roteador, /pool SERVIDORES/);
  assert.equal((c.grupos[0].roteador.match(/excluded-address/g) || []).length, 1);
});

test('servidor DHCP: helper em todas as subinterfaces, menos na rede do servidor', () => {
  const p = plano([
    { nome: 'Vendas', local: '', vlan: 10, hosts: 50, dhcp: true },
    { nome: 'TI', local: '', vlan: 20, hosts: 10, dhcp: true }
  ]);
  // 192.168.10.70 fica dentro da rede de TI (192.168.10.64/28).
  const c = Comandos.gerar(p, { dns: '8.8.8.8', dhcp: { modo: 'servidor', ip: '192.168.10.70' } });
  assert.deepEqual(c.erros, []);
  const roteador = c.grupos[0].roteador;
  assert.match(roteador, /dot1Q 10\n ip address 192\.168\.10\.1 255\.255\.255\.192\n ip helper-address 192\.168\.10\.70\n/);
  assert.match(roteador, /dot1Q 20\n ip address 192\.168\.10\.65 255\.255\.255\.240\n!/);
  assert.doesNotMatch(roteador, /ip dhcp pool/);

  assert.match(c.servidor.texto, /^ip dhcp pool VENDAS$/m);
  assert.match(c.servidor.texto, /^ip dhcp pool TI$/m);
  assert.deepEqual(c.servidor.tabela[0], {
    pool: 'VENDAS', gateway: '192.168.10.1', dns: '8.8.8.8', inicio: '192.168.10.2', mascara: '255.255.255.192', maximo: 61
  });
  assert.deepEqual(c.notas, ['O ip helper-address só funciona se os roteadores tiverem rota até 192.168.10.70 (estática ou OSPF).']);
});

test('setor sem VLAN aparece à parte e, com relay, ganha nota', () => {
  const p = plano([
    { nome: 'Vendas', local: '', vlan: 10, hosts: 50, dhcp: true },
    { nome: 'Laboratório', local: '', vlan: '', hosts: 20, dhcp: true },
    { nome: 'Link WAN', local: '', vlan: '', hosts: 2, dhcp: false }
  ]);
  const c = Comandos.gerar(p, { dhcp: { modo: 'servidor', ip: '10.0.0.10' } });
  assert.deepEqual(c.semVlan.map((s) => s.nome + ' ' + s.rede), ['Laboratório 192.168.10.64/27', 'Link WAN 192.168.10.96/30']);
  assert.equal(c.notas[0], 'Laboratório não tem VLAN: ponha o ip helper-address 10.0.0.10 na interface do roteador que atende essa rede.');
  assert.doesNotMatch(c.grupos[0].roteador, /interface GigabitEthernet0\/0\.\s/);
});

test('opções inválidas viram erro', () => {
  const p = plano(DOIS_SETORES);
  assert.match(Comandos.gerar(p, { interfaceRoteador: 'Gig 0/x' }).erros[0], /Interface do roteador inválida/);
  assert.match(Comandos.gerar(p, { portaSwitch: '' }).erros[0], /Porta do switch inválida/);
  assert.match(Comandos.gerar(p, { dns: '8.8.8' }).erros[0], /O DNS 8\.8\.8 não é um endereço IPv4 válido/);
  assert.match(Comandos.gerar(p, { reservados: 'dez' }).erros[0], /quantidade de IPs fixos/);
  assert.match(Comandos.gerar(p, { dhcp: { modo: 'servidor', ip: '' } }).erros[0], /IP do servidor DHCP/);
  assert.match(Comandos.gerar(p, { dhcp: { modo: 'central', ip: '10.0.0.1', local: 'Matriz' } }).erros[0], /local do roteador central/);
});

test('cada parte dos comandos tem uma explicação, e as partes refazem o bloco', () => {
  const EXEMPLO = require('../js/exemplo.js');
  const modos = [
    EXEMPLO.comandos,
    Object.assign({}, EXEMPLO.comandos, { reservados: 3, dhcp: { modo: 'central', ip: '192.168.10.249', local: 'Matriz' } }),
    Object.assign({}, EXEMPLO.comandos, { dhcp: { modo: 'servidor', ip: '192.168.10.226' } })
  ];
  for (const opcoes of modos) {
    const c = Comandos.gerar(VLSM.calcular(EXEMPLO), opcoes);
    assert.deepEqual(c.erros, []);
    const blocos = [];
    for (const g of c.grupos) blocos.push(g.switch, g.roteador);
    if (c.servidor) blocos.push(c.servidor.texto);
    for (const texto of blocos.filter(Boolean)) {
      const partes = Comandos.explicarBloco(texto);
      assert.equal(partes.map((p) => p.linhas.join('\n')).join('\n!\n'), texto);
      for (const p of partes) {
        assert.notEqual(p.tipo, 'outro', 'parte sem explicação: ' + p.linhas[0]);
        assert.doesNotMatch(p.texto, /[\u2013\u2014]/);
      }
      assert.equal(partes[0].tipo, 'entrada');
      assert.equal(partes[partes.length - 1].tipo, 'saida');
    }
  }
});

test('explicação dos comandos usa os números do plano', () => {
  const c = Comandos.gerar(plano(DOIS_SETORES), { dns: '8.8.8.8', reservados: 2 });
  const sw = Comandos.explicarBloco(c.grupos[0].switch);
  assert.deepEqual(sw.map((p) => p.tipo), ['entrada', 'vlans', 'trunk', 'saida']);
  assert.match(sw[1].texto, /^Cria as VLANs 10 e 20 /);
  assert.match(sw[2].texto, /GigabitEthernet0\/1, a porta que vai para o roteador.*só as VLANs 10 e 20\.$/);

  const rt = Comandos.explicarBloco(c.grupos[0].roteador);
  assert.deepEqual(rt.map((p) => p.tipo), ['entrada', 'fisica', 'subinterface', 'subinterface', 'exclusoes', 'pool', 'pool', 'saida']);
  assert.match(rt[2].texto, /^Cria a subinterface GigabitEthernet0\/0\.10, a do setor VENDAS\. .*VLAN 10 e responde no IP 192\.168\.10\.1,/);
  assert.equal(rt[3].texto, 'A mesma coisa para TI: VLAN 20, gateway 192.168.10.65.');
  assert.match(rt[4].texto, /o gateway de cada rede e os IPs fixos do começo de cada uma/);
  assert.match(rt[5].texto, /^Cria o pool VENDAS: os IPs de 192\.168\.10\.0\/26 .* o gateway 192\.168\.10\.1 e o DNS 8\.8\.8\.8\.$/);
  assert.equal(rt[6].texto, 'A mesma coisa para TI: rede 192.168.10.64/28, gateway 192.168.10.65.');
});
