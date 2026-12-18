# Cenas de perseguição

> Fonte: **autor** (vale sobre as outras). Texto de 2026-12-15.

## Na ficha hoje

- **Nova cena → perseguição** abre o painel no mesmo lugar da furtividade (`components/ChasePanel.tsx`, regra em `utils/perseguicao.ts`, estado em `cena.fuga`). No meio, o pulmão do autor vivo em three.js (`SceneArt.tsx` + `sceneArtGl.ts`): os brônquios são o fôlego (cada dado gasto apaga as pontas) e a respiração acelera e murcha conforme ele acaba.
- **Dados de fôlego**: ficam dentro do pulmão, metade em cada lado, pelo atributo **Físico** (o "atributo Vigor" do texto, como nas fichas antigas): d4 = 2 … d12 = 6, e d20 = 7 (*interpretação*). Se o Físico muda durante a cena, a reserva acompanha.
- **Tocar no pulmão** abre as ações: Avançar, Recuperar fôlego, Sacrifício e encerrar a cena.
- **Avançar** não tem tela de preparo (pedido do autor): o jogador marca os dados de fôlego que quer gastar (ou nenhum), liga o Esforço extra se quiser, e **a próxima perícia rolada na lista é o teste**, com o atributo e os dados extras escolhidos no menu de sempre. Cada dado é marcado no próprio lugar, e um avanço sempre começa sem nada marcado. Perícia já usada fica apagada (menos Atletismo). Nada é gasto até rolar.
- A ficha mostra o total; **não compara com a DT** (mesmo pedido da furtividade): o jogador diz se deu certo e ganha a RA ou a RB em PA. O avanço armado é dividido entre o painel e a lista por `components/useAvanco.ts`.
- **Esforço extra**: sobe um passo no dado da perícia (se já é d12, no do atributo, até d12; *interpretação*) e tira os PV sozinho: 1d4, depois 2d4, 3d4…
- **Recuperar fôlego**: +2 dados, sem passar da reserva inicial (*interpretação*). **Sacrifício** só avisa: o +1d6 dos aliados é combinado na mesa (pedido do autor); quem recebe pode somá-lo em "Dado extra", no menu da perícia, e ele conta no maior e no menor dado.
- O menu de rolagem das perícias abre **por cima** da lista quando há uma cena ao lado, para a imagem não mudar de tamanho (vale também na furtividade).
- Rodadas, duração e PA necessários ficam com a mesa. Os **pontos de avanço** aparecem entre os pulmões. "Desfazer" volta o último ganho de PA ou de fôlego.

## Texto do autor

Cenas de perseguição representam situações em que os personagens precisam fugir de uma ameaça ou alcançar determinado objetivo antes que sejam alcançados. Durante a perseguição, os personagens realizam ações para acumular **Pontos de Avanço (PA)**. Cada perseguição possui uma duração e uma quantidade de pontos necessários para alcançar a segurança.

### Preparação: Dados de Fôlego

No início da perseguição, cada personagem recebe uma reserva de **dados de fôlego**, representando sua capacidade de esforço físico durante a fuga.

A quantidade de dados recebida depende do atributo Vigor do personagem. Os dados de fôlego são sempre d6 e podem ser utilizados como dados bônus em testes de avançar.

| Vigor | Dados de Fôlego |
|:---:|:---:|
| d4 | 2d6 |
| d6 | 3d6 |
| d8 | 4d6 |
| d10 | 5d6 |
| d12 | 6d6 |

### Estrutura da Perseguição

A perseguição acontece em rodadas. Durante cada rodada, os personagens escolhem suas ações, buscando acumular pontos de avanço e evitar que a ameaça os alcance.

O mestre determina a duração da perseguição, os pontos necessários para alcançar a segurança e os acontecimentos que ocorrem ao longo de cada rodada.

### Ações de Perseguição

**Avançar.** Você corre em direção ao objetivo e realiza um teste de Atletismo (DT 10). Se passar, recebe uma quantidade de PA igual à sua rolagem alta. Se falhar, recebe uma quantidade de PA igual à sua rolagem baixa.

Você pode utilizar outras perícias, desde que consiga justificar sua aplicação na situação. Entretanto, cada perícia diferente de Atletismo só pode ser utilizada uma vez durante a perseguição.

**Esforço Extra.** Ao realizar uma ação de avançar, você pode se esforçar ao máximo para aumentar sua velocidade. Recebe um aumento de passo no teste, mas perde 1d4 PV. Cada vez que utilizar esta opção novamente durante a mesma perseguição, a perda aumenta em +1d4 PV (2d4 na segunda utilização, 3d4 na terceira e assim por diante).

**Recuperar Fôlego.** Você interrompe seu avanço para recuperar as energias. Recupere dois dados de fôlego.

**Sacrifício.** Você deixa de correr para atrapalhar a ameaça de alguma forma e ajudar seus aliados. Não recebe pontos de avanço nesta rodada, mas fornece +1d6 como dado bônus nos testes de avançar dos seus aliados.

**Outras Ações.** A critério do mestre, você pode realizar outras ações, como utilizar habilidades ou itens. Entretanto, isso impede que você avance nesta rodada.

### Encerramento da Perseguição

Ao final de cada rodada, o mestre verifica se os personagens atingiram os limites de avanço estabelecidos para aquela perseguição.

Personagens que alcançarem a quantidade necessária de PA chegam ao objetivo e ficam em segurança. Aqueles que não conseguirem podem sofrer as consequências determinadas pela ameaça ou pela situação.

A perseguição termina quando sua duração se encerra ou quando a condição de conclusão estabelecida pelo mestre é alcançada.
