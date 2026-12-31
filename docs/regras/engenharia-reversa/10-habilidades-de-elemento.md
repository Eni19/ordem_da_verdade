# Habilidades de elemento

> **Fonte: autor** (2026-12-29). Substitui as habilidades de elemento da engenharia reversa, que continuam só no arquivo original da raiz.

## Na ficha hoje

- Os 16 poderes estão em `client/src/data/elementos/`, um arquivo por elemento, com o texto abaixo. "Aprender ritual" (`geral.ts`) veio da engenharia reversa e continua; Resistência elemental saiu, por enquanto, a pedido do autor.
- A escolha é feita em cada marco do NEX, na cena de cartas (`components/nex/RitualPoderes.tsx`), e o poder vira uma carta na área de habilidades. A mecânica entra um elemento por vez: **os quatro estão prontos, sem a Afinidade**. A torre da Causalidade fortuita é montada na mesa; a carta gira o dado, mostra a ordem e registra a queda.
- **Sangue** (`utils/sangue.ts`): cada poder é jogado na frente da própria carta (`CartaSangue`); a fervura é rolada pelo jogador no resultado do teste (`DiceRoller`). Detalhes em `CONTEXT.md`, decisões em `PROJECT.md`.
- **Morte** (`utils/morte.ts`): também na frente da carta (`CartaMorte`); o jogador avisa quando a rodada passa.
- **Conhecimento** (`utils/conhecimento.ts`): na frente da carta (`CartaConhecimento`); a Visão do oculto abre uma tela escura para jogar de olhos fechados (`NoEscuro`).
- **Energia** (`utils/energia.ts`): na frente da carta (`CartaEnergia`); o azar do Afortunado e o crítico do Golpe de sorte acontecem no resultado do teste (`DiceRoller`).
- A afinidade aparece no texto, mas a ficha ainda não sabe qual é a do personagem.
- "Eu já vivi isso" não está na ficha: espera os perfis de afinidade.

## Cuidados para automatizar

- O `id` do poder fica salvo na ficha: o nome pode mudar, o `id` não.
- `custo` e `limite` do catálogo são só para exibir; custos que variam (Espreitar a presa, Causalidade fortuita) estão apenas no texto.
- Regra pura em `client/src/utils/`, com teste, ligada pelo `id`. O que vale só na cena (dados na mesa, torre, presa, dado guardado) deve zerar com a cena.

---

Cada elemento tem quatro habilidades. O trecho de Afinidade vale para quem tem afinidade com o elemento, a partir de 50% de NEX.

## Habilidades

### Sangue

**Arma de sangue.** Gaste 2 PV e molde seu sangue em uma arma (dano RA+2) ou em uma ferramenta (+1 passo no teste), como gazua, gancho ou pé de cabra. *Afinidade:* sem custo, e passa a RA+4 ou +2 passos.

**Sangue fervente.** Com menos da metade dos PV, todo dado seu que cair no valor máximo ferve: role de novo e some. *Afinidade:* ferve mesmo sem estar ferido.

**Sangue vivo.** Seu sangue derramado continua vivo. Sempre que algo ferir você, ponha um d4 na mesa, até três. Você pode gastar uma ação para absorver tudo: role os dados e cure o total. Quando o perigo passa, o sangue seca e os dados somem. Pagar PV por vontade própria não conta. *Afinidade:* os dados viram d6.

**Espreitar a presa.** Escolha uma presa e ponha um d4 na mesa. Quanto mais você a estuda, mais o dado cresce. Ele sobe um passo na primeira vez que você consegue cada uma destas coisas:

- **Sangue:** você a fere.
- **Rastro:** você descobre onde ela se esconde ou por onde passa.
- **Instinto:** você descobre o que ela quer ou o que ela teme.
- **Ponto fraco:** você descobre como feri-la melhor ou o que a detém.

Em um teste contra a presa, role esse dado junto e, se quiser, use o resultado dele no lugar de um dos seus. O primeiro uso em cada cena é grátis, os outros custam 1 PD. Trocar de presa recomeça a caçada. *Afinidade:* o dado começa em d8 e vai até d12.

### Morte

**Escapar da morte.** Uma vez por cena, quando algo ruim for acontecer com você, adie. Ponha um d4 no 4 e baixe 1 por rodada. No zero, acontece. *Afinidade:* pode adiar o de um aliado.

**Potencial aprimorado.** Quando falhar, guarde um dos dados com o valor que saiu. Ele cresce 1 por rodada, até o máximo do dado. Use-o no lugar de um dado de outro teste da mesma cena. *Afinidade:* cresce 2 por rodada.

**Surto temporal.** Uma vez entre interlúdios, faça uma ação de interlúdio agora, em um piscar de olhos. No próximo interlúdio, mesmo que seja em outra missão, você tem uma ação a menos. Descansar e Relaxar contam como condição normal, e Consertar devolve só 1 ponto de armadura. *Afinidade:* pode antecipar as duas ações do interlúdio.

**Dilatação temporal.** O jogador fala bem devagar, arrastando as palavras. Enquanto falar assim, o personagem vê o mundo mais devagar e tem +1 tentativa de defesa da ação defender-se. Além disso, quando o tempo for curto, ele aproveita melhor cada segundo: uma vez por rodada, tem uma tentativa a mais no que estiver fazendo, como outro palpite em um cadeado, outra chance em um hack ou outra perícia para investigar. Não vale para ataques. *Afinidade:* você pode se defender de quantos ataques quiser na rodada, e você pode dar a tentativa a mais a um aliado.

### Conhecimento

**Precognição.** No início da rodada, gaste 1 PD, escolha um atributo e role o dado dele antes de decidir o que fazer. Seu próximo teste com esse atributo na rodada usa aquele valor. Você não é obrigado a fazer um teste que use o atributo. *Afinidade:* escolha dois atributos.

**Visão do oculto.** O jogador fecha os olhos de verdade. Enquanto estiverem fechados, o personagem enxerga no escuro e tem +1d8 em Percepção, e outra pessoa lê os dados para ele. Também vê a aura paranormal das coisas e sente quando há algo paranormal por perto. *Afinidade:* +1d12, e vê através de paredes.

**Sensitivo.** Em um teste contra alguém que você vê, você pode gastar 2 PD e rolar a sua Emoção com a Emoção da pessoa, no lugar de atributo e perícia. *Afinidade:* o dado de Emoção dela sobe um passo para você.

**Expansão de conhecimento.** Como ação de interlúdio, faça uma pergunta ao Outro Lado e role 4d6. Cada número que se repetir traz uma resposta por um sentido:

| Repetiu | O que você recebe |
| --- | --- |
| 6 | Uma cena inteira ligada à resposta |
| 5 | Uma imagem |
| 4 | Sons ou vozes |
| 3 | Uma sensação no corpo |
| 2 | Um cheiro |
| 1 | Um gosto |

Se mais de um número se repetir, você recebe as duas informações. Se um número sair três vezes ou mais, o Outro Lado também pergunta algo, e você responde a verdade. *Afinidade:* role 5d6.

### Energia

**Afortunado.** Uma vez por cena, quando um ser em alcance curto fizer um teste, gaste 1 PD e desafie quem o controla para um jokenpô. Se você vencer, o maior dado dele fica igual ao menor. Se perder, isso acontece com o seu próximo teste. Empate repete. Dados igualados pelo Afortunado não causam crítico. *Afinidade:* uma vez por rodada.

**Golpe de sorte.** Se dois dados seus rolarem o valor máximo em um teste, ele é crítico, mesmo que os valores sejam diferentes. *Afinidade:* quaisquer dados iguais são um sucesso crítico, mesmo abaixo de 6, exceto em falhas críticas.

**Causalidade fortuita.** O acaso protege você das consequências, só para ver até onde você arrisca. Uma vez por cena, ponha um d6 na mesa: é a base da sua torre. Enquanto ela estiver de pé, quando falhar em um teste, você pode desafiar a sorte: gaste 1 PD, que nunca volta, e role 1d6 para saber qual dado empilhar. Se o formato já estiver na torre, role de novo.

| 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- |
| d4 | d6 | d8 | d10 | d12 | d20 |

- **Se a torre aguentar,** você falhou e gastou sua ação, mas por sorte não pagou por isso. Você não perde PV, PD, tentativas nem usos de itens, e recupera o que gastou em habilidades nesse teste. Uma falha crítica vira falha comum.
- **Se cair,** a sorte cobra: a falha é crítica, você paga todos os custos e o efeito acaba.

A torre fica montada até o fim da cena. Se você a derrubar sem querer, o efeito acaba e seu próximo teste é uma falha crítica. Se precisar dos dados, desmonte a torre, anote os formatos e remonte-a antes de empilhar de novo. Não protege contra o dano de ataques. *Afinidade:* você também pode empilhar pela falha de um aliado, que recebe a proteção.

**Número da sorte.** Seu número da sorte começa em 7 em toda sessão. Você pode trocar o valor de um dado de um teste pelo seu número da sorte, e o valor trocado vira o novo número. *Afinidade:* você pode trocar o seu número por valores rolados por qualquer ser na mesma cena.

## Guardada para os perfis de afinidade

**Eu já vivi isso.** No início da sessão, escreva em segredo três previsões, cada uma dizendo quem e o quê. Quando uma acontecer sem que você a provoque, mostre o papel e mude um dado que alguém acabou de rolar para o valor máximo ou para 1. *Afinidade:* escreva cinco.
