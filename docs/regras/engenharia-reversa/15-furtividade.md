# Cenas de furtividade

> Fonte: **autor** (vale sobre as outras). Texto de 2026-12-15.

## Na ficha hoje

- **Nova cena** (quadro da vitalidade) escolhe entre investigação, combate, furtividade e perseguição. A furtividade e a perseguição ([16-perseguicao](16-perseguicao.md)) têm mecânica; as outras marcam o tipo. Durante a cena, o botão traz o nome dela e serve para encerrar (com confirmação, se houver dados a perder) ou começar outra. Toda cena nova zera ímpeto, marcadores, pavor e aumentos de atributo, como antes.
- A furtividade divide o quadro das perícias (`components/StealthPanel.tsx`, regra em `utils/cena.ts`): um terço à esquerda em telas largas; acima das perícias abaixo de 1280px. No meio, a imagem de referência do autor viva em three.js (`components/SceneArt.tsx` + `sceneArtGl.ts`): uma figura encolhida numa boca aberta, com um rato em linha vermelha em volta. O rato é o esconderijo (cada dado perdido apaga um trecho, do rabo para o focinho) e a boca é o perigo (fecha aos poucos; descoberto, grita). Os dados ficam dos dois lados.
- **Teste de esconderijo**: o jogador rola a perícia na lista ao lado (o painel lembra que o comum é Furtividade); o primeiro teste de perícia depois que a cena começa serve, seja qual for. Cada dado (inclusive os bônus) vira um dado de esconderijo; dado anulado pelo Pavor não entra. No crítico, a ficha rola sozinha mais um dado do maior tipo do teste.
- **Busca dos perseguidores**: ninguém digita o valor. O jogador toca no dado achado: **todos os iguais** ficam marcados e só saem quando ele confirma. Um aviso diz quantos saíram, com "desfazer".
- **Tocar na boca** abre as ações. Esconder-se e Distrair **esperam a perícia** (pedido do autor): o jogador rola qualquer uma na lista, com o atributo que quiser, e ela é o teste. O painel só lembra a da regra (Furtividade ou Enganação) e mostra o total; a ficha **não compara com a DT** (pedido do autor: isso é visto na cena), o jogador diz se deu certo e escolhe o dado. Chamar atenção tira dois dados; Ação chamativa, um. Receber um dado: o jogador escolhe só o tipo (d4 a d12) e a ficha rola o valor.
- **Encerrar a cena** fica no fim do menu de ações (e embaixo do teste inicial), com confirmação. O X do topo só fecha o menu aberto.
- **Descoberto**: a ficha só avisa. O 1d6 de dano no fim da rodada fica com a mesa (pedido do autor), assim como as rodadas e fases.

## Texto do autor

Cenas de furtividade representam situações em que os personagens precisam atravessar um ambiente sem serem percebidos por criaturas ou inimigos. Essas cenas são conduzidas em rodadas, divididas em duas fases: **fase dos personagens** e **fase dos perseguidores**.

### Preparação: Dados de Esconderijo

No início da cena, cada personagem realiza um **teste de esconderijo**. Por padrão, este é um teste de Furtividade, mas o mestre pode permitir outra perícia conforme a abordagem descrita pelo jogador.

- Avançar pelos galhos das árvores: Acrobacia.
- Arrastar-se pelo chão: Vigor.
- Camuflar-se na vegetação: Sobrevivência.

Após rolar os dados, não some seus resultados. Em vez disso, mantenha cada dado separado, preservando seu valor individual. Esses serão os **dados de esconderijo** do personagem.

Enquanto possuir pelo menos um dado de esconderijo, o personagem permanece escondido. Caso perca todos, será descoberto pelos perseguidores.

**Modificadores.** Ideias especialmente boas ou ruins podem fornecer um aumento ou uma redução de passo no teste, a critério do mestre.

**Sucesso crítico.** Em caso de sucesso crítico no teste inicial, role um dado adicional de mesmo tipo que um dos dados utilizados no teste e adicione-o aos seus dados de esconderijo.

### Estrutura da Cena

Cada rodada é dividida em duas fases:

**1. Fase dos Personagens.** Cada personagem pode avançar pelo ambiente, realizar uma ação especial de furtividade ou executar qualquer outra ação, como utilizar uma habilidade ou item.

**2. Fase dos Perseguidores.** Os perseguidores procuram os personagens. O mestre rola um dado ou conjunto de dados, conforme a ação determinada para aquela rodada, e compara os resultados com os dados de esconderijo dos personagens.

Quando um perseguidor procura personagens, todos os dados de esconderijo que apresentarem um dos valores rolados são descartados. Se o perseguidor rolar mais de um dado, cada resultado é considerado individualmente: todos os dados de esconderijo correspondentes a qualquer um dos resultados são descartados.

Um personagem que perder todos os seus dados de esconderijo é descoberto.

### Ações Especiais de Furtividade

**Esconder-se.** Você se concentra em melhorar seu esconderijo, sem avançar nesta rodada. Faça um teste de Furtividade (DT 7). Se passar, transforme um dos dados rolados nesse teste em um dado de esconderijo. Cada vez que utilizar esta ação na mesma cena, sua DT aumenta em +3 (DT 10 na segunda utilização, DT 13 na terceira e assim por diante).

**Distrair.** Você tenta desviar a atenção dos perseguidores, por exemplo, arremessando uma pedra em outra direção. Faça um teste de Enganação (DT 7). Se passar, transforme um dos dados rolados nesse teste em um dado de esconderijo para você ou um aliado. Cada vez que um personagem utilizar esta ação na mesma cena, a DT aumenta em +3 para todos os personagens (DT 10 na segunda utilização, DT 13 na terceira e assim por diante).

**Chamar Atenção.** Você chama a atenção dos perseguidores de propósito para proteger um aliado. Transfira um dos seus dados de esconderijo para outro personagem e, em seguida, descarte um dos seus dados de esconderijo. Na prática, você perde dois dados para que seu aliado receba um.

**Ação Chamativa.** Ao realizar uma ação barulhenta ou espalhafatosa, como correr, você precisa descartar um dos seus dados de esconderijo.

### Personagens Descobertos

Um personagem sem dados de esconderijo está sendo visto pelos perseguidores. No final de cada rodada, sofre 1d6 pontos de dano, representando os ataques das criaturas.

O personagem ainda pode continuar avançando em direção ao objetivo da cena ou tentar recuperar um dado de esconderijo utilizando as ações especiais de furtividade.
