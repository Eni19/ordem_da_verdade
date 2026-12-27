# Níveis, patamares e progressão

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 151–188 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

**Patamares: fonte autor** (vigente, 2026-12-26; substitui as faixas de nível da engenharia reversa). O nível vai de 1 a 10 e define o patamar:

| Patamar | Níveis | Atributo máx. | Perícia máx. | Bônus em testes de ferimento e trauma |
|---|---|---|---|---|
| Iniciante | 1–2 | d10 | d6 | +0 |
| Veterano | 3–5 | d10 | d8 | +1 |
| Elite | 6–8 | d12 | d10 | +2 |
| Lenda | 9–10 | d12 | d12 | +3 |

A progressão abaixo também vale (o autor reenviou as regras em 2026-12-26). Só as **faixas de patamar** da tabela original não valem: o autor confirmou as de cima.


- Nível 1: habilidade de perfil + habilidade de vocação.
- **Treinamento** nos níveis 3, 5, 7, 9 (e quando o mestre conceder): aprende uma habilidade nova ou aprimora uma que já conhece.
- **Aumento de atributo** nos níveis 4 e 8: +1 passo, até d12.
- Todo nível: PV/PD pela distribuição (ver `01`), **escolhida de novo a cada nível** (decisão do autor), + 2 pontos de perícia.

## Na ficha hoje

- **Nível** (1–10) no topo da ficha, com o **patamar** calculado ao lado (`data/patamares.ts`, `utils/nivel.ts`). O patamar não é salvo.
- O patamar limita os dados oferecidos em atributos e perícias. Um valor que já estava acima do limite fica como está, só não dá para escolher outro acima. Exceção da regra: Perito (ver `05`).
- O bônus em testes de ferimento e trauma só aparece na dica do nível: a ficha não rola esses testes.
- **Criar** e **Level up** (botão ao lado do nível, `components/levelup/`, regras em `utils/levelUp.ts`): acontecem na própria ficha, uma seção acesa por vez (barras, dados, lista de perícias, cartas), com prévia ao vivo. A ficha só muda ao confirmar. O level up dá só o que o nível alcançado prevê.
- Os PV/PD atuais sobem junto com o máximo. Aumentar Físico ou Emoção também soma a diferença do dado em PV ou PD.
- O aumento de atributo respeita o patamar: no nível 4, até d10; no 8, até d12.
- **Treinamento**: habilidades do próprio perfil, inclusive a principal (até o Máximo). O Treinamento dado pelo mestre fica na mesma faixa do level up, sem subir de nível.
- **Desfazer** o último level up, um por vez. Mudar o nível tocando no número só corrige o número, sem ganhos.
- O nível das habilidades de perfil (Base/Aprimorado/Máximo) também pode ser mudado à mão no cartão (`skill.rank`).

---

## Texto do autor (patamares)

Os níveis são agrupados em quatro patamares. Em termos narrativos, os patamares definem o tipo de história para a qual cada nível é adequado. Em termos de jogo, definem o dado máximo que você pode ter em atributos e perícias.

- **Iniciante.** Pessoas comuns. Se virem uma criatura do Outro Lado, devem correr. Do nível 1 ao 2. Dado máximo em perícias: d6.
- **Veterano.** Pessoas treinadas e calejadas. Se virem uma criatura do Outro Lado, podem tentar enfrentá-la. Do nível 3 ao nível 5. Dado máximo em perícias: d8.
- **Elite.** Mestres em suas áreas, com grande experiência e capacidade. Caçam criaturas do Outro Lado. Do nível 6 ao nível 8. Dado máximo em perícias: d10.
- **Lenda.** Campeões da humanidade, são a última linha de defesa contra o paranormal. Existem poucas lendas vivas e, quando uma cai, o mundo sofre um golpe terrível. Do nível 9 ao 10. Dado máximo em perícias: d12.

| Patamar | Iniciante | Veterano | Elite | Lenda |
|---|---|---|---|---|
| Dado máx. em atributos | d10 | d10 | d12 | d12 |
| Dado máx. em perícias | d6 | d8 | d10 | d12 |
| Bônus em testes de ferimento e trauma | +0 | +1 | +2 | +3 |

## Texto original

**– NÍVEIS –**  
A tabela a seguir representa a progressão do personagem baseada em seu nível:

| Patamar | Nível | Habilidades | Aumentos de atributo | Pontos de perícia | Valor máximo de perícia |
| ----- | ----- | :---: | :---: | :---: | :---: |
| Iniciante | 1 | Habilidade de Perfil; Vocação | \- | 2 pontos | d6 |
|  Veterano  | 2 | \- | \- | 2 pontos | d8 |
|  | 3 | Treinamento | \- | 2 pontos | d8 |
|  | 4 | \- | Primeiro aumento de atributo | 2 pontos | d8 |
|  Elite  | 5 | Treinamento | \- | 2 pontos | d10 |
|  | 6 | \- | \- | 2 pontos | d10 |
|  | 7 | Treinamento | \- | 2 pontos | d10 |
|  Lenda  | 8 | \- | Segundo aumento de atributo | 2 pontos | d12 |
|  | 9 | Treinamento | \- | 2 pontos | d12 |
|  | 10 | \- | \- | 2 pontos | d12 |

A cada nível, todos os personagens recebem pontos de vida e determinação conforme a distribuição que escolheram, assim como dois pontos de perícia.

Além disso, níveis específicos também fornecem benefícios específicos:

**PATAMAR:**   
Conforme sobem de nível, personagens alcançam patamares de prestígio mais altos, o que os deixa mais capazes e mais resistentes. Existem 4 patamares: **Iniciante**, **Veterano**, **Elite** e **Lenda**. Conforme sobem de nível, os personagens também sobem de patamar conforme a tabela de progressão de nível. Cada patamar alcançado aumenta o limite máximo do valor que cada perícia pode ter, conforme a tabela a seguir:

| Patente | Valor máximo de perícia | Bônus na tabela de lesões/traumas |
| :---- | :---- | :---- |
| **INICIANTE** | d6 | \+0 |
| **VETERANO** | d8 | \+1 |
| **ELITE** | d10 | \+2 |
| **LENDA** | d12 | \+3 |

Além disso, rolagens na tabela de lesões e de traumas, assim como outras habilidades específicas, recebem bônus baseados no patamar do personagem.

**TREINAMENTO:**  
No nível 3 e a cada novo nível ímpar, o personagem recebe Treinamento. Você pode usar Treinamento para aprender uma habilidade nova ou para aprimorar uma habilidade que já conhece.   
Além disso, o mestre pode conceder Treinamento a um personagem caso ele passe por um grande período de aprendizado e esforço durante a campanha.

**AUMENTO DE ATRIBUTO:**   
Quando recebe essa habilidade, o personagem escolhe um de seus atributos para serem aumentados em um passo, até um máximo de d12.
