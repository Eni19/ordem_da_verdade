// As 10 vocações (regra do autor: docs/regras/engenharia-reversa/05-vocacoes.md).
// Vocação = talento inato; não confundir com ocupação (o que o personagem faz), que é outro sistema.
// O personagem tem uma vocação, e a habilidade dela cresce sozinha com o patamar.

import type { Patamar } from './patamares';

export type VocacaoId =
  | 'cativante'
  | 'curandeiro'
  | 'focado'
  | 'marcial'
  | 'mentor'
  | 'observador'
  | 'perito'
  | 'resoluto'
  | 'robusto'
  | 'talentoso';

/** O que o jogador decide ao pegar a vocação. */
export type VocacaoEscolha = 'atributo' | 'pericia' | 'proficiencia' | 'poder-geral';

export interface VocacaoDefinition {
  id: VocacaoId;
  /** Resultado do d10 ao sortear a vocação. */
  d10: number;
  nome: string;
  /** Linha curta, para listas. */
  resumo: string;
  lema: string;
  /** Regra da habilidade, sem os valores que mudam com o patamar. */
  regra: string;
  /** Valor em cada patamar: é o total, não se soma ao do patamar anterior. */
  patamares: Record<Patamar, string>;
  /** Custo em cada patamar, quando a habilidade é paga. */
  custos?: Record<Patamar, string>;
  escolha?: VocacaoEscolha;
}

/** Valores em ordem: iniciante, veterano, elite, lenda. */
const porPatamar = (
  iniciante: string,
  veterano: string,
  elite: string,
  lenda: string,
): Record<Patamar, string> => ({ iniciante, veterano, elite, lenda });

export const VOCACOES: readonly VocacaoDefinition[] = [
  {
    id: 'cativante',
    d10: 1,
    nome: 'Cativante',
    resumo: '+1 ponto de relação por patamar.',
    lema: 'Você tem uma personalidade magnética e faz amigos com facilidade.',
    regra: 'Recebe pontos de relação extras e pode começar o jogo com +1 ponto de relação gasto.',
    patamares: porPatamar(
      '+1 ponto de relação',
      '+2 pontos de relação',
      '+3 pontos de relação',
      '+4 pontos de relação',
    ),
  },
  {
    id: 'curandeiro',
    d10: 2,
    nome: 'Curandeiro',
    resumo: 'Bônus em cura.',
    lema: 'Seu cuidado e atenção ajudam a curar feridas físicas ou mentais.',
    regra: 'Sempre que usa um efeito que cura PV ou PD, o efeito cura mais.',
    patamares: porPatamar('+2 PV ou PD', '+3 PV ou PD', '+4 PV ou PD', '+5 PV ou PD'),
  },
  {
    id: 'focado',
    d10: 3,
    nome: 'Focado',
    resumo: 'Bônus em testes de um atributo.',
    lema: 'Você se aprimorou muito em um aspecto de seu ser: corpo, mente ou alma.',
    regra: 'Escolha um atributo. Quando faz um teste dele, pode gastar PD para receber um dado de bônus.',
    patamares: porPatamar('+d4', '+d6', '+d8', '+d10'),
    custos: porPatamar('2 PD', '3 PD', '4 PD', '5 PD'),
    escolha: 'atributo',
  },
  {
    id: 'marcial',
    d10: 4,
    nome: 'Marcial',
    resumo: 'Proficiência com armas e bônus em ataques.',
    lema: 'Você possui sangue quente e espírito guerreiro.',
    regra:
      'Quando faz um teste de ataque, pode gastar PD para receber um dado de bônus. Recebe proficiência com armas históricas ou táticas, à sua escolha.',
    patamares: porPatamar('+d6', '+d8', '+d10', '+d12'),
    custos: porPatamar('2 PD', '3 PD', '4 PD', '5 PD'),
    escolha: 'proficiencia',
  },
  {
    id: 'mentor',
    d10: 5,
    nome: 'Mentor',
    resumo: 'Bônus em ajuda.',
    lema: 'Seus conselhos são úteis. Suas críticas, construtivas.',
    regra:
      'Quando ajuda outro personagem, pode fazer um teste da perícia usada contra DT 7. Se passar, o ajudado pode trocar um dos dados que rolou pela sua rolagem alta. A partir do veterano, recupera PD sempre que quem você ajudou passa em um teste relevante.',
    patamares: porPatamar('Sem recuperação de PD', 'Recupera 1 PD', 'Recupera 2 PD', 'Recupera 3 PD'),
  },
  {
    id: 'observador',
    d10: 6,
    nome: 'Observador',
    resumo: 'Bônus em ações de investigação.',
    lema: 'Nenhum detalhe escapa à sua atenção minuciosa.',
    regra:
      'Sempre que faz a ação investigar, pode escolher duas perícias da lista do ponto de interesse. Se escolher examinar, recebe um dado de bônus no teste.',
    patamares: porPatamar('Examinar: +d4', 'Examinar: +d6', 'Examinar: +d8', 'Examinar: +d10'),
  },
  {
    id: 'perito',
    d10: 7,
    nome: 'Perito',
    resumo: 'Aumento de passo em uma perícia.',
    lema: 'Você é o melhor em uma função específica.',
    regra:
      'Escolha uma perícia: o dado dela aumenta, mesmo acima do limite do patamar. O +1 do patamar lenda não conta para o limite de bônus numérico (com essa perícia, o máximo é +3).',
    patamares: porPatamar('Perícia em d8', 'Perícia em d10', 'Perícia em d12', 'Perícia em d12, +1'),
    escolha: 'pericia',
  },
  {
    id: 'resoluto',
    d10: 8,
    nome: 'Resoluto',
    resumo: '+3 PD por patamar.',
    lema: 'Você é o último a se dobrar em situações de desespero.',
    regra: 'Recebe pontos de determinação extras.',
    patamares: porPatamar('+3 PD', '+6 PD', '+9 PD', '+12 PD'),
  },
  {
    id: 'robusto',
    d10: 9,
    nome: 'Robusto',
    resumo: '+3 PV por patamar.',
    lema: 'Seu corpo resiste a ferimentos que matariam outras pessoas.',
    regra: 'Recebe pontos de vida extras.',
    patamares: porPatamar('+3 PV', '+6 PV', '+9 PV', '+12 PV'),
  },
  {
    id: 'talentoso',
    d10: 10,
    nome: 'Talentoso',
    resumo: 'Recebe um poder geral.',
    lema: 'As pessoas se admiram com sua desenvoltura em uma atividade específica.',
    regra: 'Recebe um poder geral à sua escolha e, no patamar elite, um segundo.',
    patamares: porPatamar('1 poder geral', '1 poder geral', '2 poderes gerais', '2 poderes gerais'),
    escolha: 'poder-geral',
  },
];
