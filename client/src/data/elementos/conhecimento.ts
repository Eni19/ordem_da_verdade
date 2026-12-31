import type { PoderParanormal } from './tipos';

export const PODERES_CONHECIMENTO: PoderParanormal[] = [
  {
    id: 'conhecimento.precognicao',
    grupo: 'conhecimento',
    nome: 'Precognição',
    texto: ['No início da rodada, gaste 1 PD, escolha um atributo e role o dado dele antes de decidir o que fazer. Seu próximo teste com esse atributo na rodada usa aquele valor. Você não é obrigado a fazer um teste que use o atributo.'],
    afinidade: 'escolha dois atributos.',
    custo: { recurso: 'pd', valor: 1 },
    limite: 'rodada',
  },
  {
    id: 'conhecimento.visao',
    grupo: 'conhecimento',
    nome: 'Visão do oculto',
    texto: ['O jogador fecha os olhos de verdade. Enquanto estiverem fechados, o personagem enxerga no escuro e tem +1d8 em Percepção, e outra pessoa lê os dados para ele. Também vê a aura paranormal das coisas e sente quando há algo paranormal por perto.'],
    afinidade: '+1d12, e vê através de paredes.',
  },
  {
    id: 'conhecimento.sensitivo',
    grupo: 'conhecimento',
    nome: 'Sensitivo',
    texto: ['Em um teste contra alguém que você vê, você pode gastar 2 PD e rolar a sua Emoção com a Emoção da pessoa, no lugar de atributo e perícia.'],
    afinidade: 'o dado de Emoção dela sobe um passo para você.',
    custo: { recurso: 'pd', valor: 2 },
  },
  {
    id: 'conhecimento.expansao',
    grupo: 'conhecimento',
    nome: 'Expansão de conhecimento',
    texto: [
      'Como ação de interlúdio, faça uma pergunta ao Outro Lado e role 4d6. Cada número que se repetir traz uma resposta por um sentido:',
      {
        tabela: {
          colunas: ['Repetiu', 'O que você recebe'],
          linhas: [
            ['6', 'Uma cena inteira ligada à resposta'],
            ['5', 'Uma imagem'],
            ['4', 'Sons ou vozes'],
            ['3', 'Uma sensação no corpo'],
            ['2', 'Um cheiro'],
            ['1', 'Um gosto'],
          ],
        },
      },
      'Se mais de um número se repetir, você recebe as duas informações. Se um número sair três vezes ou mais, o Outro Lado também pergunta algo, e você responde a verdade.',
    ],
    afinidade: 'role 5d6.',
  },
];
