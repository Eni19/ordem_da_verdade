import type { PoderParanormal } from './tipos';

export const PODERES_SANGUE: PoderParanormal[] = [
  {
    id: 'sangue.arma',
    grupo: 'sangue',
    nome: 'Arma de sangue',
    texto: ['Gaste 2 PV e molde seu sangue em uma arma (dano RA+2) ou em uma ferramenta (+1 passo no teste), como gazua, gancho ou pé de cabra.'],
    afinidade: 'sem custo, e passa a RA+4 ou +2 passos.',
    custo: { recurso: 'pv', valor: 2 },
  },
  {
    id: 'sangue.fervente',
    grupo: 'sangue',
    nome: 'Sangue fervente',
    texto: ['Com menos da metade dos PV, todo dado seu que cair no valor máximo ferve: role de novo e some.'],
    afinidade: 'ferve mesmo sem estar ferido.',
  },
  {
    id: 'sangue.vivo',
    grupo: 'sangue',
    nome: 'Sangue vivo',
    texto: [
      'Seu sangue derramado continua vivo. Sempre que algo ferir você, ponha um d4 na mesa, até três. Você pode gastar uma ação para absorver tudo: role os dados e cure o total.',
      'Quando o perigo passa, o sangue seca e os dados somem. Pagar PV por vontade própria não conta.',
    ],
    afinidade: 'os dados viram d6.',
  },
  {
    id: 'sangue.presa',
    grupo: 'sangue',
    nome: 'Espreitar a presa',
    texto: [
      'Escolha uma presa e ponha um d4 na mesa. Quanto mais você a estuda, mais o dado cresce. Ele sobe um passo na primeira vez que você consegue cada uma destas coisas:',
      {
        itens: [
          { nome: 'Sangue', texto: 'você a fere.' },
          { nome: 'Rastro', texto: 'você descobre onde ela se esconde ou por onde passa.' },
          { nome: 'Instinto', texto: 'você descobre o que ela quer ou o que ela teme.' },
          { nome: 'Ponto fraco', texto: 'você descobre como feri-la melhor ou o que a detém.' },
        ],
      },
      'Em um teste contra a presa, role esse dado junto e, se quiser, use o resultado dele no lugar de um dos seus. O primeiro uso em cada cena é grátis, os outros custam 1 PD. Trocar de presa recomeça a caçada.',
    ],
    afinidade: 'o dado começa em d8 e vai até d12.',
  },
];
