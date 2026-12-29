# Traços de armas e armaduras

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 469–561 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- **Traços de arma**: Alcance (curto/médio/longo), Arremessável, Arrombador (+2 passos para arrombar), Automática (rajada: 2 ataques, dano com RB), Carregado (+1 passo no 1º ataque da cena), Discreto, Explosivo (dado no máximo → rola outro igual como dano), Grande (duas mãos, pesa 2), Mira fatal (dado de mira vira d12), Requer munição, Trespassante (crítico ou derrubar → ataque extra).
- **Traços de armadura**: Barulhenta (−1 passo Furtividade), Bloqueia a visão (−1 passo Percepção), Pesada (−1 passo Atletismo e Acrobacia), Seguro.
- **Traços especiais** (aprimoramentos, +1 custo cada, máx. 3 por item): Afiada (+1 dano), Ameaçadora (crítico com 5+), Certeira (+1 no ataque), Cruel, Leve, Tática, Precisa, Mira telescópica; armadura: Ajustada, Leve, Resistente; outros: Kit médico aprimorado, Munição extra.

## Na ficha hoje

- **Traços de arma implementados** (2026-12-11, `utils/weapons.ts`). Com efeito automático: Afiada/Cruel, Certeira/Precisa, Ameaçadora (crítico no 19–20 do presságio), Explosivo, Automática (botão de rajada com RB), Grande (duas mãos), Leve, Mira telescópica e Munição extra. Só como lembrete: Arremessável, Arrombador, Carregado, Discreto, Mira fatal, Tática e Trespassante (avisa no crítico).
- Até 3 especiais por arma, sem repetir, +1 de custo cada; Cruel exige Afiada e Precisa exige Certeira (leitura do texto). Munição extra fica no pacote e não conta no limite.
- As antigas `tags` viraram "notas livres", sem efeito.
- **Traços de armadura** (2026-12-29): Barulhenta, Bloqueia a visão, Pesada e Seguro aparecem como lembrete na proteção; a ficha **não** reduz os passos das perícias. Faltam os especiais (Ajustada, Leve, Resistente).

---

## Texto original

**– LISTA DE TRAÇOS –**  
Armas e armaduras têm traços, habilidades únicas de cada arma que definem o seu estilo de jogo. Essa lista é apenas uma base, sinta-se livre pra criar os seus próprios traços e armas. A lista de todos os traços e seus devidos efeitos é a seguinte:

**Arma:**  
**Alcance X:**   
Esse traço é presente em todas as armas à distância e representa o quão longe os ataques com a arma podem alcançar. O valor de alcance pode ser um entre curto (ataca na mesma zona), médio (ataca com até uma zona de distância) ou longo (pode atacar qualquer zona dentro da área de combate).

**Arremessável:**   
A arma pode ser arremessada em alcance curto.

**Arrombador**:   
Sempre que faz um teste de arrombar com essa arma, você tem dois aumentos de passo.

**Automática**:   
Quando faz um tiro, você pode fazer um ataque de rajada. Se fizer isso, faz dois testes de ataque, mas soma a RB ao invés da RA no dano. 

**Carregado**:   
Ataques com essa arma são especialmente letais quando são impulsionados. Fornece um aumento de um passo no primeiro ataque da cena.

**Discreto**:   
A arma fornece um aumento de passo em qualquer teste para escondê-la e para atacar de forma furtiva.

**Explosivo**:   
O estrago causado por essa arma pode ser comparado ao de uma explosão. Sempre que fizer um ataque com essa arma e rolar o valor máximo em um dos dados do teste, role um dado do mesmo tamanho e adicione o resultado como dano bônus.

**Grande**:   
A arma precisa de duas mãos para ser usada e também conta como dois itens pra calcular seu peso. Além disso, tem uma redução de dois passos em todos os testes para escondê-la.

**Mira fatal**:   
Quando mira com essa arma, o dado bônus de mira se torna um d12.

**Requer munição**:   
Essa arma precisa de um pacote de munições pra funcionar, conforme as regras de munição.

**Trespassante**:   
Ao atacar com essa arma, se você tiver um acerto crítico ou se reduzir um alvo a 0 PV, você recebe um ataque extra.

**Armadura:**  
**Barulhenta**:   
Reduz a Furtividade em um passo enquanto estiver equipada.

**Bloqueia a visão**:   
Diminui a Percepção em um passo enquanto estiver equipada.

**Pesada**:   
Diminui Atletismo e Acrobacia em um passo enquanto estiver equipada.

**Seguro**:   
Se falhar num teste oposto de ataque mas o teste somar pelo menos 7, você reduz sua RB do dano sofrido.

**– TRAÇOS ESPECIAIS –**  
Traços especiais podem ser adicionados por meio de aprimoramentos, o que aumenta o custo da arma em um ponto. Cada arma ou armadura só pode ter, no máximo, 3 traços especiais, e nenhum traço pode ser repetido a menos que seja dito o contrário.  
**Arma:**   
**Afiada**:   
Essa arma é customizada pra causar o máximo de dor possível. Aumenta o bônus de dano em 1\.

**Ameaçadora**:   
Quando faz um ataque com essa arma, você consegue um sucesso crítico com valores 5 ou mais. 

**Certeira**:   
Essa arma tem acessórios que auxiliam na precisão. Recebe \+1 na rolagem de ataque.

**Cruel**:   
Essa arma causa ataques devastadores. Aumenta o bônus de afiada pra 2\.

**Leve**:   
Só pode ser aplicada em armas Grandes. A arma passa a contar como um unico item para calcular seu peso.

**Tática**:   
Não reduz passo de ataque ao sacar e atacar na mesma rodada

**Precisa**:   
Essa arma tem tecnologia de altíssima qualidade, o que providencia precisão extrema. Aumenta o bônus de certeira pra 2\.

**Mira telescópica**:   
Só pode ser aplicada em armas de fogo. Aumenta o alcance em um passo.

**Armadura:**  
**Ajustada**:   
Cancela o traço Barulhento.

**Leve**:   
Cancela o traço Pesado.

**Resistente**:   
Aumenta o total de espaços de armadura em 1\.

**Outros:**  
**Kit médico aprimorado**:   
Aumenta o valor do dado de cura do kit médico em um passo. Pode ser aplicado até 3 vezes.

**Munição extra**:   
Aumenta o valor do dado de munição de um pacote em um passo, até um máximo de d12.
