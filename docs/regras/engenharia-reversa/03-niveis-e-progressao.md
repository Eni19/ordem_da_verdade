# Níveis, patamares e progressão

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 151–188 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

| Patamar | Níveis | Perícia máx. | Bônus lesão/trauma | Riqueza (ver `06`) |
|---|---|---|---|---|
| Iniciante | 1 | d6 | +0 | 1 |
| Veterano | 2–4 | d8 | +1 | 2 |
| Elite | 5–7 | d10 | +2 | 3 |
| Lenda | 8–10 | d12 | +3 | 4 |

- Nível 1: habilidade de perfil + habilidade de vocação.
- **Treinamento** nos níveis 3, 5, 7, 9 (e quando o mestre conceder): aprende uma habilidade nova ou aprimora uma que já conhece.
- **Aumento de atributo** nos níveis 4 e 8: +1 passo, até d12.
- Todo nível: PV/PD pela distribuição (ver `01`) + 2 pontos de perícia.

## Na ficha hoje

- Nada disso existe na ficha ainda (sem nível/patamar). O nível das habilidades de perfil (Base/Aprimorado/Máximo) já existe no cartão (`skill.rank`), mas não há contagem de Treinamentos.

---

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
