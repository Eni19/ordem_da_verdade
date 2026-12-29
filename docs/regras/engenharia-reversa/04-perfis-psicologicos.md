# Perfis psicológicos

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 145–149, linhas 190–301 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- **Executor — Ímpeto**: barra 3/5/7; falha preenche 1 (2 no Máximo); −1 → +1d4, −2 → +1d8 (Aprimorado), −3 → +1 passo de atributo na cena; esvazia no fim da cena. O gasto de −3 por uma **ação extra foi retirado pelo autor** (2026-12-29); o texto original abaixo ainda o traz.
- **Analista — Análise**: ação → 2/3/4 marcadores, máx. 4/6/8; após rolar, cada marcador muda um dado em ±1; perde no fim da cena.
- **Vigilante — Prontidão**: 1×/rodada, 2 PD para re-rolar um dado (não 1) de um teste seu ou de outro em alcance curto; Aprimorado: vários dados; Máximo: pode re-rolar 1. Também pode agir em fases posteriores no combate.
- Cada perfil tem 8 habilidades com versão Aprimorada.

## Na ficha hoje

- **Implementado** (dez/2026): `client/src/data/profiles.ts` (textos), `client/src/utils/profiles.ts` (regras), `ProfilePanel`, `ProfileAbilityPicker`, ferramentas no `DiceRoller`. Detalhes em `CONTEXT.md §3` e limitações em `PROJECT.md` (P9).
- Os textos da ficha são versões simplificadas, uma completa por nível; o original continua abaixo.
- Automatizado: Ímpeto, Ímpeto controlado, Ímpeto fervilhante, Retaliação, Análise, Análise instintiva, Ponto fraco, Prontidão, Eclético.
- Botão no cérebro (cobra ou devolve PV/PD, soma o dado, controla o limite por rodada ou cena): Carregar ímpeto, Incansável, Estóico, Tenacidade, Força-bruta (Aprimorado), Análise rápida, Leitura de combate, Amor pela descoberta, Olhar infalível (Base), Racionalidade inflexível (Aprimorado), Aproveitar brecha, Esquiva (Aprimorado), Guardião, Interrupção estratégica, Antecipação tática (Base), Planejamento defensivo.
- Só texto: Prever ataque, Varredura ampla, Força-bruta (Base), Racionalidade inflexível (Base), PV de Guardião.

---

## Texto original

# Perfis psicológicos

Como já foi dito anteriormente nesse documento, os perfis psicológicos representam a forma com que o seu personagem interage com o mundo e resolve problemas.

Os perfis são uma das partes mais importantes da criação de um personagem, já que eles determinam não só a habilidade principal do personagem, mas também quais habilidades estarão disponíveis para serem aprendidas ou aprimoradas conforme o personagem evolui durante a campanha.

## ***Executor***                                            **Age primeiro, pensa depois**

Executores são aquelas pessoas que agem primeiro e pensam depois. São impulsivas, mas também perseverantes, tirando força de seus fracassos. 

**HABILIDADE DO PERFIL:**    Ímpeto  
Você possui uma barra de ímpeto com três espaços. Sempre que falha em um teste, você preenche um espaço na barra.  
Você pode apagar espaços preenchidos para:  
**\-1:** Você recebe \+1d4 em um teste.  
**\-3:** Você aumenta um atributo em um passo até o fim da cena.  
**\-3:** Em cenas de conflito, você recebe uma ação extra.  
No fim da cena, sua barra de ímpeto se esvazia.  
**Aprimorado:** Sua barra de ímpeto passa a ter 5 espaços. Além disso, você pode apagar dois espaços de ímpeto pra adicionar \+1d8 em um teste.  
**Máximo:** Sua barra de ímpeto passa a ter 7 espaços. Além disso, você passa a preencher dois espaços da barra ao falhar em um teste. 

**HABILIDADES DE EXECUTOR:**

Carregar ímpeto:  
Você consegue se preparar mentalmente antes de uma ação imprudente. Você pode, uma vez por rodada, gastar 2 PD pra preencher um espaço de ímpeto. **Aprimorado**: Você também pode gastar 5 PD pra preencher dois espaços de ímpeto de uma vez.

Estóico:  
Você aprendeu a ignorar cenas brutais e manter sua concentração em momentos de crise. Você recebe \+d4 em testes de trauma e, na primeira vez em cada cena que fizer um teste de trauma, você recupera 6 PD. **Aprimorado:** O bônus aumenta pra \+1d6 e a recuperação aumenta pra 9 PD.

Força-bruta:  
Ao invés de tentar entender os mecanismos por trás de um enigma, você tenta todas as possibilidades na esperança de que algo dê certo. Quando falha num teste de examinar, você não perde PD. **Aprimorado**: Além do normal, quando você faz um desafio de acesso, pode gastar 3 PD pra tentar novamente na mesma ação.

Ímpeto controlado:  
Você sabe aplicar seu ímpeto no momento exato. Você passa a poder apagar um espaço de ímpeto pra adicionar dados bônus após já ter rolado os dados de um teste. **Aprimorado:** Se fizer isso, você também pode optar por, ao invés de somar o bônus no total da rolagem, somar o bônus na RA do teste. 

Ímpeto fervilhante:  
No início de cada cena, você preenche um espaço da sua barra de ímpeto. **Aprimorado**: Você preenche dois espaços de ímpeto no início da cena.

Incansável:  
Você não vai desistir até alcançar seu objetivo. Uma vez por cena de conflito, você pode gastar 5 PV pra receber uma ação extra. **Aprimorado**: Você pode usar essa habilidade uma vez por rodada.

Retaliação:  
A dor do combate te incentiva a melhorar cada vez mais. Uma vez por rodada, quando perder PV, você preenche um espaço de ímpeto. **Aprimorado**: Você também preenche um espaço de ímpeto quando perde PD.

Tenacidade:  
Não importa o quanto você falhe, você precisa continuar de pé pra tentar de novo. Você recebe \+1d4 em testes de lesão e não fica inconsciente enquanto estiver morrendo. **Aprimorado**: O bônus aumenta pra \+1d6 e também é aplicado quando você rola na tabela de lesões.

## *Analista*                  **pensa antes de agir**

Analistas são mais calmos e ponderados. Às vezes podem demorar para agir, mas quando o fazem é com uma precisão incrível.

**HABILIDADE DO PERFIL:**     Análise  
Você pode gastar uma ação para receber 2 marcadores de análise.  
\-Quando faz um teste, pode gastar quantos marcadores quiser após rolar os dados. Para cada marcador gasto, pode mudar o resultado de um dado em \+1 ou \-1 (até o máximo do dado).   
\-Você pode acumular até no máximo 4 marcadores de análise e, no fim da cena, perde quaisquer marcadores não utilizados.  
Você pode aprimorar essa habilidade para aumentar o seu máximo de marcadores de análise em 2, até um máximo de 8\.  
**Aprimorado**: Você passa a receber 3 marcadores de análise por ação e o máximo de marcadores aumenta pra 6\.  
**Máximo**: Você passa a receber 4 marcadores de análise por ação e o máximo de marcadores aumenta pra 8\.

**HABILIDADES DE ANALISTA:**

Amor pela descoberta:  
Quando examina um ponto de interesse e recebe uma nova informação, você recupera 1 PD. **Aprimorado**: você recupera 2 PD por informação.

Análise instintiva:  
Você desenvolveu o hábito de analisar instintivamente todos os ambientes que investiga. No início de cada cena, você recebe 2 marcadores de análise. **Aprimorado**: Na primeira vez em cada cena em que gastar marcadores de análise, você pode mudar o resultado do dado em até 2 pontos pra cada marcador gasto.

Análise rápida:  
Você rapidamente analisa a situação ao seu redor. Uma vez por rodada, você pode gastar 1 PD pra receber um marcador de análise como uma ação livre. **Aprimorado**: Você agora também pode gastar 3 PD pra receber dois marcadores de análise de uma vez só.

Leitura de combate:  
Em combate, sempre que você gastar uma ação pra se defender, você recebe um marcador de análise. **Aprimorado**: você recebe dois marcadores de análise quando usa a ação defender-se.

Olhar infalível:  
Quando faz um teste para examinar, você pode gastar 2 PD pra rolar novamente um dos dados do teste. **Aprimorado**: você pode rolar novamente um dado sem custo, mas apenas uma voz por teste.

Ponto fraco:  
Quando faz um ataque, você recebe um marcador de análise. **Aprimorado**: Você passa a receber 2 marcadores de análise quando faz um ataque.

Prever ataque:  
Você consegue analisar os padrões de ataque de seus inimigos e consequentemente tem facilidade em impedir ataques. Sempre que você sofrer um ataque, você pode gastar marcadores de análise pra reduzir o valor dos dados do atacante. Essa redução pode diminuir a RA do ataque e também pode cancelar acertos críticos. **Aprimorado**: Sempre que você gastar um marcador de análise dessa forma, você pode reduzir o valor do dado de ataque em até dois pontos por marcador.

Racionalidade inflexível:  
Você aprendeu a dominar o seu medo por meio da racionalidade. Você pode usar Mente ao invés de Emoção pra calcular os seus Pontos de Determinação e como atributo base pra Disciplina. **Aprimorado**: Sempre que fizer um teste, você pode gastar 2 PD pra substituir o atributo usado por Mente. 

## *Vigilante*          **pronto pra agir, a qualquer momento**

Vigilantes são os mais atentos e espertos. Dificilmente são pegos desprevenidos e, nas raras vezes em que isso acontece, conseguem reagir rapidamente por instinto. 

**HABILIDADE DO PERFIL:** Prontidão  
Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, você pode gastar 2 PD para rolar novamente, ou para fazer o outro ser rolar novamente, um dos dados do teste cujo resultado não tenha sido 1\. Além disso, em combates, você pode fazer sua ação na fase dela ou em fases posteriores, e após qualquer ação daquela fase já ter sido rolada.  
**Aprimorado**: Ao invés do normal, você pode escolher um ou mais dados pra serem rolados novamente.  
**Máximo**: Você pode re-rolar dados com resultado 1\.

**HABILIDADES DE VIGILANTE:**

Antecipação tática:  
No início de qualquer combate, você pode gastar 2 PD. Se fizer isso, ganha uma rodada na qual pode agir antes dos demais personagens e NPCs. **Aprimorado**: Você recebe uma rodada extra automaticamente, sem necessidade de gastar PD.

Aproveitar brecha:  
Quando um ser errar um ataque contra você ou se você ganhar em um teste oposto de ataque, você recebe um bônus de \+1d6 em qualquer teste que fizer contra esse ser na próxima rodada. **Aprimorado**: o dado de bônus se torna um d10.

Eclético:  
Quando faz um teste de uma perícia, você pode gastar 1 PD pra aumentar um passo do dado, contanto que não supere o limite do seu patamar. **Aprimorado**: Você pode aprimorar uma perícia múltiplas vezes de uma vez só.

Esquiva:  
Uma vez por rodada, quando sofre um ataque, pode fazer um teste de Acrobacia oposto ao teste de ataque como uma ação livre. Se vencer, evita o ataque. **Aprimorado**: você recebe \+1d6 nesse teste, como se tivesse usado uma ação para defender-se.

Guardião:   
Você recebe \+1 PV por patamar e, uma vez por rodada, quando um aliado em alcance curto sofre um ataque, pode gastar 2 PD para se tornar o alvo deste ataque. **Aprimorado**: o bônus de PV aumenta para 3 por patamar.

Interrupção estratégica:  
Você espera pra agir no momento certo pra interceptar a ação inimiga. Uma vez por cena, você pode gastar 2 PD pra agir durante a ação de um inimigo, mas antes dela ser efetuada. Se a sua interrupção impedir com que a ação inimiga seja viável, o alvo perde a ação na rodada. **Aprimorado**: Você pode usar essa habilidade uma vez por rodada.

Planejamento defensivo:  
Você está sempre calculando rotas de fuga e bloqueando brechas de defesa em todos os ambientes que investiga. Você e todos os seus aliados recebem \+1d6 no primeiro teste de Vigor e de Disciplina de qualquer cena de conflito. **Aprimorado**: Além do normal, você e seus aliados recebem \+1d6 no primeiro teste realizado em qualquer cena de conflito.

Varredura ampla:  
Quando investiga um ponto de interesse, você pode escolher duas perícias e receber as informações de ambas. **Aprimorado**: Você pode escolher 3 perícias e receber as informações das 3\.
