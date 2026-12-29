# Equipamento, riqueza, armas, armaduras e itens

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 401–468, linhas 562–583 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- **Riqueza e espaços de compra**: vale a **regra do autor** abaixo, não a do texto original (categoria 1 + patamar, 2 × riqueza pontos).

### Riqueza (fonte: autor, 2026-12-26, vigente)

Sete categorias; o personagem começa na 2. Cada uma dá espaços separados por preço:

| Categoria | I | II | III | IV | V | VI |
|---|---|---|---|---|---|---|
| 1. Pé-rapado | 2 | — | — | — | — | — |
| 2. Humilde (inicial) | 4 | 2 | — | — | — | — |
| 3. Classe média | 6 | 3 | 1 | — | — | — |
| 4. Confortável | 8 | 3 | 2 | 1 | — | — |
| 5. Abastado | 10 | 3 | 3 | 2 | 1 | — |
| 6. Rico | ∞ | 3 | 3 | 3 | 2 | 1 |
| 7. Magnata | ∞ | 3 | 3 | 3 | 3 | 2 |

- **Preços**: 0 nulo (sem limite, não ocupa espaço), I acessível, II elevado, III luxo, IV prestígio, V ultraexclusivo, VI inestimável.
- Um espaço serve para um item de preço **igual ou menor**.
- Os espaços valem por missão: a seleção pode ser trocada no início, e o que sobrar pode ser gasto durante o jogo. O que dá para carregar também limita.
- **Inventário**: carrega itens = valor de Físico; acima disso sobrecarregado (−1 passo em Físico); máximo absoluto = 2 × Físico. Arma Grande conta como 2 itens.
- **Armas**: simples/marciais × corpo a corpo/distância; cada uma tem custo, **bônus de dano (somado à RA)** e traços. Tabelas abaixo.
- **Armaduras**: dão **pontos de armadura (PA)**; gastar 1 PA (ação livre) reduz um dano em 10. Consertar no interlúdio recupera os PA.
- **Itens gerais**: utensílio/vestimenta (+1 passo numa perícia), kit médico (usos pelo dado de Medicina; ação: cura 2d4), granadas (3 por item), pacote de munição (**Dado de Munição** d8, rolado no fim da cena; 1 = −1 passo; abaixo de d4 acaba).

## Na ficha hoje

- **Armas: implementadas** (2026-12-11, `utils/weapons.ts` + `data/weapons.ts`): catálogo das quatro tabelas, dano = RA + bônus, custo base + traços especiais, e alcance. O crítico continua no d20 de presságio e não muda o dano (decisão do autor).
- **Munição: implementada na mochila** (2026-12-27, `utils/ammo.ts`; texto confirmado pelo autor): caixa de munição e projétil representam o Dado de Munição, e arma que requer munição só atira com ela na mochila. A ficha rola e desce o dado; quando rolar (fim de cena, falha crítica) é com o mestre. Falta: munição de tipos diferentes, ligada a uma arma específica (hoje qualquer pacote serve para qualquer arma).
- O inventário continua o grid estilo Tetris (decisão do autor), agora **sem sobrecarga**. O limite de itens por Físico não foi implementado.
- **Riqueza: implementada como guia** (2026-12-26, `utils/riqueza.ts` + `data/riqueza.ts`): categoria ajustada à mão, espaços por preço e preço de cada item **preenchido pelo jogador** (`preco`, na bancada do item). Passar dos espaços só gera aviso. Os itens do catálogo não têm preço (virá com o catálogo completo) e não há controle de missão (a mesa cuida). O custo antigo das armas (base + aprimoramentos) continua na bancada, separado do preço.
- **Pontos de armadura: implementados** (2026-12-29, `utils/armor.ts`). Ambientação moderna (decisão do autor): roupa resistente (1 PA), colete balístico (2 PA, Barulhenta), colete tático com placas (3 PA, Barulhenta e Pesada), capacete balístico (+1, Bloqueia a visão) e escudo tático (0 PA, Seguro). A **Evasão foi removida**. Só conta a proteção equipada: corpo em Vestimenta, capacete em Acessório, escudo em Ferramenta. O símbolo ao lado da vitalidade gasta 1 PA (o jogador desconta o dano) e "Consertar", no slot, devolve os pontos da peça. No catálogo: jaqueta e casaco de couro e colete balístico; os outros modelos se montam em "Item em branco" (falta arte).
- Faltam: utensílios/vestimentas, kit médico e granadas.

---

## Texto original

# Equipamento

Uma das partes mais importantes pro sucesso de uma missão é o preparo, e nada mais importante pro preparo do que a seleção de equipamentos.

**Riqueza:**  
Todos os personagens tem uma categoria de riqueza. Inicialmente, essa categoria é igual à 1, \+1 por patamar acima de Iniciante (+1 pra Veterano, \+2 pra Elite e \+3 pra Lenda). Outras habilidades podem aumentar a categoria de riqueza de um personagem. 

**Espaços de compra:**  
Espaços de compra são uma abstração do dinheiro que cada personagem tem para todas as suas despesas. A maioria dos itens comuns do dia a dia dos personagens tem custo 0, então não ocupam nenhum espaço de compra. A maioria dos equipamentos dos personagens tem um custo entre 1 e 3, mas podem chegar a valores maiores com modificações e aprimoramentos.  
A quantidade de pontos de compra que um personagem tem é igual ao dobro da sua categoria de riqueza.

**Limite de inventário:**  
Um personagem pode carregar uma quantidade de itens igual ao seu valor em Físico. Se ficar sobrecarregado, sofre \-1 passo em físico. O máximo absoluto de peso que um personagem pode carregar é igual ao dobro do seu físico.

**– LISTA DE ITENS –**  
**Armas:**  
Armas são a base de um combate. As armas são divididas entre simples e marciais e também entre armas corpo a corpo e a distância. Cada uma dessas separações tem uma tabela própria. Além disso, cada arma tem um custo, um bônus de dano, que é somado ao RA do ataque para calcular o dano causado, e uma quantidade de traços, que são habilidades específicas de cada arma.  
**Armas corpo a corpo simples:**

| Nome | Custo | Bônus de dano | Traço |
| :---- | :---- | :---- | :---- |
| Faca | 0 | 0 | Discreta |
| Porrete | 1 | \+1 | \- |
| Machadinha | 1 | \+1 | Arremessável |
| Lança | 2 | \+2 | Carregada, Grande |
| Pé de cabra | 1 | \+1 | Arrombador |

**Armas corpo a corpo marciais:**

| Nome | Custo | Bônus de dano | Traço |
| :---- | :---- | :---- | :---- |
| Martelo | 2 | \+3 | Grande |
| Montante | 2 | \+3 | Grande  |
| Machado de guerra | 3 | \+3 | Grande, Trespassante |
| Espada longa | 2 | \+2 | \- |

**Armas à distância simples:**

| Nome | Custo | Bônus de dano | Traço |
| :---- | :---- | :---- | :---- |
| Besta | 0 | 0 | Alcance curto, Discreta, Requer munição |
| Funda | 1 | \+1 | Alcance curto, Discreta, Requer munição |
| Arco curto | 1 | \+1 | Alcance curto, Discreto, Requer munição |
| Pistola | 1 | \+2 | Alcance curto, Requer munição |
| Rifle de caça | 2 | \+3 | Alcance médio, Grande, Requer munição |

**Armas à distância marciais:**

| Nome | Custo | Bônus de dano | Traço |
| :---- | :---- | :---- | :---- |
| Arco longo | 1 | \+1 | Alcance curto, Discreto, Requer munição |
| Espingarda | 2 | \+2 | Alcance curto, Explosiva, Requer munição |
| Metralhadora | 3 | \+3 | Alcance médio, Automática, Requer munição |
| Sniper | 3 | \+3 | Alcance longo, Mira fatal, Requer munição |

**Armaduras:**  
Armaduras tem uma mecânica especial: os pontos de armadura.  
Cada tipo de armadura fornece uma quantidade específica de pontos de armadura.  
Quando sofrer dano, você pode gastar 1 ponto de armadura como ação livre pra reduzir esse dano em 10\.

| Nome | Custo | nº de PA | Traço |
| :---- | :---- | :---- | :---- |
| Armadura de couro batido | 1 | 1 | \- |
| Cota de malha | 2 | 2 | Barulhenta |
| Armadura de placas | 3 | 3 | Barulhenta, Pesada |
| Capacete | 1 | \+1 | Bloqueia visão |
| Escudo | 1 | 0 | Seguro |

**– ITENS GERAIS –**

| Nome | Custo |
| :---- | :---- |
| Utensílio e Vestimenta | 1 |
| Kit médico | 1 |
| Granada de fumaça | 1 |
| Granada de fragmentação | 1 |
| Pacote de munição | 1 |

**Utensílios e vestimentas**:   
Um utensílio é um item que ajuda em testes de uma perícia específica. Especifique a perícia que o utensílio aprimora quando comprá-lo. Enquanto estiver empunhando o utensílio, você recebe um aumento de passo na perícia específica (máximo d12). Uma vestimenta funciona exatamente como um utensílio, exceto que deve ser vestido ao invés de empunhado.

**Kit médico**:   
O kit médico é um item consumível com uma quantidade de usos dependente do valor de medicina do personagem que o comprou (1 uso pra d4, 2 usos pra d6, 3 usos pra d8, por aí vai).  
Um personagem pode usar uma ação e aplicar o kit médico em um aliado, o que recupera 2d4 PVs do alvo.

**Granadas**:   
Cada item Granada representa 3 granadas, sejam elas de fumaça, fragmentação ou outro tipo. Granadas de fumaça fornecem ocultação total em uma área em alcance curto com raio 6m por 1d4 rodadas. Uma granada de fragmentação precisa de um teste de Pontaria para ser arremessada, causando RA+5 de dano em uma área de raio 6m em alcance curto.

**Pacote de munição**:   
Um pacote de munição responsável por abastecer uma arma específica. Ao invés de contar cada bala do pente, você recebe um Dado de Munição, que inicialmente é um d8. Ao fim de cada cena em que usou munição do pacote, você rola o Dado de Munição, e caso o valor rolado seja 1, o dado sofre uma redução de passo. Se o passo do Dado de Munição fosse ser diminuído para menos de 1d4, a munição acaba. Além disso, se você rolar uma falha crítica em um teste de ataque, o mestre também pode reduzir um passo do Dado de Munição. Se você tiver mais de um pacote de munição do mesmo tipo, você não recebe Dados de Munição adicionais, mas o seu dado de munição aumenta em um passo.
