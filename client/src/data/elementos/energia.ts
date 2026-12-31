import type { PoderParanormal } from './tipos';

export const PODERES_ENERGIA: PoderParanormal[] = [
  {
    id: 'energia.afortunado',
    grupo: 'energia',
    nome: 'Afortunado',
    texto: ['Uma vez por cena, quando um ser em alcance curto fizer um teste, gaste 1 PD e desafie quem o controla para um jokenpô. Se você vencer, o maior dado dele fica igual ao menor. Se perder, isso acontece com o seu próximo teste. Empate repete. Dados igualados pelo Afortunado não causam crítico.'],
    afinidade: 'uma vez por rodada.',
    custo: { recurso: 'pd', valor: 1 },
    limite: 'cena',
  },
  {
    id: 'energia.sorte',
    grupo: 'energia',
    nome: 'Golpe de sorte',
    texto: ['Se dois dados seus rolarem o valor máximo em um teste, ele é crítico, mesmo que os valores sejam diferentes.'],
    afinidade: 'quaisquer dados iguais são um sucesso crítico, mesmo abaixo de 6, exceto em falhas críticas.',
  },
  {
    id: 'energia.causalidade',
    grupo: 'energia',
    nome: 'Causalidade fortuita',
    texto: [
      'O acaso protege você das consequências, só para ver até onde você arrisca. Uma vez por cena, ponha um d6 na mesa: é a base da sua torre. Enquanto ela estiver de pé, quando falhar em um teste, você pode desafiar a sorte: gaste 1 PD, que nunca volta, e role 1d6 para saber qual dado empilhar. Se o formato já estiver na torre, role de novo.',
      { tabela: { colunas: ['1', '2', '3', '4', '5', '6'], linhas: [['d4', 'd6', 'd8', 'd10', 'd12', 'd20']] } },
      {
        itens: [
          { nome: 'Se a torre aguentar', texto: 'você falhou e gastou sua ação, mas por sorte não pagou por isso. Você não perde PV, PD, tentativas nem usos de itens, e recupera o que gastou em habilidades nesse teste. Uma falha crítica vira falha comum.' },
          { nome: 'Se cair', texto: 'a sorte cobra: a falha é crítica, você paga todos os custos e o efeito acaba.' },
        ],
      },
      'A torre fica montada até o fim da cena. Se você a derrubar sem querer, o efeito acaba e seu próximo teste é uma falha crítica. Se precisar dos dados, desmonte a torre, anote os formatos e remonte-a antes de empilhar de novo. Não protege contra o dano de ataques.',
    ],
    afinidade: 'você também pode empilhar pela falha de um aliado, que recebe a proteção.',
    limite: 'cena',
  },
  {
    id: 'energia.numero',
    grupo: 'energia',
    nome: 'Número da sorte',
    texto: ['Seu número da sorte começa em 7 em toda sessão. Você pode trocar o valor de um dado de um teste pelo seu número da sorte, e o valor trocado vira o novo número.'],
    afinidade: 'você pode trocar o seu número por valores rolados por qualquer ser na mesma cena.',
  },
];
