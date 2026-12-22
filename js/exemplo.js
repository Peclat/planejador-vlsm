/*
 * Exemplo: as 8 VLANs do meu laboratório de matriz e filial no Packet Tracer
 * (github.com/Peclat/enterprise-network-packet-tracer) mais o link entre os
 * dois roteadores. No laboratório, cada VLAN usa um /24 inteiro; aqui, todos os
 * setores dividem um único 192.168.10.0/24.
 *
 * Nomes das VLANs, trunk na Fa0/1 e DHCP nos dois roteadores são os do
 * laboratório. As quantidades de hosts são simuladas, porque no laboratório
 * há um ou dois PCs por VLAN. O DNS é o SRV-DNS-WEB, que no plano novo fica
 * no segundo IP útil da VLAN 50.
 */
(function (fabrica) {
  'use strict';
  const exemplo = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = exemplo;
  } else {
    globalThis.EXEMPLO = exemplo;
  }
})(function () {
  'use strict';
  return {
    redeBase: '192.168.10.0/24',
    setores: [
      { nome: 'Administração', local: 'Matriz', vlan: 10, hosts: 25, dhcp: true },
      { nome: 'TI', local: 'Matriz', vlan: 20, hosts: 10, dhcp: true },
      { nome: 'Financeiro', local: 'Matriz', vlan: 30, hosts: 12, dhcp: true },
      { nome: 'Visitantes Matriz', local: 'Matriz', vlan: 40, hosts: 50, dhcp: true },
      { nome: 'Servidores', local: 'Matriz', vlan: 50, hosts: 6, dhcp: false },
      { nome: 'Atendimento', local: 'Filial', vlan: 60, hosts: 20, dhcp: true },
      { nome: 'Operacional', local: 'Filial', vlan: 70, hosts: 28, dhcp: true },
      { nome: 'Visitantes Filial', local: 'Filial', vlan: 80, hosts: 20, dhcp: true },
      { nome: 'Link Matriz-Filial', local: '', vlan: '', hosts: 2, dhcp: false }
    ],
    opcoes: { gateway: 'primeiro', somarGateway: false },
    comandos: {
      interfaceRoteador: 'GigabitEthernet0/0',
      portaSwitch: 'FastEthernet0/1',
      dns: '192.168.10.226',
      reservados: 0,
      dhcp: { modo: 'local', ip: '', local: '' }
    }
  };
});
