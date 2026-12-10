# Insanidade

> **Fonte: autor** (vigente), fornecida em 2026-12-09. **Substitui** o que a engenharia reversa diz sobre testes de trauma e vale sobre o sistema atual de insanidade da ficha.
> Única alteração no texto original: as linhas da primeira tabela tinham uma coluna a mais que o cabeçalho; foi acrescentada a coluna "Dado" para a tabela aparecer corretamente.

## Resumo para implementação

**Três peças:** Reserva de Sanidade (dados consumíveis) · Grau de Insanidade (progressão duradoura) · Traumas (consequências persistentes).

| Grau (índice) | Dado | Reserva cheia | Descanso longo recupera (⌈n/3⌉) |
|---|---|---|---|
| 0 São | d4 | 8d4 | 3 |
| 1 Abalado | d6 | 7d6 | 3 |
| 2 Perturbado | d8 | 6d8 | 2 |
| 3 Degradado | d10 | 5d10 | 2 |
| 4 Insano | d12 | 4d12 | 2 |
| 5 À Beira da Ruptura | d20 | 3d20 | 1 |

**Teste de Sanidade** (o mestre pede ao presenciar horror)
1. Mestre rola o **Dado de Horror** escondido (o tamanho do dado é o "Nível de Horror").
2. Jogador **aposta ≥ 1 dado** da reserva; os dados saem da reserva **sempre**, passando ou não.
3. Soma dos dados apostados **≥** resultado do Horror → resiste. Menor → falha e recebe um **Dado de Pavor** (normalmente d6; o mestre pode dar maior), ativo até o fim da cena.

**Dado de Pavor** — rola junto com os testes afetados; cada dado do teste com resultado **menor** que o do Pavor é descartado. Não faz parte da reserva.

**Teste de Trauma** — quando a Determinação (PD) chega a 0 por efeito externo. Mesmo procedimento do teste de Sanidade. Falha → resultado da **Tabela de Traumas**. **No máximo 1 teste de Trauma por cena.**

**Reserva vazia**
- Esvaziar a reserva **não** sobe o grau na hora.
- O **próximo** teste que exigir a reserva falha automaticamente (sem rolagem): aplica a consequência da falha → **+1 grau** → recebe a reserva cheia do novo grau.
- No último grau (À Beira da Ruptura), isso é a **Ruptura**: o personagem sai do controle do jogador.

**Forçar o Limite** — com **≤ 2 dados** na reserva (inclusive 0), gasta **1 ação**, **1× por cena**: +1 grau e recebe a reserva cheia do novo grau **somada** aos dados que sobraram (ex.: 2d4 + 7d6). Não dá Pavor nem teste. Impossível no último grau.

**Recuperação**
- Descanso longo: ⌈reserva cheia ÷ 3⌉ dados do tamanho do grau atual (tabela acima).
- Fim da investigação (com repouso): reserva cheia do grau atual.
- Tratamentos, evocações, medicamentos: quantidade definida por cada efeito.
- Nada disso reduz o grau nem remove Traumas. Reduzir o grau é decisão narrativa do mestre (fim de arco/campanha).
- A recuperação **nunca passa da capacidade normal** do grau.

**Modelo de dados sugerido:** a reserva pode ter dados de tamanhos diferentes ao mesmo tempo (depois de Forçar o Limite), então guardar como lista ou contagem por tamanho — ex.: `{ grade: 1, reserve: { 4: 2, 6: 7 }, traumas: [...] }` — e não como "N dados do grau".

## Na ficha hoje

Implementado em 2026-12-10 (`client/src/utils/sanity.ts`, `components/SanityTestDialog.tsx`):

- **Reserva de Sanidade e Grau de Insanidade** (`sanityReserve`): substituem o antigo dado de sanidade; ficha antiga vira o grau do mesmo dado (d6 → Abalado), com a reserva cheia. Grau ajustável à mão no painel de insanidade.
- **Botão "Teste de sanidade"** ao lado da Determinação e no painel de insanidade: escolhe quantos dados de cada tamanho apostar, rola, mostra a soma; o jogador compara **de cabeça** com o Dado de Horror e marca "resisti" ou "falhei".
- **Falha** → Dado de Pavor (d6 por padrão; d8–d20 se o mestre der maior). **Só um Dado de Pavor por cena**: outra falha não acumula nem troca; a nova cena libera.
- **Reserva vazia** → falha automática, +1 grau e reserva cheia; no último grau, **Ruptura** (aviso no painel e o teste fica bloqueado).
- **Forçar o Limite** (≤ 2 dados, 1× por cena, não no último grau) como botão no painel. **Descanso longo** e **fim da investigação** existem em `utils/sanity.ts` (com teste), mas os botões saíram do painel por enquanto (pedido do autor, 2026-12-10), até a parte de interação ser refeita.
- **Visual**: o quadro do painel mostra a reserva em 3D, um dado por dado, em volta do coração, sobre a imagem do tórax (`components/thoraxScene.ts`, `public/insanity/torax.jpg`).
- **Vencendo / Abraçando o Pavor** continuam valendo (decisão do autor).
- Ainda **não** entram: teste de Trauma ao zerar a Determinação e Tabela de Traumas (decisão do autor: fica para depois). Fobia/mania/surto continuam como estão.

## Decisões do autor (2026-12-10)

1. **Tabela de Traumas**: fora por enquanto; será trabalhada depois.
2. **Fobia, mania e surto** são tipos de Trauma, mas não mudam agora.
3. **Dado de Horror**: o jogador compara de cabeça (a ficha não pede o resultado do mestre).
4. **Vencendo / Abraçando o Pavor**: continuam valendo.
5. **Vários Dados de Pavor**: só um por cena.

## Decisões provisórias (confirmar com o autor)

- **Teto com dados misturados** (depois de Forçar o Limite): o descanso longo conta o total de dados contra a capacidade do grau (2d4 + 7d6 = 9 > 7 → não recupera); o fim da investigação devolve a reserva cheia só com o dado do grau atual (os menores saem).
- **"Efeito externo"** no teste de Trauma: em aberto até o teste de Trauma entrar.
- **Recuperar 1 dado** (menu do coração): ajuste à mão, +1 dado do grau atual até a capacidade (`recoverOne`). Serve para efeito externo ou decisão do mestre; não é regra do livro.

---

## Texto original

# Insanidade

O contato com o paranormal, a violência e situações de horror extremo pode comprometer a estabilidade mental de um personagem. Mesmo aqueles acostumados ao perigo possuem limites para aquilo que conseguem testemunhar e suportar.

A insanidade é representada por três elementos: **Reserva de Sanidade**, **Grau de Insanidade** e **Traumas**. A Reserva de Sanidade representa a capacidade momentânea de resistir ao horror; o Grau de Insanidade mede a deterioração progressiva dessa capacidade; e os Traumas representam consequências psicológicas persistentes, que podem acompanhar o personagem mesmo depois que ele se recupera de uma situação.

## Reserva de Sanidade

Todo personagem começa com uma Reserva de Sanidade, composta por uma quantidade de dados. Esses dados representam sua capacidade de manter o controle diante de situações perturbadoras.

A reserva inicial depende do Grau de Insanidade do personagem:

| Grau de Insanidade | Dado | Reserva de Sanidade |
|---|---|---:|
| São | d4 | 8d4 |
| Abalado | d6 | 7d6 |
| Perturbado | d8 | 6d8 |
| Degradado | d10 | 5d10 |
| Insano | d12 | 4d12 |
| À Beira da Ruptura | d20 | 3d20 |

Os dados da reserva são recursos consumíveis. Sempre que um personagem realiza um teste de Sanidade ou de Trauma, precisa apostar pelo menos um dado de sua reserva. Os dados apostados são gastos independentemente do resultado do teste.

O jogador escolhe quantos dados deseja apostar, podendo utilizar desde um único dado até todos os dados disponíveis. Apostar mais dados aumenta a possibilidade de resistir, mas também reduz os recursos disponíveis para enfrentar situações futuras.

Os dados não são recuperados automaticamente após cada teste. É necessário recorrer a descanso, tratamento ou outros meios de recuperação.

## Testes de Sanidade

Sempre que um personagem presencia ou vivencia uma situação capaz de abalar sua estabilidade mental, o Mestre pode exigir um teste de Sanidade.

Isso pode acontecer ao encontrar corpos de vítimas, presenciar uma morte, testemunhar uma manifestação paranormal, encontrar uma criatura desconhecida ou enfrentar qualquer situação cujo horror represente um verdadeiro desafio para o personagem.

Nem toda situação desagradável exige um teste. O Mestre deve considerar a intensidade do acontecimento, o contexto e o impacto que ele teria sobre alguém naquela circunstância.

### Realizando o teste

O Mestre determina o **Nível de Horror** da situação, representado por um dado. Quanto maior o dado, mais intensa e perturbadora é a experiência.

Em seguida, o teste acontece da seguinte maneira:

1. O Mestre escolhe e rola o Dado de Horror, sem revelar imediatamente seu resultado.
2. O jogador escolhe quantos dados de sua Reserva de Sanidade deseja apostar e os retira da reserva.
3. O jogador rola todos os dados apostados e soma seus resultados.
4. O Mestre revela o resultado do Dado de Horror.
5. Se a soma dos dados do jogador for igual ou superior ao resultado do Horror, o personagem resiste. Caso seja inferior, falha no teste.

**Sucesso:** o personagem consegue preservar o controle diante da situação e não recebe a consequência de Pavor.

**Falha:** o personagem é afetado pelo horror e recebe um Dado de Pavor, normalmente um d6. Situações mais intensas podem provocar dados maiores ou consequências adicionais, conforme determinado pelo Mestre.

Os dados apostados são sempre consumidos, mesmo quando o personagem consegue resistir.

### Exemplo: encontrando uma criatura

Durante uma investigação, um personagem encontra uma criatura paranormal pela primeira vez. O Mestre considera a situação extremamente perturbadora e determina um Horror d8.

O jogador decide apostar dois dados de sua reserva, ambos d4. Ele rola os dados e obtém 3 e 4, totalizando 7. O Mestre revela que o Dado de Horror resultou em 5.

Como 7 é maior que 5, o personagem resiste. Ele não recebe um Dado de Pavor, mas os dois d4 utilizados são retirados de sua reserva.

Em outra situação, o jogador aposta novamente dois d4 e obtém 2 e 3, totalizando 5. Dessa vez, o Dado de Horror resulta em 7. O personagem falha e recebe um Dado de Pavor d6. Os dois dados apostados também são consumidos.

## Dados de Pavor

O Pavor representa o medo imediato que compromete a capacidade de agir de um personagem. Diferentemente do Grau de Insanidade, ele não representa uma deterioração permanente, mas uma dificuldade de manter o controle sob pressão.

Quando recebe um Dado de Pavor, o personagem passa a sofrer sua influência nos testes afetados por essa condição.

Para resolver o efeito, o jogador rola o Dado de Pavor junto com os dados de seu teste. Qualquer resultado dos dados do teste que seja inferior ao resultado do Dado de Pavor é consumido e descartado, não contribuindo para a resolução daquela ação. Resultados iguais ou superiores permanecem válidos.

**Exemplo:** um personagem possui um Pavor d6. Ao realizar um teste, ele rola os resultados 2, 5 e 8 nos dados de sua ação. O Dado de Pavor resulta em 4. O resultado 2 é consumido, enquanto 5 e 8 permanecem válidos.

O tamanho do Dado de Pavor determina a intensidade da interferência. Um Pavor d6 representa um abalo significativo; dados maiores representam um estado ainda mais intenso de medo.

Salvo indicação diferente, um Dado de Pavor permanece ativo até o fim da cena. O Mestre pode determinar durações maiores quando a situação justificar. Os dados de Pavor não fazem parte da Reserva de Sanidade e não são consumidos como recursos.

## Esgotamento da Reserva

A Reserva de Sanidade pode ser consumida ao longo de uma investigação. Quando o personagem gasta seu último dado, sua reserva fica vazia.

**Estar com a reserva vazia não aumenta imediatamente o Grau de Insanidade.** O personagem ainda está no mesmo grau em que estava antes do esgotamento. Entretanto, ele não possui mais recursos para resistir a novas situações de horror.

Sempre que precisar realizar um teste de Sanidade, Trauma ou outra resistência mental que exija o uso da Reserva de Sanidade enquanto ela estiver vazia, o personagem falha automaticamente.

Nesse caso:

1. O personagem sofre a consequência normal da falha naquele teste.
2. Aumenta um Grau de Insanidade.
3. Recebe uma nova Reserva de Sanidade, correspondente ao grau alcançado.

O avanço acontece depois da resolução da consequência. Portanto, se o personagem falhar automaticamente em um teste de Trauma, primeiro recebe o Trauma correspondente e depois avança seu Grau de Insanidade.

A falha automática não consome uma ação adicional nem exige uma rolagem.

**Importante:** gastar o último dado durante um teste não provoca automaticamente o aumento de Insanidade naquele mesmo teste. O teste é resolvido normalmente. O avanço acontece quando o personagem, já sem dados disponíveis, precisa enfrentar uma nova situação que exija resistência mental.

### Exemplo: o último dado

Um personagem possui apenas um d6 em sua Reserva de Sanidade. Ele precisa realizar um teste para resistir a uma manifestação paranormal e aposta seu último dado.

O resultado é suficiente para superar o Horror. O personagem resiste, mas termina com a reserva vazia.

A investigação termina logo depois. Como não houve outro teste enquanto ele estava sem recursos, seu Grau de Insanidade permanece inalterado. Ele poderá recuperar sua reserva durante o período de recuperação.

Se, por outro lado, o personagem precisasse realizar outro teste de Sanidade antes de conseguir se recuperar, falharia automaticamente, receberia a consequência correspondente e avançaria um Grau de Insanidade.

## Forçar o Limite

Um personagem que esteja próximo do esgotamento pode decidir comprometer voluntariamente sua estabilidade mental para obter novos recursos. Esse processo é conhecido como **Forçar o Limite**.

Ele representa o momento em que alguém ultrapassa conscientemente seus próprios limites psicológicos para continuar enfrentando o horror.

Para utilizar essa opção, o personagem precisa ter, no máximo, dois dados restantes em sua Reserva de Sanidade. Ele pode fazer isso mesmo quando sua reserva estiver completamente vazia.

**Custo:** gastar uma ação. Durante um combate, isso consome a ação do turno.

**Efeito:** o personagem aumenta imediatamente um Grau de Insanidade e recebe a reserva completa correspondente ao novo grau. Os dados que ainda possuía são preservados e somados à nova reserva.

Forçar o Limite não provoca um teste de Sanidade ou Trauma e não concede um Dado de Pavor por si só. O personagem não sofre uma consequência imediata: o custo é o avanço permanente de seu Grau de Insanidade e a ação gasta para obtê-lo.

Essa opção pode ser utilizada uma vez por cena. Um personagem que esteja em seu último Grau de Insanidade não pode Forçar o Limite, pois não existe outro grau para avançar.

### Exemplo: continuar lutando

Durante um combate, um personagem está no grau São e possui apenas dois d4 em sua reserva. Ele percebe que uma manifestação paranormal muito mais perigosa está prestes a acontecer.

O jogador decide Forçar o Limite. O personagem gasta sua ação, avança para Abalado e recebe sete d6. Os dois d4 que ainda possuía são preservados.

Sua nova reserva passa a ser composta por 2d4 e 7d6. Ele agora possui mais recursos para enfrentar o perigo, mas está permanentemente um grau mais próximo da Ruptura.

O personagem não recebeu um trauma nem um Dado de Pavor por realizar essa escolha. Ele sacrificou sua estabilidade futura para continuar resistindo.

### A escolha de Forçar o Limite

Forçar o Limite não é obrigatoriamente a melhor escolha. O personagem pode terminar uma investigação com a reserva vazia e se recuperar normalmente, desde que não precise realizar outro teste antes disso.

Durante uma situação perigosa, porém, a decisão pode ser diferente. O jogador pode gastar uma ação para avançar um grau e tentar evitar uma falha automática futura, ou pode continuar agindo para proteger seus aliados e cumprir seus objetivos, mesmo sabendo que não terá recursos para resistir caso seja submetido a outro teste.

As duas alternativas são válidas. A primeira compromete permanentemente a estabilidade mental do personagem; a segunda preserva sua progressão, mas aceita o risco de uma consequência imediata.

## Testes de Trauma

Os testes de Trauma representam situações em que o personagem chega ao limite de sua capacidade emocional. Eles acontecem quando sua Determinação é reduzida a zero por um efeito externo.

Ao chegar a zero de Determinação, o personagem precisa realizar um teste de Trauma. O teste utiliza a mesma Reserva de Sanidade e segue o mesmo procedimento de um teste de Sanidade: o jogador aposta pelo menos um dado, o Mestre determina e rola o Dado de Horror, e os resultados são comparados.

**Sucesso:** o personagem consegue suportar a situação e evita adquirir um novo Trauma.

**Falha:** o personagem sofre uma consequência traumática. O jogador deve consultar a Tabela de Traumas e aplicar o resultado indicado.

Os Traumas representam consequências psicológicas persistentes. Podem incluir fobias, compulsões, reações emocionais, dificuldades específicas ou outras alterações que acompanham o personagem por algum tempo.

Alguns Traumas podem ser tratados com acompanhamento, repouso e apoio adequado. Outros podem exigir um processo mais longo e ter consequências significativas para a interpretação e as capacidades do personagem. Dependendo do resultado da tabela, um Trauma também pode retirar temporariamente o personagem de um combate.

Adquirir um Trauma não significa que o personagem perdeu permanentemente o controle de si mesmo. Trata-se de uma consequência séria, mas que pode ser trabalhada e superada.

### Frequência dos testes de Trauma

Um personagem realiza no máximo um teste de Trauma por cena.

Se sua Determinação chegar a zero novamente durante a mesma cena, ele não precisa realizar outro teste. Essa limitação evita que um personagem seja obrigado a enfrentar uma sequência de testes traumáticos em decorrência de um único acontecimento.

Caso consiga recuperar Determinação e chegue a zero novamente em outra cena, poderá ser submetido a um novo teste.

### Trauma com a reserva vazia

Se a Determinação chegar a zero enquanto o personagem estiver sem dados de Sanidade, ele falhará automaticamente no teste de Trauma.

Nesse caso, recebe uma consequência da Tabela de Traumas e avança um Grau de Insanidade, seguindo as regras de esgotamento da reserva.

O personagem não perde automaticamente sua capacidade de participar da aventura ao chegar a zero de Determinação. A consequência depende do resultado do teste e da Tabela de Traumas.

## Graus de Insanidade

O Grau de Insanidade representa a deterioração duradoura da estabilidade mental do personagem. Ele determina o tamanho e a quantidade de dados de sua Reserva de Sanidade.

A progressão é:

| Grau | Reserva |
|---|---:|
| São | 8d4 |
| Abalado | 7d6 |
| Perturbado | 6d8 |
| Degradado | 5d10 |
| Insano | 4d12 |
| À Beira da Ruptura | 3d20 |

Sempre que um personagem precisa avançar um Grau de Insanidade, passa para o estágio seguinte da progressão e recebe a nova reserva.

O aumento pode acontecer de duas maneiras: voluntariamente, por meio de Forçar o Limite, ou involuntariamente, quando o personagem está com a reserva vazia e falha automaticamente em um novo teste de resistência mental.

O Grau de Insanidade não é recuperado por um descanso comum, medicamentos ou efeitos que restauram dados da reserva. Sua recuperação exige um processo especial e prolongado, que deve ter importância dentro da história do personagem.

A conclusão de uma campanha ou de um arco narrativo pode representar uma oportunidade para tratar essa deterioração. O Mestre pode permitir que um personagem reduza seu Grau de Insanidade após um período significativo de recuperação, tratamento e desenvolvimento narrativo.

## Ruptura

O último Grau de Insanidade é À Beira da Ruptura. Nesse estágio, o personagem ainda consegue agir e participar da aventura, mas está extremamente próximo do seu limite psicológico.

Se sua Reserva de Sanidade for esgotada e ele precisar realizar outro teste de resistência mental, falhará automaticamente e atingirá a **Ruptura**.

A Ruptura representa o colapso definitivo da estabilidade mental do personagem. Nesse ponto, ele não consegue mais continuar enfrentando o horror como antes, e sua trajetória como personagem controlado pelo jogador chega a um ponto final.

Isso não significa necessariamente sua morte. O destino do personagem deve ser decidido conforme as circunstâncias da história, podendo envolver sua retirada da aventura, sua transformação em um personagem do Mestre ou outro desfecho apropriado.

A Ruptura é o limite final da progressão, e não uma consequência de simplesmente chegar ao último Grau de Insanidade. Um personagem pode estar À Beira da Ruptura e continuar jogando normalmente enquanto ainda possuir recursos para resistir.

## Recuperação da Sanidade

A Reserva de Sanidade representa um recurso recuperável. O personagem pode restaurar seus dados por meio de descanso, tratamento, apoio de outras pessoas e recursos especiais.

A recuperação da reserva não reduz o Grau de Insanidade nem remove automaticamente Traumas.

### Descanso longo

Ao realizar um descanso longo, o personagem recupera uma quantidade limitada de dados de sua Reserva de Sanidade.

Como referência inicial, recupera aproximadamente um terço da quantidade de dados prevista para seu Grau de Insanidade, arredondado para cima. Os dados recuperados possuem o tamanho correspondente ao grau atual.

A recuperação nunca ultrapassa a capacidade normal da reserva indicada na tabela de Graus de Insanidade.

### Fim de uma investigação

Ao concluir uma investigação e ter a oportunidade adequada de repouso e recuperação, o personagem restaura completamente sua Reserva de Sanidade, respeitando a capacidade correspondente ao seu Grau de Insanidade atual.

Essa recuperação não reduz o Grau de Insanidade nem remove Traumas. Um personagem pode, portanto, terminar uma investigação com a reserva completamente restaurada, mas ainda carregar as consequências de experiências anteriores.

### Tratamentos e recursos especiais

Algumas habilidades, evocações e recursos podem restaurar dados da Reserva de Sanidade durante uma investigação.

Um personagem com conhecimentos de psicologia, por exemplo, pode utilizar um interlúdio para ajudar um aliado a recuperar parte de sua reserva. Determinadas evocações podem conceder dados de Sanidade a outros personagens, enquanto medicamentos e outros recursos podem proporcionar uma recuperação imediata.

Cada efeito determina quantos dados recupera e em quais circunstâncias pode ser utilizado.

Nenhum desses efeitos pode elevar a reserva acima de sua capacidade normal para o Grau de Insanidade atual.

### Recuperação de Traumas e Insanidade

A recuperação da Reserva de Sanidade não significa que o personagem superou seus Traumas ou reverteu sua deterioração mental.

Traumas precisam ser tratados conforme sua natureza e gravidade. Alguns podem desaparecer após um período de repouso e apoio, enquanto outros exigem acompanhamento e mudanças significativas na vida do personagem.

Da mesma forma, reduzir o Grau de Insanidade exige um processo muito mais significativo do que recuperar os dados gastos. Essa recuperação deve ser tratada como um acontecimento importante na trajetória do personagem, não como um benefício automático de qualquer descanso.
