# Criação de personagem

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 19–95 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

Passos: conceito → perfil → vocação → atributos → perícias → PV/PD → nível → NEX.
- **Atributos**: Físico, Mente, Emoção. Escala d4–d12 (d20 só com paranormal). Começam em d6 e recebem **2 aumentos de passo**.
- **Perícias**: escala d4 (destreinado) a d12. Começa com perícias treinadas (d6) em número igual ao **valor de Mente**; +2 pontos de perícia por nível (inclusive o 1º); 1 ponto = +1 passo; limite pelo patamar (ver `03`).
- **PV base = valor de Físico; PD base = valor de Emoção** (o "valor" do dado, ex.: d8 → 8). Por nível, uma de três distribuições: Forte 4 PV/2 PD · Equilibrado 3/3 · Resoluto 2/4.
- **Nível** 1–10 (define patamar, treinamentos, aumentos de atributo). **NEX** 0–99% (ver `09`).

## Na ficha hoje

- Atributos em dado: **sim** (`utils/dice.ts`), mas o atributo se chama `mental` no código (o livro diz "Mente").
- Determinação = campo `sanity`. PV/PD máximos são calculados na criação e no level up (`utils/levelUp.ts`), e ainda podem ser corrigidos à mão.
- PV: dano/cura e Teste de Lesão pendente ao chegar a 0. Não há Ferimentos (mecânica retirada em 2026-12-10).
- **Criação guiada** (botão "Criar" na ficha nova): perfil e vocação, 2 aumentos de atributo, perícias, distribuição de PV/PD. Como o Iniciante vai até d6, os 2 pontos do nível 1 viram 2 perícias treinadas a mais (valor de Mente + 2). Quem preferir preenche à mão.
- Não há campo de NEX. A regra de Racionalidade inflexível (PD pela Mente) não entra na conta: ajuste à mão.

---

## Texto original

# Criação de personagem

**1: CONCEITO**	  
Como é seu personagem? O que ele fazia antes de conhecer o paranormal? Qual a personalidade dele? Esse é o conceito do seu personagem, e ele irá guiar todas as decisões da sua ficha.

**2: PERFIL**  
Característica psicológica essencial do personagem, descreve sua maneira de resolver problemas — agindo, pensando ou se adaptando. Cada perfil fornece uma habilidade.

***Executor***  Você age primeiro e pensa depois. E, se não der certo da primeira vez, tenta de novo até conseguir, vencendo pela força de sua perseverança.

***Analista***  Você observa, entende e se prepara, para só então agir. Pode demorar para tomar uma atitude, mas quando o faz, é com a maior precisão possível.

***Vigilante***  Você está sempre atento aos arredores, aproveitando as brechas perfeitas para agir primeiro. Se adapta a imprevistos e não tem problemas em tomar decisões sob pressão

**3: VOCAÇÃO**  
O que o seu personagem tem tendência a fazer bem. Assim como o Perfil, cada vocação concede ao personagem uma habilidade especial. A lista completa de vocações é descrita algumas páginas adiante.

**4: ATRIBUTOS**  
As características inatas do personagem. Existem três atributos, descritos a seguir.  
**FÍSICO**. Força muscular, coordenação motora, velocidade e fôlego. Em suma, sua capacidade corporal.

**MENTE**.Velocidade de raciocínio, educação e percepção. Em suma, sua capacidade intelectual e sensorial.

**EMOÇÃO**. Força de vontade, magnetismo social e instintos. Em suma, sua capacidade psicossocial.  
**ESCALA DOS ATRIBUTOS**  
Atributos operam em uma escala que vai de d4 a d12. 

| d4 | ABAIXO DA MÉDIA. Uma criança, idoso ou enfermo |
| :---- | :---- |
| d6 | **MÉDIA HUMANA**. Um adulto típico. |
| d8 | **ACIMA DA MÉDIA**. Uma pessoa talentosa ou treinada. |
| d10 | **MUITO ACIMA DA MÉDIA**. Um dos melhores de sua região. |
| d12 | **ÁPICE HUMANO**. Um dos melhores do mundo, como um atleta olímpico ou ganhador do Nobel. |

É possível atingir um valor de d20 em um atributo, o que representa capacidade sobre-humana. Porém, isso só é possível com a influência do paranormal.

Para definir os atributos do seu personagem, você começa com os 3 atributos como um d6 e recebe dois aumentos de passo pra distribuir da forma que desejar. Dessa forma, você pode definir dois atributos como d8 e um como d6, ou então um atributo como d10 e os outros dois como d6.

**5: PERÍCIAS**

Os conhecimentos e técnicas específicas do personagem. Existem 20 perícias, descritas algumas páginas adiante. Juntas, elas abrangem todas as ações que você pode realizar.  
**ESCALA DAS PERÍCIAS**  
Assim como atributos, perícias operam em uma escala que vai de d4 a d12. 

| d4 | DESTREINADO. Leigo, inapto ou ignorante. |
| :---- | :---- |
| d6 | **TREINADO**. Profissional iniciante |
| d8 | **VETERANO**. Profissional veterano |
| d10 | **EXPERT**. Pode dar palestras e ganhar prêmios. |
| d12 | **GRÃO MESTRE**. Renomado internacionalmente. |

Seu personagem inicialmente começa com uma quantidade de perícias treinadas (d6) igual ao seu valor no atributo de Mente. Além disso, recebe 2 pontos de perícia por nível, incluindo o primeiro. Você pode gastar um ponto de perícia pra aumentar um passo no valor de uma perícia à sua escolha. O valor máximo que uma perícia pode ter é definido pelo Patamar do personagem (veja mais adiante).

**6: VIDA E DETERMINAÇÃO**

Pontos de vida e pontos de determinação medem a resistência física e mental do personagem, respectivamente. Sempre que você sofrer um ferimento ou trauma, perde PV ou PD. O uso de habilidades também pode consumir um destes recursos, ou ambos. Se qualquer um deles chegar a 0, você estará com problemas\!   
Seu personagem começa com uma quantidade base de PV igual ao seu valor em físico e uma quantidade base de PD igual à sua emoção. Além disso, durante a criação do seu personagem, você pode escolher uma de três distribuições de PV e PD por nível, incluindo o primeiro:

Forte:   
PV: 4 por nível.  
PD: 2 por nível.

Equilibrado:   
PV: 3 por nível.  
PD: 3 por nível.

Resoluto:   
PV: 2 por nível.  
PD: 4 por nível.

**7: NÍVEL**

O nível de um personagem mede sua experiência e competência geral, em uma escala  que vai de 1 a 10 — quanto mais alto, mais capaz ele é. O nível inicial do seu personagem é definido pelo mestre baseado na campanha. Diversas características são baseadas no nível do seu personagem, como Patente, quantidade de habilidades, aumentos de atributo, pontos de vida e pontos de determinação e também quantidade de pontos de perícia.

**8: NEX**   
NEX, ou Nível de Exposição Paranormal, mede o quanto seu personagem foi exposto às entidades do outro lado, em uma escala que vai de 0% até  99%. O NEX inicial do seu personagem é definido pelo mestre baseado na campanha, mas também pode ser aumentado devido à exposição ao outro lado na forma de criaturas, rituais, itens amaldiçoados, ambientes paranormais e etc. O seu NEX determina quantos poderes paranormais e rituais você conhece, imunidade à presença perturbadora e também a quantidade de alterações paranormais que você tem.
