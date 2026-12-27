# Vocações

> **Fonte: autor** (vigente), fornecida em 2026-12-26 na conversa com o autor. Substitui a lista de 30 vocações da engenharia reversa, que continua inteira em `a engenharia reversa definitiva.md` (linhas 303–399), na raiz.

## Resumo para implementação

**Vocação não é ocupação.** Vocação é o talento inato do personagem; ocupação é outro sistema, que também dará uma habilidade e cuja lista o autor ainda vai enviar.

Cada personagem tem **uma** vocação (escolhida ou sorteada no d10). A habilidade cresce sozinha com o **patamar**, sem Treinamento nem versão Aprimorada. Os valores são o total em cada patamar:

| d10 | Vocação | Iniciante | Veterano | Elite | Lenda | Escolha |
|---|---|---|---|---|---|---|
| 1 | Cativante (pontos de relação) | +1 | +2 | +3 | +4 | — |
| 2 | Curandeiro (cura de PV ou PD) | +2 | +3 | +4 | +5 | — |
| 3 | Focado (teste do atributo) | 2 PD: +d4 | 3 PD: +d6 | 4 PD: +d8 | 5 PD: +d10 | atributo |
| 4 | Marcial (teste de ataque) | 2 PD: +d6 | 3 PD: +d8 | 4 PD: +d10 | 5 PD: +d12 | armas históricas ou táticas |
| 5 | Mentor (PD ao ajudar) | — | 1 PD | 2 PD | 3 PD | — |
| 6 | Observador (examinar) | +d4 | +d6 | +d8 | +d10 | — |
| 7 | Perito (dado da perícia) | d8 | d10 | d12 | d12, +1 | perícia |
| 8 | Resoluto | +3 PD | +6 PD | +9 PD | +12 PD | — |
| 9 | Robusto | +3 PV | +6 PV | +9 PV | +12 PV | — |
| 10 | Talentoso (poderes gerais) | 1 | 1 | 2 | 2 | poder geral |

## Na ficha hoje

- No topo, só o **nome da vocação**; tocar abre a lista das 10 (`components/VocacaoDialog.tsx`) com regra, valores por patamar, sorteio no d10 e a escolha do Focado (atributo) e do Perito (perícia).
- A habilidade é uma **carta** na área de habilidades (`skills`, `catalogId: "vocacao.<id>"`). O verso mostra os quatro patamares com o atual aceso. A carta troca ou sai pelo topo, não pela lixeira.
- **Perito** é automático (`utils/vocacoes.ts`): o dado da perícia vem do patamar e entra nos testes, nas armas e nos rituais; na lenda, +1 no teste. O treino salvo não muda: sem a vocação, volta o dado de antes.
- **Robusto e Resoluto** são automáticos: o +3 por patamar entra nos máximos ao escolher a vocação ou mudar de patamar, e sai ao trocar (`sincronizarBonusVocacao`). Fichas salvas antes do level up ficam com os valores que tinham.
- As outras são aplicadas **à mão** pelo jogador. Cativante, Marcial e Talentoso ficam assim por decisão do autor (2026-12-26), talvez com automação depois.
- **Ocupação**: campo de texto no topo até o autor mandar a lista. Fichas antigas tinham um texto livre em `vocation`: se é nome de vocação, vira a vocação; senão, vira ocupação.

---

## Texto original

Alguns chamam de dom. Outros, acreditam que seja consequência de um interesse pessoal. Fato é que todo mundo possui algum tipo de inclinação inata — um talento, aptidão ou habilidade em que se sobressai. Essa é a vocação.

A vocação costuma ser percebida desde cedo: quando uma criança demonstra capacidade musical, os pais logo colocam na aula de música. Quando tem muita desenvoltura física, direcionam para algum esporte. Mas pode também ser descoberta na vida adulta. Há quem se destaque por estar sempre cercado de amigos, enquanto há quem prefira se concentrar em uma tarefa em completo silêncio. Há quem suporte jornadas físicas extenuantes e há quem demonstre uma capacidade superior de regular as próprias emoções.

Existem 10 vocações, descritas a seguir. Escolha uma (ou role d10). Assim como seu perfil, sua ocupação fornece uma habilidade.

| d10 | Vocação | Habilidade |
|---|---|---|
| 1 | Cativante | +1 ponto de relação por patamar. |
| 2 | Curandeiro | Bônus em cura. |
| 3 | Focado | Bônus em testes de um atributo. |
| 4 | Marcial | Proficiência com armas e bônus em ataques. |
| 5 | Mentor | Bônus em ajuda. |
| 6 | Observador | Bônus em ações de investigação. |
| 7 | Perito | Aumento de passo em uma perícia. |
| 8 | Resoluto | +3 PD por patamar. |
| 9 | Robusto | +3 PV por patamar. |
| 10 | Talentoso | Recebe um poder geral. |

**CATIVANTE**
Você tem uma personalidade magnética e faz amigos com facilidade.
Você recebe +1 ponto de relação por patamar. Ou seja, +1 ponto de relação no patamar iniciante, +2 no veterano, +3 no elite e +4 pontos de relação no patamar lenda. Além disso, pode começar o jogo com +1 ponto de relação gasto.

**CURANDEIRO**
Seu cuidado e atenção ajudam a curar feridas físicas ou mentais.
Sempre que você usa um efeito que cura pontos de vida ou pontos de determinação, seu efeito cura +2 PV ou +2 PD. Este bônus aumenta em +1 por patamar (+3 no patamar veterano, +4 no elite e +5 no patamar lenda).

**FOCADO**
Você se aprimorou muito em um aspecto de seu ser — corpo, mente ou alma.
Escolha um atributo (Físico, Mente ou Emoção). Quando faz um teste do atributo escolhido, você pode gastar 2 PD para receber +d4 no teste. O custo e o bônus desta habilidade aumentam em um passo por patamar (3 PD e +d6 no patamar veterano, 4d PD e +d8 no elite e 5 PD +d10 no patamar lenda).

**MARCIAL**
Você possui sangue quente e espírito guerreiro.
Quando faz um teste de ataque, você pode gastar 2 PD para receber +d6 no teste. O custo e o bônus desta habilidade aumentam em um passo por patamar (3 PD e +d8 no patamar veterano, 4 PD e +d10 no elite e 5 PD +D12 no patamar lenda). Além disso, você recebe proficiência com armas históricas ou táticas, à sua escolha.

**MENTOR**
Seus conselhos são úteis. Suas críticas, construtivas.
Quando ajuda outro personagem, você pode fazer um teste da perícia que usou para ajudar contra DT 7. Se passar, o personagem ajudado pode substituir um dos dados rolados por ele pela sua rolagem alta. Além disso, a partir do patamar veterano, sempre que ajuda um personagem e ele passa em um teste relevante, você recupera 1 PD. Essa recuperação aumenta para 2 PD por teste no patamar elite e 3 PD por teste no patamar lenda.

**OBSERVADOR**
Nenhum detalhe escapa à sua atenção minuciosa.
Sempre que você faz a ação investigar, pode escolher duas perícias da lista do ponto de interesse. Além disso, se escolher a opção examinar, você recebe +d4 no teste. Esse bônus aumenta em um passo por patamar (+d6 no patamar veterano, +d8 no elite e +d10 no patamar lenda).

**PERITO**
Você é o melhor em uma função específica.
Escolha uma perícia. Essa perícia aumenta para d8 (essa é uma exceção ao limite de passos de perícia por patamar). No patamar veterano, a perícia aumenta para d10 e, no elite, para D12. Por fim, no patamar lenda, você recebe um bônus de +1 nessa perícia, que não conta para o limite de bônus numérico (ou seja, com essa perícia, você pode ter um bônus máximo de +3).

**RESOLUTO**
Você é o último a se dobrar em situações de desespero.
Você recebe +3 pontos de determinação por patamar. Ou seja, +3 PD no patamar iniciante, +6 PD no veterano, +9 PD no elite e +12 PD no patamar lenda.

**ROBUSTO**
Seu corpo resiste a ferimentos que matariam outras pessoas.
Você recebe +3 pontos de vida por patamar. Ou seja, +3 PV no patamar iniciante, +6 PV no veterano, +9 PV no elite e +12 PV no patamar lenda.

**TALENTOSO**
As pessoas se admiram com sua desenvoltura em uma atividade específica.
Você recebe um poder geral à sua escolha. Veja o Capítulo 2. No patamar elite, você recebe um segundo poder geral à sua escolha.

### Perfil e vocação

Seu perfil define como você age. A vocação, aquilo no que é melhor. Juntos, indicam como você lidará com os desafios que surgem.

Diferentes combinações geram diferentes abordagens. Por exemplo, todos perfis marciais são bons em combate, mas como cada um luta varia. O executor golpeia o inimigo de diversas formas, até encontrar a mais eficaz; o analista, observa o inimigo a procura de um ponto fraco, para então dar um golpe certeiro; por fim, o vigilante está sempre atento a brechas no combate para transformar erros em acertos. De forma similar, na vocação mentor, um executor dá palpites ininterruptamente, até acertar; um analista pondera, para então dar um conselho preciso; e um vigilante está sempre pronto para corrigir erros no último instante e evitar um acidente.

Você não é obrigado a agir conforme seu perfil e vocação, Contudo, a combinação qual comportamento é o mais confortável para você.
