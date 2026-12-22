# Planejador de VLSM

Fiz esta página para dividir uma rede IPv4 entre os setores de um laboratório, entender a conta e sair com a configuração do switch e do roteador pronta para colar no Packet Tracer. Para treinar, ela também tem um desafio de VLSM novo todo dia.

**Acesse:** https://peclat.github.io/planejador-vlsm/

**Desafio do dia:** https://peclat.github.io/planejador-vlsm/#desafio

![Tela do planejador com o exemplo da matriz e da filial](imagens/planejador.png)

## O que ela faz

Eu digito a rede base, como `192.168.10.0/24`, e os setores com a quantidade de hosts. A página:

- ordena os setores do maior para o menor e dá a cada um o menor bloco em que ele cabe;
- monta a tabela com rede, máscara, gateway, faixa utilizável, broadcast e a sobra de cada setor;
- desenha uma barra com o espaço que cada setor ocupa no bloco e o que ficou livre, e lista os blocos livres em CIDR para crescer depois;
- compara com a divisão sem VLSM, em que todas as redes teriam o tamanho da maior. No exemplo abaixo, seriam 576 endereços num /24 que só tem 256;
- mostra a conta de cada setor no botão **Passo a passo**;
- gera os comandos Cisco: VLANs e trunk no switch, subinterfaces com `encapsulation dot1Q` no roteador, `ip dhcp excluded-address`, `ip dhcp pool` (com `network`, `default-router` e `dns-server`) e `ip helper-address` quando o DHCP fica em outro equipamento.

Um trecho do que sai para o roteador da filial no exemplo:

```
interface GigabitEthernet0/0.60
 description ATENDIMENTO
 encapsulation dot1Q 60
 ip address 192.168.10.129 255.255.255.224
!
ip dhcp excluded-address 192.168.10.129
!
ip dhcp pool ATENDIMENTO
 network 192.168.10.128 255.255.255.224
 default-router 192.168.10.129
 dns-server 192.168.10.226
```

Cada bloco tem um botão de copiar e já começa com `enable` e `configure terminal`, então é só colar na CLI do equipamento. Embaixo dos blocos, **O que cada comando faz** explica cada linha em uma ou duas frases.

Setores do mesmo local (matriz, filial) ficam juntos nos comandos, com um bloco para cada switch e cada roteador. O DHCP pode ficar no roteador de cada local, no roteador de um local só, com os outros repassando os pedidos por `ip helper-address`, ou num servidor. Para o Server-PT do Packet Tracer, a página monta uma tabela com os campos da aba Services > DHCP.

O botão **Copiar link do plano** guarda tudo no endereço da página, então dá para mandar o plano para outra pessoa.

## A conta passo a passo

O botão **Passo a passo** mostra a conta setor por setor, na ordem em que os blocos são distribuídos. Cada passo mostra:

- quantos endereços o setor precisa e a menor potência de 2 em que eles cabem;
- o prefixo e onde o bloco começa;
- a faixa utilizável, o gateway, o broadcast e a sobra;
- a máscara, a rede e o broadcast em binário, com os bits de host destacados.

A barra e a tabela acompanham: o setor do passo fica marcado e o que ainda não foi distribuído fica apagado. Dá para avançar pelas setas do teclado, clicar num bloco da barra para ir direto ao passo dele ou usar **Reproduzir**. O último passo mostra o que sobrou e quanto a mesma rede gastaria sem VLSM.

![Passo a passo no setor Administração, com a conta, o binário e o bloco marcado na barra](imagens/passo-a-passo.png)

No fim da página, **Como a conta funciona** resume o método em quatro passos e traz uma tabela de consulta de /20 a /30 com a máscara, os endereços, os utilizáveis e o salto entre uma rede e a próxima.

## Desafio do dia

Na aba **Desafio do dia** aparecem uma rede base e 5 ou 6 setores, e eu respondo com a rede e o prefixo de cada um. O exercício muda à meia-noite e é o mesmo para todo mundo naquele dia, então dá para comparar o tempo com quem estuda junto.

- O cronômetro começa quando clico em **Começar**.
- A correção aceita qualquer distribuição válida, não só a ordem do maior para o menor. Cada erro vem com o motivo: bloco pequeno demais, bloco maior que o necessário, endereço que não é o começo de um bloco, rede fora da base ou sobreposta a outro setor.
- **Ver a conta passo a passo** abre o mesmo exercício no planejador, já com a explicação.
- O histórico (desafios feitos, sequência de dias e melhor tempo) fica salvo só no navegador.
- **Treinar mais** gera exercícios novos em três níveis: fácil (3 ou 4 setores num /24), médio (5 ou 6) e difícil (6 a 8 setores num /23 ou /22). Cada treino tem um link próprio, então dá para mandar o mesmo exercício para outra pessoa.

O resultado sai num texto curto para colar no WhatsApp ou no LinkedIn, com um quadrado por setor (cheio quando acertei, vazado quando errei) e o link do mesmo desafio:

```
Desafio VLSM #1 · 22/12/2026
5/6 sub-redes certas em 3:12
■■□■■■
Tente também: https://peclat.github.io/planejador-vlsm/#desafio=2026-12-22
```

![Desafio do dia corrigido: cinco respostas certas, uma delas fora da ordem do maior para o menor, e uma errada com o motivo](imagens/desafio.png)

## O exemplo

O botão **Carregar exemplo** usa a rede do meu laboratório de matriz e filial no Packet Tracer ([enterprise-network-packet-tracer](https://github.com/Peclat/enterprise-network-packet-tracer)): as mesmas 8 VLANs, o trunk na Fa0/1 e o DHCP nos dois roteadores. No laboratório, cada VLAN ficou com uma /24 inteira, 254 endereços para um ou dois PCs. Aqui eu dei uma quantidade de hosts para cada setor e coloquei tudo, mais o link entre os roteadores, num único `192.168.10.0/24`. Ainda sobram 20 endereços.

| Setor | Hosts | Rede |
|---|---:|---|
| Visitante Matriz | 50 | 192.168.10.0/26 |
| Operacional | 28 | 192.168.10.64/27 |
| Administração | 25 | 192.168.10.96/27 |
| Atendimento | 20 | 192.168.10.128/27 |
| Visitantes Filial | 20 | 192.168.10.160/27 |
| Financeiro | 12 | 192.168.10.192/28 |
| TI | 10 | 192.168.10.208/28 |
| Servidores | 6 | 192.168.10.224/29 |
| Link Matriz-Filial | 2 | 192.168.10.232/30 |

## Como a conta é feita

1. Para cada setor, o bloco é a menor potência de 2 que comporta os hosts mais o endereço de rede e o de broadcast. 50 hosts pedem 52 endereços, então o bloco é de 64, um /26.
2. Os setores são ordenados do maior para o menor. No empate, vale a ordem digitada.
3. Cada setor recebe o próximo bloco livre. Como os tamanhos vêm em ordem decrescente, todo bloco começa alinhado e não fica buraco entre eles.
4. O gateway fica no primeiro IP útil, e dá para trocar para o último. Se o número de hosts não conta o roteador, marque **Somar o gateway aos hosts**. Um setor com 2 hosts e sem VLAN conta como link ponto a ponto e não ganha esse endereço a mais.

Quando os setores não cabem, a página diz quantos endereços faltam e qual prefixo resolveria.

## Rodar no computador

Não tem instalação nem build. Baixe o repositório e abra o `index.html` no navegador. Funciona sem internet.

Os testes usam o `node:test`, do Node 18 em diante:

```
npm test
```

Os valores esperados nos testes do cálculo foram calculados à mão, inclusive o exemplo inteiro e os comandos gerados para ele. Os testes do desafio geram 400 exercícios de cada nível e um ano de desafios do dia e conferem que todos têm solução, além de cada motivo de erro da correção.

## Arquivos

```
index.html           página
css/estilo.css       visual, com modo claro e escuro
js/vlsm.js           cálculo das sub-redes
js/comandos.js       comandos Cisco
js/exemplo.js        rede de exemplo (matriz e filial)
js/explicacao.js     textos do passo a passo e da comparação sem VLSM
js/desafio.js        exercícios, correção e histórico do desafio
js/tela-desafio.js   tela do desafio
js/app.js            formulário, tabela, barra, passo a passo e comandos
imagens/             capturas do README e a imagem de prévia dos links
tests/               testes com node:test
```

## Licença

MIT
