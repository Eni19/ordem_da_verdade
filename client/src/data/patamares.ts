// Patamares (regra do autor: docs/regras/engenharia-reversa/03-niveis-e-progressao.md).
// O nível (1 a 10) define o patamar; o patamar define o dado máximo de atributos e perícias.

export type Patamar = 'iniciante' | 'veterano' | 'elite' | 'lenda';

export interface PatamarInfo {
  id: Patamar;
  nome: string;
  /** Primeiro e último nível do patamar. */
  niveis: [number, number];
  dadoAtributo: number;
  dadoPericia: number;
  /** Bônus em testes de ferimento e trauma (a ficha não rola esses testes: só mostra). */
  bonusFerimento: number;
}

export const PATAMARES: readonly PatamarInfo[] = [
  { id: 'iniciante', nome: 'Iniciante', niveis: [1, 2], dadoAtributo: 10, dadoPericia: 6, bonusFerimento: 0 },
  { id: 'veterano', nome: 'Veterano', niveis: [3, 5], dadoAtributo: 10, dadoPericia: 8, bonusFerimento: 1 },
  { id: 'elite', nome: 'Elite', niveis: [6, 8], dadoAtributo: 12, dadoPericia: 10, bonusFerimento: 2 },
  { id: 'lenda', nome: 'Lenda', niveis: [9, 10], dadoAtributo: 12, dadoPericia: 12, bonusFerimento: 3 },
];

export const NIVEL_MIN = 1;
export const NIVEL_MAX = 10;
