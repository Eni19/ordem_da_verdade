// Graus de relação (regra do autor: docs/regras/engenharia-reversa/14-relacoes.md).
// Cada grau tem o seu dado, um passo acima do anterior, e repete os benefícios do grau de baixo
// com o dado maior. Laços positivos e negativos usam a mesma tabela (a ficha não distingue).

export type RelacaoGrau = 1 | 2 | 3 | 4;

/** Benefícios de invocar uma relação. Só `teste` é automático (o dado entra no próximo teste). */
export type RelacaoEfeito = 'teste' | 'ajudar' | 'motivar' | 'acao-extra';

export interface RelacaoGrauInfo {
  grau: RelacaoGrau;
  nome: string;
  /** Faces do dado do grau: +dX no teste ligado à pessoa e na ajuda. */
  dado: number;
  /** Dados de PD que a pessoa recupera ao ser motivada (null = o grau não motiva). */
  motivar: number[] | null;
  /** Pessoa em perigo: uma ação extra no turno, usada para ajudá-la. */
  acaoExtra: boolean;
  descricao: string;
}

export const RELACAO_GRAUS: readonly RelacaoGrauInfo[] = [
  {
    grau: 1,
    nome: 'Afinidade',
    dado: 6,
    motivar: null,
    acaoExtra: false,
    descricao: 'Um laço tênue, mas real: um ponto de calor em um mundo frio.',
  },
  {
    grau: 2,
    nome: 'Vínculo',
    dado: 8,
    motivar: [4, 4],
    acaoExtra: false,
    descricao: 'Uma união profunda, construída com tempo e presença.',
  },
  {
    grau: 3,
    nome: 'Conexão',
    dado: 10,
    motivar: [4, 6],
    acaoExtra: false,
    descricao: 'Entre o vínculo e a devoção.',
  },
  {
    grau: 4,
    nome: 'Devoção',
    dado: 12,
    motivar: [6, 6],
    acaoExtra: true,
    descricao: 'Uma ligação absoluta: alguém por quem você iria até o inferno.',
  },
];

export const RELACAO_GRAU_MIN: RelacaoGrau = 1;
export const RELACAO_GRAU_MAX: RelacaoGrau = 4;
