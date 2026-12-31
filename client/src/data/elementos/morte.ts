import type { PoderParanormal } from './tipos';

export const PODERES_MORTE: PoderParanormal[] = [
  {
    id: 'morte.escapar',
    grupo: 'morte',
    nome: 'Escapar da morte',
    texto: ['Uma vez por cena, quando algo ruim for acontecer com você, adie. Ponha um d4 no 4 e baixe 1 por rodada. No zero, acontece.'],
    afinidade: 'pode adiar o de um aliado.',
    limite: 'cena',
  },
  {
    id: 'morte.potencial',
    grupo: 'morte',
    nome: 'Potencial aprimorado',
    texto: ['Quando falhar, guarde um dos dados com o valor que saiu. Ele cresce 1 por rodada, até o máximo do dado. Use-o no lugar de um dado de outro teste da mesma cena.'],
    afinidade: 'cresce 2 por rodada.',
  },
  {
    id: 'morte.surto',
    grupo: 'morte',
    nome: 'Surto temporal',
    texto: [
      'Uma vez entre interlúdios, faça uma ação de interlúdio agora, em um piscar de olhos. No próximo interlúdio, mesmo que seja em outra missão, você tem uma ação a menos.',
      'Descansar e Relaxar contam como condição normal, e Consertar devolve só 1 ponto de armadura.',
    ],
    afinidade: 'pode antecipar as duas ações do interlúdio.',
    limite: 'interludio',
  },
  {
    id: 'morte.dilatacao',
    grupo: 'morte',
    nome: 'Dilatação temporal',
    texto: [
      'O jogador fala bem devagar, arrastando as palavras. Enquanto falar assim, o personagem vê o mundo mais devagar e tem +1 tentativa de defesa da ação defender-se.',
      'Além disso, quando o tempo for curto, ele aproveita melhor cada segundo: uma vez por rodada, tem uma tentativa a mais no que estiver fazendo, como outro palpite em um cadeado, outra chance em um hack ou outra perícia para investigar. Não vale para ataques.',
    ],
    afinidade: 'você pode se defender de quantos ataques quiser na rodada, e você pode dar a tentativa a mais a um aliado.',
  },
];
