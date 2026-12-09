# Habilidades de elemento

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 647–713 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- **Geral**: Aprender ritual (máx. rituais = metade da Mente), Resistência elemental (5/10).
- **Sangue**: Arma de sangue, Sangue de ferro (Físico conta 2× nos PV), Sangue fervente (+1/+2 passos em Físico abaixo da metade dos PV), Sangue vivo (cura 2/5 PV por rodada até a metade).
- **Morte**: Escapar da morte, Golpe entrópico (+1d8/1d12 dano, perde PV igual), Potencial aprimorado (Emoção conta 2× nos PD), Surto temporal (5 PD → ação extra).
- **Conhecimento**: Expansão de conhecimento (habilidade de outro perfil), Precognição, Sensitivo (+1d8 social), Visão do oculto (+1d8 Percepção).
- **Energia**: Afortunado (2 PD: re-rolar um 1), Golpe de sorte (dois máximos = crítico), Manipular entropia, Número da sorte.
- Cada uma tem versão de **Afinidade** (exige afinidade com o elemento).

## Na ficha hoje

- Não implementado. Formato parecido com as habilidades de perfil: daria para reusar o catálogo (`catalogId` + `rank`, com rank "afinidade").

---

## Texto original

## **– HABILIDADES DE ELEMENTO–** 

Quando obtém um Poder paranormal, você aprende uma habilidade de elemento: uma habilidade especialmente poderosa, mas que vem com os seus custos por meio de alterações paranormais graduais. 

### **GERAL**:

Aprender ritual:  
Escolha um ritual de qualquer elemento. Você aprende esse ritual. Você pode escolher essa habilidade múltiplas vezes, aprendendo um ritual diferente cada vez, mas só pode ter um número de rituais conhecidos igual à metade da sua Mente. **Afinidade**: Escolha um ritual que aprender com essa habilidade. Esse ritual se torna seu ritual predileto, e a PA pra conjurar esse ritual é reduzida em 5 pra você.

Resistência elemental:  
Escolha um elemento. Você recebe 5 de resistência a dano do elemento escolhido. **Afinidade**: A resistência aumenta pra 10 pontos.

### Habilidades de **Sangue**:

Arma de sangue:  
Você pode gastar 2 PV pra manifestar uma arma de sangue do seu braço, que causa RA+2 de dano de sangue. **Afinidade:** Você pode invocar a arma sem custo e o seu dano aumenta pra RA+4.

Sangue de ferro:  
Você é significativamente mais resistente que o normal. Você adiciona o seu valor de Físico aos seus pontos de vida duas vezes, ao invés de uma vez só. **Afinidade:** Você recebe \+d6 em testes de vigor.

Sangue fervente:  
A adrenalina do combate impulsiona suas capacidades. Se tiver menos da metade dos seus pontos de vida, seu atributo de Físico e todas as perícias baseadas em Físico tem um aumento de passo. **Afinidade:** O atributo e as perícias recebem dois aumentos de passo.

Sangue vivo:  
A entidades do Sangue impulsiona a adrenalina no seu corpo em situações perigosas. Enquanto estiver com metade ou menos dos seus PV máximos, você recupera 2 PV no início de todas as rodadas. Essa cura não pode aumentar sua vida acima da metade. **Afinidade:** A cura passa a ser 5 PV por rodada.

### Habilidades de    **Morte**:

Escapar da morte:  
Quando zerar vida pela primeira vez em uma cena de conflito, ao invés disso você fica com 1 de vida. **Afinidade:** Além do efeito base, na primeira vez em cada cena que rolar na tabela de lesões, você tem um 20 natural automático.

Golpe entrópico:  
Você usa parte da sua própria energia potencial pra aprimorar os efeitos de um golpe. Você pode, uma vez por rodada, adicionar 1d8 no dano de um de seus ataques, porém, você também perde PV igual ao dano extra causado. **Afinidade:** o dano extra se torna 1d12.

Potencial aprimorado:  
A entidade da Morte te deixa cada vez mais apático ao Medo. Você adiciona o seu valor de Emoção aos seus pontos de determinação duas vezes, ao invés de uma vez só. **Afinidade:** Você recebe \+d6 em testes de disciplina.

Surto temporal:  
Uma vez por cena, você pode gastar 5 PD pra receber uma ação adicional no seu turno. **Afinidade:** Você pode usar essa habilidade uma vez por rodada.

### Habilidades de            **Conhecimento**:

Expansão de conhecimento:  
A entidade do Conhecimento expande os limites da sua própria personalidade. Você recebe uma habilidade de um perfil que não é o seu. **Afinidade**: Escolha entre receber uma segunda habilidade de um perfil que não é o seu ou receber a versão aprimorada da habilidade que aprendeu anteriormente.

Precognição:  
Você possui um sexto sentido que acelera seu tempo de reação. Em combate, se você usar uma ação pra se defender, você pode se defender de quantos ataques quiser na rodada. **Afinidade:** Você recebe os benefícios de se defender constantemente, sem precisar gastar uma ação.

Sensitivo:  
Você recebe \+1d8 em testes de intimidar, enganação e persuasão. **Afinidade:** Qualquer ser que tente usar um desses testes contra você tem o valor da perícia diminuido em um passo.

Visão do oculto:  
Você não enxerga pelos seus olhos. Você recebe \+1d8 em todos os testes de percepção e enxerga no escuro. **Afinidade:** Você recebe \+1d12 em percepção e sente pessoas até mesmo através de paredes.

### Habilidades de **Energia**:

Afortunado:  
Uma vez por rodada, você pode pagar 2 PD pra rolar novamente um resultado 1 em um dado. **Afinidade:** Você pode usar essa habilidade quantas vezes quiser na rodada.

Golpe de sorte:  
Se dois dados rolarem o valor máximo em um teste, ele é considerado crítico pra você, mesmo que os valores sejam diferentes. **Afinidade:** Você tem um sucesso crítico em qualquer teste que role dados iguais, mesmo que não seja maior que 6, exceto falhas críticas. 

Manipular entropia:  
Nada agrada mais a entidade da Energia como a possibilidade de uma falha ainda maior. Quando um ser em alcance curto faz um teste, você pode gastar 2 PD pra fazer o alvo rolar novamente o dado mais alto desse teste. **Afinidade**: Além do normal, você pode gastar 4 PD pra ver todos os dados rolados do teste e escolher quantos dados quiser para serem rolados novamente.

Número da sorte:  
Você recebe um número da sorte, que começa como um 7 em toda sessão. Você pode trocar o valor de um dos dados de um teste pelo seu número da sorte. O número que você trocou se torna o seu novo número da sorte. **Afinidade:** você pode trocar o seu número da sorte por valores rolados por qualquer ser na mesma cena.
