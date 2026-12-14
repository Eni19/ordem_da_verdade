# Relações

> **Fonte: autor** (vigente), fornecida em 2026-12-14 na conversa com o autor. O texto original tinha três graus; o autor acrescentou o grau **Conexão** (d10) entre Vínculo e Devoção e explicou os laços negativos (ver "Decisões do autor").

## Resumo para implementação

Uma **relação** é um laço do personagem com outra pessoa. **Invocar** a relação: o jogador descreve o que sente pela pessoa e como isso o ajuda a continuar, e escolhe **um** benefício da lista do grau. Pelo texto, cada relação pode ser invocada uma vez por missão, mas **a ficha não conta isso** (decisão do autor: fica com a mesa).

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

- As **Relações** são uma "aba" do quadro de perícias: o botão **Relações** fica no espaço vazio da 2ª coluna (que tem uma perícia a menos; no celular, no fim da lista), é uma faixa com a arte das relações (duas mãos se apontando, ligadas pelo fio na cor do tema) e "Relações" em Bebas, o que o separa das linhas de perícia, e mostra os dados guardados ("+d12"). Ela ocupa o mesmo espaço das perícias, **sem rolar e sem mudar o tamanho do quadro**, e tem uma seta para voltar; não há abas em cima. Nas cores da ficha (vermelho; roxo no Pavor), reto como o resto do quadro: "Relações" com glitch, nomes em Bebas, o tipo do laço em Cinzel.
- **Quadro de 12 vagas numeradas** (`RELACAO_LIMITE`) que divide a altura inteira da aba: como as perícias, duas colunas de 6 a partir de lg (a 1ª enche antes); uma coluna de 12 no celular. A primeira vaga livre diz "+ novo laço" e vira o campo do nome; as outras livres só mostram o número. No limite, "novo laço" fica apagado.
- **Cada laço é uma vaga**: número · nome (editável no lugar) com o que o grau dá embaixo ("+d12 · motivar d6+d6 · ação extra"; some nas colunas estreitas) · **tipo do laço** em destaque (Afinidade… Devoção, com mais brilho a cada grau e glitch na Devoção) com os **4 slots do grau** embaixo (tocar num slot põe o laço naquele grau) e o dado pequeno ao lado · botão **usar** (no formato do Rolar).
- **Usar** abre os efeitos do laço no mesmo espaço da lista, por cima dela (nome e tipo no topo, um × para fechar): os efeitos do grau em caixas retas (título em Bebas, dado em Cinzel, legenda mono; duas colunas a partir de lg) e "apagar laço" (toque duas vezes).
  - "Usar" abre o menu do laço, no molde do menu do coração da insanidade: as mãos se aproximam, o fio acende e os efeitos entram embaixo, cada um com uma legenda direta ("soma 1d8 no seu próximo teste", "soma 1d8 no seu teste de ajuda", "Ana recupera determinação", "ganha uma ação extra para ajudar Ana").
  - **Meu teste** é o único automático: o dado do grau fica guardado na relação (`dadoPendente`; invocar de novo só troca o dado) e entra no próximo teste de perícia ou de arma, junto com os dados do ímpeto. Enquanto isso o botão mostra o dado pulsando, e os efeitos têm "desistir".
  - **Ajudar**, **Motivar** e **Ação extra** viram um carimbo com glitch, para o jogador anunciar na mesa; depois a aba volta sozinha às perícias (o mesmo vale para Meu teste). O Motivar rola os dados de PD e mostra o total; a ficha não mexe na ficha de ninguém.
- **Sem contagem de usos** (decisão do autor, 2026-12-14): não há "usada", "liberar" nem "nova missão".
- Fica na ficha no campo `relacoes` (`{ id, nome, grau, dadoPendente? }`), salvo na coluna `extra` do banco, sem migração. O `usada` da primeira versão é descartado ao carregar.
- Ainda **não** entra: o que é um teste "ligado à pessoa" fica com a mesa; a ficha não sabe que tipo de laço é (positivo ou negativo) nem conta os pontos de vínculo.

## Decisões do autor (2026-12-14)

1. **Grau novo "Conexão"** entre Vínculo e Devoção, com o d10. Motivar recupera **1d4 + 1d6 PD**. Sem ação extra (fica só na Devoção).
2. **Laços negativos** seguem o mesmo princípio e os mesmos pontos. Os pontos de vínculo podem ser positivos ou negativos e se convertem um no outro. A ficha não precisa mostrar isso.
3. **Automático só o dado no teste ligado à pessoa.** Ajudar, Motivar e a ação extra são opções com uma animação, para a sessão.
4. As relações ficam numa aba do quadro de perícias, aberta pelo botão no espaço vazio da 2ª coluna e fechada por um botão de voltar (sem abas em cima), nas cores da ficha e sem inclinações, em duas colunas de até 6 laços, sem rolar nem mudar o tamanho do quadro, com nome, tipo do laço (slots do grau) e botão na mesma linha. Fobias e manias voltaram ao painel de insanidade.
5. **A ficha não conta o uso por missão**: não há marca de usada nem botão de nova missão.

## Decisões provisórias (confirmar com o autor)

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
