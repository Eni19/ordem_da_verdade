# Vocações

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 303–399 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- Cada personagem tem 1 vocação que dá 1 habilidade (com versão Aprimorada via Treinamento). Com Treinamento, pode aprender a habilidade de **qualquer** vocação.
- Padrões recorrentes (bons candidatos a automação genérica):
  - **Gastar PD por dado bônus num tipo de teste**: Artista/Atleta/Cientista (2 PD → +1d4 em testes de Emoção/Físico/Mente; Aprim. 4 PD → +1d8), Hacker (3 PD → +1d8), Infiltrador (3 PD → +1d8 em Crime/Furtividade), Operário e Policial (2 PD → +1d6; Aprim. 4 PD → +1d10).
  - **Bônus fixo em recurso máximo**: Desgarrado (+6/+12 PV), Resoluto (+6/+12 PD), Magnata (+1/+2 riqueza).
  - **Aumento de passo**: Dedicado (perícia começa d10/d12), Estudante (1 PD: +1 passo de atributo num teste), Explorador (+1/+2 passos abaixo da metade dos PV).
  - **Bônus em lesão/trauma**: Inquebrável (+1d8/+1d12).
  - **Dano**: Guerreiro, Militar (+2 dano e proficiência), Lutador (desarmado RA+1/RA+3).
- Talentoso troca a vocação por uma habilidade de perfil; Ocultista começa com habilidade paranormal ou ritual.
- Lista com 30 vocações. Possível erro de digitação no original: o Aprimorado de **Guerreiro** fala em "armas de fogo" (igual ao Militar), mas a habilidade base é de armas corpo a corpo — confirmar com o autor.

## Na ficha hoje

- Não implementado: a ficha não tem campo de vocação. As habilidades podem ser cadastradas à mão na aba Habilidades.

---

## Texto original

# Vocações

Todo personagem tem uma Vocação: uma coisa que o personagem costuma fazer bem. As vocações podem ir desde Professor e Atleta até Teórico da Conspiração e Ocultista. Todo perfil fornece ao personagem uma habilidade única, que assim como outras habilidades, pode ser aprimorada por meio de Treinamento. Além disso, sempre que um personagem recebe Treinamento, pode escolher aprender a habilidade de qualquer Vocação. 

**LISTA DE VOCAÇÕES:**   
**Adestrador**: Parceiro animal:  
Você possui um parceiro animal que fornece \+d6 em testes de uma perícia à sua escolha. Porém, se o dado do seu parceiro rolar 1, ele terá se machucado e não poderá mais ajudá-lo pelo resto da cena. **Aprimorado**: o dado do parceiro se torna um d10.

**Artista**: Foco emocional:  
Quando faz um teste de Emoção, você pode gastar 2 PD pra somar \+1d4 nesse teste. **Aprimorado**: Além do normal, você pode gastar 4 PD pra receber \+1d8 no teste.

**Atleta**: Foco físico:  
Quando faz um teste de Físico, você pode gastar 2 PD pra somar \+1d4 nesse teste. **Aprimorado**:Além do normal, você pode gastar 4 PD pra receber \+1d8 no teste.

**Cientista**: Foco mental:  
Quando faz um teste de Mente, você pode gastar 2 PD pra somar \+1d4 nesse teste. **Aprimorado**: Além do normal, você pode gastar 4 PD pra receber \+1d8 no teste.

**Criminoso**: Mestre em invasões:  
Sempre que realizar um desafio de acesso pra destravar uma tranca, você imediatamente sabe o valor de 1 dos dados. **Aprimorado**: Você sabe dois dados.

**Dedicado**: Dedicação:   
Escolha uma perícia. O valor dessa perícia começa em 1d10 pra você. **Aprimorado**: A perícia se torna um d12.

**Desgarrado**: Calejado:  
Você recebe \+6 PV máximos adicionais. **Aprimorado**: O bônus se torna \+12.

**Engenheiro**: Obra prima:  
Você recebe um item especial de custo até 3 sem ter que gastar espaços de compra. **Aprimorado**: O seu item especial não tem mais limite de custo.  
**Estrategista**: Plano estratégico:  
Você pode gastar uma ação e 3 PD para elaborar um plano de ação. Faça um teste de Aptidão (Guerra) contra DT 7\. Se passar, você e os seus aliados recebem d6, \+d6 para cada 3 pontos pelos quais o resultado do teste exceder a DT, que podem gastar em quaisquer testes até o fim da cena. **Aprimorado**: os dados se tornam um d8.

**Estudante**: Empenho:  
Você pode gastar 1 PD pra aumentar um atributo em um passo pra um único teste. **Aprimorado**: Você pode gastar 3 PD pra aumentar tanto o seu dado de atributo quanto o de perícia em um passo por um único teste.

**Explorador**: Instinto de sobrevivência:  
Você recebe um aumento de passo em todos os seus testes caso esteja com menos da metade da sua vida. **Aprimorado**: Você passa a receber dois aumentos de passo sob essas condições.

**Ferreiro**: O segredo do aço:  
Você sabe usar equipamentos marciais. Além disso, se estiver usando um item que forneça pontos de armadura, o item fornece um ponto de armadura adicional. **Aprimorado**: o bônus de PA se torna \+2.

**Guerreiro**: Golpe pesado:  
Você tem uma aptidão nata pra porradaria. Você recebe proficiência e \+2 em dano com armas corpo-a-corpo marciais. **Aprimorado**: Você recebe \+4 de dano com armas de fogo.

**Hacker**: Quebrar códigos:  
Você pode gastar 3 PD pra receber \+1d8 em qualquer teste que envolva tecnologia ou sistemas. Além disso, sempre que fizer um hack técnico, você considera o seu resultado como sendo uma categoria de dificuldade abaixo do normal. **Aprimorado**: O bônus aumenta pra 1d12.

**Herborista**: Arsenal de herborista:  
Você possui uma pequena bolsa contendo preparados medicinais feitos com ervas, óleos e mel. Para usar o item, escolha um alvo e gaste uma ação. Cada item é de uso único.  
**– Tônico de urtiga-feroz:** Uma mistura viscosa de sabor amargo, capaz de fortalecer quem a consome. O alvo recebe aumento de passo no atributo Físico por uma cena.  
**– Bálsamo de confrei:** Uma pasta grossa e mal-cheirosa feita para passar nos ferimentos. O alvo recupera 2d4 PV (se for outro ser, ele precisa ficar parado nesta rodada).  
**– Pote de vespas:** Um pote quebradiço contendo vespas furiosas. Faça um teste de Sobrevivência para fazer um ataque à distância, com dano RA+1. Se o alvo sobreviver, perde sua próxima ação espantando as vespas.  
**Aprimorado**: aumenta um passo de dado do bônus do tônico e dos dados de cura do bálsamo. O dano do pote de vespas se torna RA+3.

**Infiltrador**: Sorrateiro:  
Quando faz um teste de crime ou furtividade, você pode gastar 3 PD pra receber \+1d8 nesse teste. **Aprimorado**: o dado bônus se torna 1d12.

**Inquebrável**: Eu sempre volto:  
Você recebe \+1d8 em testes de lesão e trauma. **Aprimorado**: o bônus se torna \+1d12.

**Lutador**: Mão pesada:  
Seus ataques desarmados causam RA+1 de dano. **Aprimorado**: Seus ataques desarmados causam RA+3 de dano.

**Magnata**/Aristocrata: Herança:  
Sua categoria de riqueza aumenta em 1\. **Aprimorado**: Sua categoria de riqueza passa a ser aumentada em 2\.

**Médico**: Técnica medicinal:  
Sempre que usa um efeito de cura, você cura \+3 de vida. **Aprimorado**: Você aprende a improvisar tratamentos médicos com poucos recursos. Você pode gastar uma ação e 2 PD para curar um aliado. Faça um teste de Medicina (DT 7). Se passar, você cura PV do aliado iguais à RA do teste. Você só pode usar este poder em um mesmo alvo uma vez por cena.

**Militar**: Para bellum:  
Você recebe proficiência e \+2 em dano com armas de fogo. **Aprimorado**: Você recebe \+4 de dano com armas de fogo.

**Ocultista**: Escolhido pelo outro lado:  
Você começa com uma habilidade paranormal ou ritual à sua escolha. **Aprimorado**: Você recebe a versão de Afinidade da habilidade que escolheu, mesmo que não tenha afinidade com o elemento da habilidade.

**Operário**: Ferramentas do trabalho:  
Com toda a sua experiência com ferramentas de trabalho, você aprendeu a como desferir impactos poderosos em pontos específicos de objetos. Talvez, com certo treinamento, você possa fazer o mesmo com as criaturas do outro lado. Você recebe proficiência com armas corpo-a-corpo marciais e quando ataca com uma dessas armas pode gastar 2 PD pra receber \+1d6 no teste. **Aprimorado**: Além do normal, você pode gastar 4 PD pra receber \+1d10 no teste.

**Policial**: Linha de tiro:  
Você recebe proficiência com armas de fogo e pode gastar 2 PD pra receber \+1d6 no teste. **Aprimorado**:Além do normal, você pode gastar 4 PD pra receber \+1d10 no teste.

**Professor**: Mentoria:  
Quando você ajuda um personagem, você pode fazer um teste da perícia que escolheu com dt 7\. Se passar, o personagem que você ajudou pode substituir o valor de um dos dados que rolou pela sua RA. **Aprimorado**: Você não precisa passar na DT pro seu aliado poder substituir o valor do dado.

**Religioso**: Palavras de fé:  
Sua fé  fervilhante tem o poder de inspirar qualquer um que esteja do seu lado, mesmo aqueles descrentes. Você pode gastar uma ação e 3 PD pra realizar um discurso inspirador. Faça um teste de Aptidão (religião) (DT 7). Se passar, todos os seus aliados que possam te ouvir em alcance curto recebem PD temporários igual à RA do teste até o fim da cena. **Aprimorado**: Sempre que você usar um efeito que cure PD ou que fornece PD temporários, você adiciona \+3 ao valor da cura. 

**Resoluto**: Resolução implacável:  
Você é firme em seus propósitos e recebe \+6 PD máximos adicionais. **Aprimorado**: O bônus aumenta pra \+12.

**Talentoso**: Talento:  
Ao invés de receber uma habilidade de vocação, você começa com uma habilidade de perfil. **Aprimorado**: você expande seus horizontes e recebe uma habilidade de um perfil que não é o seu.

**Teórico da conspiração**: Eu já sabia\!:  
Você já estudou todos esses fenômenos paranormais\! Sempre que sofrer dano emocional de um efeito paranormal, você diminui um passo do dado de dano. **Aprimorado**: Você considera o seu NEX como sendo 20% maior para calcular imunidade à presença perturbadora. 

**Trambiqueiro**: Impostor:  
Você pode até não saber o que tá fazendo, mas sabe muito bem fingir que sabe, e é isso que importa. Você pode gastar 2 PD pra substituir a perícia de qualquer teste por Enganação, sem trocar o atributo base. **Aprimorado**: Além do normal, quando usar essa habilidade, você também pode trocar o atributo base do teste por Emoção.
