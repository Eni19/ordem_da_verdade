# Rituais

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 818–976 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- Rituais **não têm círculo**: cada um tem uma **Pontuação Alvo (PA)**.
- **Conjuração**: a cada fase geral do combate, o conjurador gasta 1 PD e testa Ocultismo contra **DT 10**. Passou → soma a **RA** à pontuação. Falhou → soma a **RB** e perde mais 2 PD. Ao alcançar a PA, o ritual acontece. Vários conjuradores somam juntos.
- Afinidade com o elemento: −5 PA nos rituais dele. Versões **Discente** (+5 PA) e **Verdadeira** (+10 PA, algumas exigem afinidade).
- Lista: Geral (Amaldiçoar arma), Sangue (Ódio incontrolável, Armadura de sangue, Descarnar, Aprimorar físico), Morte (Cicatrização, Decadência, Eco espiral, Aprimorar emoção), Conhecimento (Perturbação, Terceiro olho, Tecer ilusão, Aprimorar mente), Energia (Coincidência forçada, Benção maldita, Eletrocussão, Polarização caótica), Medo (Cinerária).

## Na ficha hoje

- **Divergência grande**: a ficha conjura com **mão de poker** e rituais com **círculo** (`ConjurationOverlay`, `utils/pokerLogic.ts`), que vem do Codex Veritatis. Não substituir sem decisão do autor; se as duas formas forem coexistir, registrar em `PROJECT.md`.

---

## Texto original

## Rituais:

Rituais são súplicas pro outro lado: um pedido, realizado na forma de um símbolo, para que uma entidade específica realize uma alteração específica em um alvo específico.

Cada ritual tem uma Pontuação Alvo específica, que aumenta conforme a complexidade e poder do ritual. Ao contrário da primeira edição de ordem, os rituais não tem círculo, mas a sua complexidade é refletida na PA do ritual.

A cada fase geral do combate, o conjurador gasta 1 PD e faz um teste de Ocultismo contra DT 10\. Se passar, soma a RA do teste na pontuação alvo. Se falhar no teste, soma a RB na pontuação alvo e perde 2 PD, além do custo base do teste. Se alcançar a pontuação alvo, o ritual é conjurado. Se a PA de um ritual for reduzida à 0, o ritual é conjurado automaticamente.

Na prática, isso significa que rituais mais complexos demoram muito mais tempo para serem conjurados e requerem mais determinação de seus conjuradores. Isso também significa que quanto mais conjuradores um ritual tiver, mais potentes serão os seus efeitos e mais rápida será a conjuração.  
Além disso, essa mecânica é uma evolução da conjuração complexa: ao invés dos rituais terem uma quantidade fixa de rodadas necessárias para serem conjurados, o tempo que um conjurador demora pra fazer um ritual depende da sua própria habilidade ocultista.

Bônus de afinidade: a afinidade elemental exclui a necessidade de componentes ritualísticos, reduzindo assim a PA de todos os rituais do elemento por 5 pontos.

Lista de rituais:  
Rituais não tem círculos, todos eles podem ser aprendidos por qualquer personagem. Porém, alguns rituais são mais potentes que outros, e isso é representado pela sua pontuação alvo. Assim como em ordem 1, os rituais possuem versões discentes e verdadeiras, que aumentam a PA e melhoram o efeito do ritual, com algumas versões requerindo afinidade elemental.

Geral:  
Amaldiçoar arma  
Elemento: Qualquer um  
Pontuação alvo: 10  
Efeito: Você toca uma arma, que fica encantada por um dia. O dano causado por essa arma muda pro dano do elemento pro ritual e aumenta em \+2. Além disso, você pode atacar com essa arma usando ocultismo.  
Discente, \+5 PA: o dano extra aumenta pra \+4.  
Verdadeiro, \+10 PA: o dano extra aumenta pra \+6.

### Rituais de **Sangue:**

Ódio incontrolável  
Elemento: Sangue  
Pontuação alvo: 15  
Efeito: O alvo é consumido por sentimento incontroláveis de ódio. O alvo recebe \+1d8 em todos os testes para atacar outro ser, mas não pode fazer ações que requerem calma ou concentração até o fim da cena.  
Discente, \+5 PA: o bônus aumenta pra \+1d12  
Verdadeiro, \+10 PA: o bônus aumenta pra \+1d12 e recebe uma ação adicional por turno que deve ser usada pra atacar.

Armadura de sangue  
Elemento: Sangue  
Pontuação alvo: 15  
Efeito: Pelas próximas 24 horas, você possui os benefícios de uma armadura leve.  
Discente, \+5 PA: a armadura agora é pesada  
Verdadeiro, \+10 PA: a armadura agora além de ser pesada também reflete o dano anulado de volta pro atacante.

Descarnar  
Elemento: Sangue  
Pontuação alvo: 20  
Efeito: Você descarna a pele de um alvo, que sofre 30 de dano.  
Discente, \+5 PA: o dano aumenta pra 40  
Verdadeiro, \+10 PA: ao invés do normal, você adiciona \+20 de dano em todos os seus ataques desarmados.

Aprimorar físico  
Elemento: Sangue  
Pontuação alvo: 20  
Efeito: Um alvo recebe \+1 passo de dado em físico por 1 dia, até um máximo de d20.  
Discente, \+5 PA: \+2 passos.  
Verdadeiro, \+10 PA, afinidade: \+3 passos.

### Rituais de **Morte:**

Cicatrização  
Elemento: Morte  
Pontuação alvo: 20  
Efeito: Você toca uma ferida e a cicatriza instantaneamente. O alvo do ritual recupera 15 PV, mas tem \-1 passo em uma perícia física até o fim da missão.  
Discente, \+10 PA: a cura se torna 30\.  
Verdadeiro, \+10 PA: o ritual passa a afetar todos os seus aliados em alcance curto.

Decadência  
Elemento: Morte  
Pontuação alvo: 20  
Efeito: Você toca um inimigo e apodrece a pele dele. O alvo sofre 20 pontos de dano e tem o seu físico diminuído em um passo até o fim da cena.  
Discente, \+5 PA: aumenta o dano pra 30\.  
Verdadeiro, \+10 PA: o ritual agora emana uma nuvem de fumaça que afeta todos os alvos em alcance curto.

Eco espiral  
Elemento: Morte  
Pontuação alvo: 20  
Efeito: Quando começar a conjurar esse ritual, defina um ser alvo e anote todos os danos que esse alvo sofrer até o fim da conjuração do ritual. Você causa dano de morte igual à quantidade de dano anotada.  
Discente, \+5 PA: você pode estender a conjuração do ritual por mais uma rodada.  
Verdadeiro, \+10 PA: o ritual passa a afetar quantas criaturas você quiser. Todas sofrem o dano coletivo sofrido.

Aprimorar emoção  
Elemento: Morte  
Pontuação alvo: 20  
Efeito: A entidade de Morte preenche uma pessoa com uma profunda apatia, facilitando assim que ela controle as suas próprias emoções e impulsos. O alvo recebe \+1 passo de dado em emoção por 1 dia, até um máximo de d20.  
Discente, \+5 PA: \+2 passos.  
Verdadeiro, \+10 PA, afinidade: \+3 passos.

### Rituais de **Conhecimento:**

Perturbação  
Elemento: Conhecimento  
Pontuação alvo: 20  
Efeito: O alvo desse ritual deve fazer um teste oposto contra o seu teste de ocultismo. Se você vencer, o alvo deve obedecer uma ordem de uma palavra à sua escolha:  
Pare: o alvo perde a ação  
Solte: o alvo solta tudo que estiver segurando.  
Fuja/Venha: o alvo deve usar sua ação inteira para correr para longe ou para perto de você.  
Discente, \+5 PA: além de ter que obedecer o comando, o alvo sofre 5 pontos de dano.  
Verdadeiro, \+10 PA: o ritual agora afeta quantas pessoas você quiser em alcance curto.

Terceiro olho  
Elemento: Conhecimento  
Pontuação alvo: 10  
Efeito: Você enxerga auras paranormais por uma hora. Auras de conhecimento são amarelas, as de sangue são vermelhas, de morte são pretas e de energia são roxas. Dependendo da força da manifestação que emite a aura, ela pode ser fraca, moderada ou forte, à critério do mestre.  
Discente, \+5 PA: a duração aumenta pra 1 dia.  
Verdadeiro, \+10 PA: além de durar 1 dia, o ritual agora enxerga criaturas invisíveis.

Tecer ilusão  
Elemento: Conhecimento  
Pontuação alvo: 20  
Efeito: você cria uma ilusão visual qualquer em um espaço de 1,5 metros.  
Discente, \+5 PA: a ilusão agora pode ser sonora e de área 3m.  
Verdadeiro, \+10 PA: a ilusão agora pode causar dano igual à RA do seu ocultismo.

Aprimorar mente  
Elemento: Conhecimento  
Pontuação alvo: 20  
Efeito: Um alvo recebe \+1 passo de dado em mente por 1 dia, até um máximo de d20.  
Discente, \+5 PA: \+2 passos.  
Verdadeiro, \+10 PA, afinidade: \+3 passos.

### Rituais de **Energia:**

Coincidência forçada  
Elemento: Energia  
Pontuação alvo: 15  
Efeito: O alvo do ritual pode substituir um dos seus dados em um teste de reação (seja pra esquivar ou contra atacar) por um d12 até o fim da cena.  
Discente, \+5 PA: a duração se torna um dia.  
Verdadeiro, \+10 PA: O dado agora é um d20.

Benção maldita  
Elemento: Energia  
Pontuação alvo: 20   
Efeito: Quando conjurar esse ritual, role 5 d20 e anote os valores em ordem. Esse será o resultado dos seus próximos 5 testes.  
Discente, \+5 PA: Você pode escolher a ordem dos d20s.  
Verdadeiro, \+10 PA: Você pode descartar uma quantidade de dados à sua escolha.

Eletrocussão  
Elemento: Energia  
Pontuação alvo: 20  
Efeito: Você envia uma corrente elétrica em um alvo, que sofre 20 pontos de dano de energia e fica paralisado, perdendo sua próxima ação.   
Discente, \+5 PA: o dano se torna 30\.  
Verdadeiro, \+10 PA: você pode afetar quantos alvos quiser em alcance curto.

Polarização caótica  
Elemento: Energia  
Pontuação alvo: 10  
Efeito: Até o fim da cena, você pode repelir ou atrair qualquer objeto metálico usando sua ação.  
Discente, \+5 PA: você pode levitar até 9 metros por ação.  
Verdadeiro, \+10 PA: os objetos não precisam ser metálicos.

### 

### 

### Rituais de ***Medo***:

Cinerária  
Elemento: Medo  
Pontuação alvo: 30  
Efeito: Você cria uma névoa de medo que preenche uma área em alcance curto. Todos os rituais conjurados dentro dessa área podem ser conjurados em suas versões discentes sem custo adicional.  
Discente, \+5 PD: os rituais podem ser conjurados também em suas versões verdadeiras sem custo.  
Verdadeiro, \+10 PD: os rituais na área, além de poderem ser conjurados na versão verdadeira, também consideram sua RA como sendo o maior valor possível de um dos dados.
