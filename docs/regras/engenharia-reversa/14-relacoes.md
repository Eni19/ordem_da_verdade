# Relações

> **Fonte: autor** (vigente), fornecida em 2026-12-14 na conversa com o autor. O texto original tinha três graus; o autor acrescentou o grau **Conexão** (d10) entre Vínculo e Devoção e explicou os laços negativos (ver "Decisões do autor").

## Resumo para implementação

Uma **relação** é um laço do personagem com outra pessoa. **Invocar** a relação: o jogador descreve o que sente pela pessoa e como isso o ajuda a continuar, e escolhe **um** benefício da lista do grau. **Cada relação pode ser invocada uma vez por missão.**

Os graus acumulam: cada um repete os benefícios do grau de baixo com o seu dado, um passo acima.

| Grau | Dado | Teste ligado à pessoa | Ajudar (além do aumento de passo) | Motivar (gasta uma ação) | Pessoa em perigo |
|---|---|---|---|---|---|
| 1 · Afinidade | d6 | +d6 | +d6 no teste da pessoa | — | — |
| 2 · Vínculo | d8 | +d8 | +d8 | a pessoa recupera 2d4 PD | — |
| 3 · Conexão | d10 | +d10 | +d10 | a pessoa recupera 1d4 + 1d6 PD | — |
| 4 · Devoção | d12 | +d12 | +d12 | a pessoa recupera 2d6 PD | uma ação extra no turno, usada para ajudar a pessoa |

**Laços negativos:** a relação pode ser positiva (amizade, amor, lealdade) ou negativa (rancor, rivalidade, obsessão). A força do laço é uma só: são os mesmos pontos de vínculo e o mesmo grau, e um laço pode virar o outro sem perder força. A ficha não distingue os dois.

## Na ficha hoje

Implementado em 2026-12-14 (`client/src/data/relacoes.ts`, `client/src/utils/relacoes.ts` com teste, `components/RelationsSection.tsx`):

- A seção **Relações** fica no painel de insanidade, no lugar de Fobias e Manias (escondidas por enquanto, `MOSTRAR_FOBIAS_E_MANIAS` em `InsanityPanel.tsx`; os dados continuam na ficha).
- O jogador adiciona uma relação (nome da pessoa), sobe ou desce o grau (Afinidade → Devoção), renomeia e apaga (com confirmação).
- **Usar relação** abre os benefícios do grau. Qualquer escolha gasta o uso da missão.
  - **+dado no meu teste** é o único automático: o dado do grau fica pendente na relação (`dadoPendente`) e entra no próximo teste de perícia ou de arma, junto com os dados do ímpeto. Antes de rolar, "desistir" devolve o uso.
  - **Ajudar**, **Motivar** e **Ação extra** só mostram o efeito num carimbo animado sobre o cartão, para o jogador anunciar na mesa. O Motivar rola os dados de PD e mostra o total; a ficha não mexe na ficha de ninguém.
- Relação usada mostra "Usada nesta missão" e um "liberar" (engano ou decisão do mestre). **Nova missão** (aparece quando alguma relação foi usada) libera todas.
- Fica na ficha no campo `relacoes` (`{ id, nome, grau, usada, dadoPendente? }`), salvo na coluna `extra` do banco, sem migração.
- Ainda **não** entra: o que é um teste "ligado à pessoa" fica com a mesa; a ficha não sabe que tipo de laço é (positivo ou negativo) nem conta os pontos de vínculo.

## Decisões do autor (2026-12-14)

1. **Grau novo "Conexão"** entre Vínculo e Devoção, com o d10. Motivar recupera **1d4 + 1d6 PD**. Sem ação extra (fica só na Devoção).
2. **Laços negativos** seguem o mesmo princípio e os mesmos pontos. Os pontos de vínculo podem ser positivos ou negativos e se convertem um no outro. A ficha não precisa mostrar isso.
3. **Automático só o dado no teste ligado à pessoa.** Ajudar, Motivar e a ação extra são opções com uma animação, para a sessão.
4. As relações entram no painel de insanidade, no lugar de fobias e manias (escondidas por enquanto). O visual será trabalhado depois.

## Decisões provisórias (confirmar com o autor)

- **Quando o uso volta**: botão "Nova missão" na própria seção. Não foi ligado ao "Fim da investigação" do menu do coração porque não está confirmado que missão e investigação são a mesma coisa.
- **Como se ganha ou se sobe de grau**: à mão, pelo jogador (− / +). O texto não diz como os pontos de vínculo são ganhos.

## Texto original

Relações
Você pode recorrer às suas relações com outros personagens para reunir foco ou coragem diante de situações difíceis ou assustadoras. Isso se chama invocar uma relação.
Para invocar uma relação, você deve descrever o que sente por aquela pessoa e como esse sentimento o ajuda a perseverar. Ao fazer isso, você recebe um benefício à sua escolha da lista de benefícios do grau da relação.
Você só pode invocar cada relação uma vez por missão — há um limite para a força que você pode tirar de um sentimento. Assim, os laços pessoais tornam-se escudos contra o horror, mas também recursos preciosos, que não podem ser desperdiçados.

Benefícios por Grau de Relação

Grau 1: Afinidade
Um laço tênue, mas real — alguém que ilumina a sua rotina, mesmo que de forma sutil. A pessoa ainda não é um porto seguro, mas é um ponto de calor em um mundo frio. Dado:
Você pode invocar a relação para:
- Receber +d6 em um teste diretamente relacionado à pessoa.
- Ao fazer uma ação ajudar, fornecer +d6 no teste da pessoa (além do aumento de passo, que é o benefício normal da ação).

Grau 2: Vínculo
Uma união profunda, construída com tempo e presença. A pessoa é um abrigo emocional, um farol que corta a névoa do medo.
Você pode invocar a relação para:
- Receber +d8 em um teste diretamente relacionado à pessoa.
- Ao fazer uma ação ajudar, fornecer +d8 no teste da pessoa (além do aumento de passo, que é o benefício normal da ação).
- Gastar uma ação e motivar a pessoa, fazendo ela recuperar 2d4 PD.

Grau 3: Devoção
Uma ligação absoluta. A pessoa é sua alma gêmea — não necessariamente romântica, mas emocional. É um alguém por quem você desafiaria seus limites, enfrentaria criaturas, iria até o inferno.
Você pode invocar a relação para:
- Receber +d12 em um teste diretamente relacionado à pessoa.
- Ao fazer uma ação ajudar, fornecer +d12 no teste da pessoa (além do aumento de passo, que é o benefício normal da ação).
- Gastar uma ação e motivar a pessoa, fazendo ela recuperar 2d6 PD.
- Se a pessoa estiver em perigo, fazer uma ação extra em seu turno. Esta ação deve ser usada para ajudar a pessoa de alguma forma.

(As quebras de linha do texto colado foram juntadas; a palavra solta "Dado:" no Grau 1 está como veio.)
