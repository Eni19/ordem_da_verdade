# O Paranormal e o NEX

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 614–645 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- **NEX** 0–99%. A cada 10%: **+2 PV e +2 PD**.
- Poder paranormal em 10, 20, 30, 40, 60, 70, 80, 90, 99%. Alteração paranormal em 20, 40, 60, 80, 99%. **Afinidade** em 50%.
- Poder paranormal = aprender uma habilidade de elemento (ver `10`); com afinidade, pode gastar um poder para a versão de Afinidade.
- Afinidade = escolher Sangue, Morte, Energia ou Conhecimento: +1 passo num atributo, −1 em outro, habilidade e alterações próprias (ver `11`).

## Na ficha hoje

- NEX no círculo do painel de rituais, de 10 em 10% e, por enquanto, só até 60% (`NEX_LIMITE` em `utils/nex.ts`): PV, PD e poder paranormal de cada marco.
- Faltam alterações paranormais e Afinidade (o marco de 50% só dá PV e PD) — adiadas a pedido do autor.

---

## Texto original

# O Paranormal

O paranormal não vem pra realidade de maneira fácil. Entretanto, existem aqueles que utilizam do medo pra benefício próprio: os ocultistas. Essas pessoas propositalmente causam medo generalizado pra invocar as entidades do outro lado na realidade, cada um com suas próprias motivações. Portanto, pra combater essas manifestações, grupos que combatem as manifestações paranormais surgiram no mundo todo. Porém, não importa se você invoca ou combate as entidades, você está fadado a se expor ao paranormal, e o outro lado, apesar de ser uma arma poderosa, também é uma faca de dois gumes, e sempre encontrará um jeito de alterar a psique humana ao seu favor.

**ADENDO:**  
As regras apresentadas nesse capítulo são apenas uma base. Sinta-se livre pra alterar as habilidades e rituais apresentados aqui da forma que achar melhor pra sua mesa, seja nerfando, buffando ou criando novas opções de personagem.

# **– NÍVEL DE EXPOSIÇÃO PARANORMAL –**

Para medir o grau de exposição paranormal, é usado o NEX: uma escala que vai de 0% a 99% e mede o quanto da mente do personagem é tomada pelas entidades. A cada 10% de NEX, o personagem recebe \+2 PV e PD, além de benefícios específicos por NEX, conforme a tabela a seguir:

| NEX | Benefício |
| :---- | :---- |
| 10% | Poder paranormal |
| 20% | Poder paranormal, Alteração paranormal |
| 30% | Poder paranormal |
| 40% | Poder paranormal, Alteração paranormal |
| 50% | Afinidade |
| 60% | Poder paranormal, Alteração paranormal |
| 70% | Poder paranormal |
| 80% | Poder paranormal, Alteração paranormal |
| 90% | Poder paranormal |
| 99% | Poder paranormal, Alteração paranormal |

**PODER PARANORMAL:**   
Quando recebe um poder paranormal, um personagem  pode escolher uma habilidade de elemento pra aprender. Quando obtém afinidade, um personagem também passa a poder usar um poder paranormal para receber a versão aprimorada de uma habilidade de elemento.

**ALTERAÇÃO PARANORMAL:**   
Uma alteração paranormal representa o poder do outro lado de mudar uma pessoa, seja por bem ou por mal. Alterações paranormais anteriores a 50% de NEX são universais. A partir de 50% de NEX, quando o personagem adquire sua afinidade, as suas alterações paranormais passam a ser definidas pelo elemento da afinidade.

**AFINIDADE**:   
Existe mais do outro lado dentro de você do que da realidade. Você escolhe um perfil de afinidade entre Sangue, Morte, Energia e Conhecimento. Cada perfil de afinidade aumenta o valor de um atributo em um passo e diminui outro em um passo, além de conceder habilidades exclusivas, mas também penalidades.
