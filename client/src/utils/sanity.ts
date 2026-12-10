// Insanidade (docs/regras/engenharia-reversa/13-insanidade.md, fonte: autor).
//
// - Reserva de Sanidade: dados consumíveis. Pode ter dados de tamanhos diferentes ao mesmo
//   tempo (depois de Forçar o Limite), por isso é guardada como contagem por tamanho.
// - Grau de Insanidade: 0 São (8d4) … 5 À Beira da Ruptura (3d20).
// - Teste de Sanidade: o jogador aposta ≥ 1 dado; os apostados saem sempre. O jogador compara
//   a soma com o Dado de Horror do mestre de cabeça e informa se resistiu ou falhou.
// - Reserva vazia: o próximo teste falha sozinho, sobe 1 grau e enche a reserva do novo grau.
//   No último grau isso é a Ruptura.
// - Forçar o Limite: com ≤ 2 dados, 1× por cena, sobe 1 grau e soma a reserva nova à que sobrou.
// Tabela de Traumas e teste de Trauma ainda não entram (decisão do autor, 2026-12-10).

export interface SanityGrade {
  name: string;
  die: number;
  count: number; // tamanho da reserva cheia
}

export const SANITY_GRADES: readonly SanityGrade[] = [
  { name: 'São', die: 4, count: 8 },
  { name: 'Abalado', die: 6, count: 7 },
  { name: 'Perturbado', die: 8, count: 6 },
  { name: 'Degradado', die: 10, count: 5 },
  { name: 'Insano', die: 12, count: 4 },
  { name: 'À beira da ruptura', die: 20, count: 3 },
];

export const LAST_GRADE = SANITY_GRADES.length - 1;
export const FORCE_LIMIT_MAX_DICE = 2;
export const DEFAULT_PAVOR_DIE = 6;

/** Contagem de dados por tamanho: { 4: 2, 6: 7 } = 2d4 + 7d6 */
export type SanityDice = Record<number, number>;

export interface SanityState {
  grade: number;
  dice: SanityDice;
  forcedLimitThisScene: boolean;
  ruptured: boolean; // Ruptura: o personagem sai do controle do jogador
}

const clampGrade = (grade: number) => Math.max(0, Math.min(LAST_GRADE, Math.floor(grade)));

export const gradeInfo = (grade: number) => SANITY_GRADES[clampGrade(grade)];

export function fullReserve(grade: number): SanityDice {
  const { die, count } = gradeInfo(grade);
  return { [die]: count };
}

export function createSanityState(grade = 0): SanityState {
  const g = clampGrade(grade);
  return { grade: g, dice: fullReserve(g), forcedLimitThisScene: false, ruptured: false };
}

/** Dados em ordem crescente de tamanho, sem tamanhos zerados */
export function diceEntries(dice: SanityDice): Array<[number, number]> {
  return Object.entries(dice)
    .map(([sides, n]) => [Number(sides), Math.max(0, Math.floor(Number(n) || 0))] as [number, number])
    .filter(([sides, n]) => n > 0 && sides > 0)
    .sort((a, b) => a[0] - b[0]);
}

export const totalDice = (dice: SanityDice) => diceEntries(dice).reduce((sum, [, n]) => sum + n, 0);

export const formatDice = (dice: SanityDice) =>
  diceEntries(dice)
    .map(([sides, n]) => `${n}d${sides}`)
    .join(' + ') || 'vazia';

const clean = (dice: SanityDice): SanityDice => Object.fromEntries(diceEntries(dice));

/** A aposta é válida se tem ≥ 1 dado e não pede mais do que há na reserva */
export function canBet(state: SanityState, bet: SanityDice): boolean {
  const entries = diceEntries(bet);
  if (!entries.length) return false;
  return entries.every(([sides, n]) => (state.dice[sides] ?? 0) >= n);
}

/** Tira da reserva os dados apostados (saem sempre, passando ou não) */
export function spendBet(state: SanityState, bet: SanityDice): SanityState {
  if (!canBet(state, bet)) return state;
  const dice = { ...state.dice };
  for (const [sides, n] of diceEntries(bet)) dice[sides] = (dice[sides] ?? 0) - n;
  return { ...state, dice: clean(dice) };
}

/** Rola os dados apostados (random injetável para testes) */
export function rollBet(bet: SanityDice, random: () => number = Math.random): Array<{ sides: number; value: number }> {
  return diceEntries(bet).flatMap(([sides, n]) =>
    Array.from({ length: n }, () => ({ sides, value: Math.floor(random() * sides) + 1 })),
  );
}

/**
 * Falha automática com a reserva vazia: sobe 1 grau e recebe a reserva cheia do novo grau.
 * No último grau, é a Ruptura (o grau não sobe mais).
 */
export function failWithEmptyReserve(state: SanityState): SanityState {
  if (state.grade >= LAST_GRADE) return { ...state, dice: {}, ruptured: true };
  const grade = state.grade + 1;
  return { ...state, grade, dice: fullReserve(grade) };
}

export function canForceLimit(state: SanityState): boolean {
  return !state.ruptured && state.grade < LAST_GRADE && !state.forcedLimitThisScene && totalDice(state.dice) <= FORCE_LIMIT_MAX_DICE;
}

/** Forçar o Limite: +1 grau e a reserva cheia do novo grau somada aos dados que sobraram */
export function forceLimit(state: SanityState): SanityState {
  if (!canForceLimit(state)) return state;
  const grade = state.grade + 1;
  const dice = { ...state.dice };
  for (const [sides, n] of diceEntries(fullReserve(grade))) dice[sides] = (dice[sides] ?? 0) + n;
  return { ...state, grade, dice: clean(dice), forcedLimitThisScene: true };
}

/**
 * Descanso longo: ⌈reserva cheia ÷ 3⌉ dados do grau atual, sem passar da capacidade do grau
 * (conta o total de dados; se já está acima por ter Forçado o Limite, não recupera nada).
 */
export function longRest(state: SanityState): SanityState {
  const { die, count } = gradeInfo(state.grade);
  const room = Math.max(0, count - totalDice(state.dice));
  const gain = Math.min(Math.ceil(count / 3), room);
  if (!gain) return state;
  return { ...state, dice: clean({ ...state.dice, [die]: (state.dice[die] ?? 0) + gain }) };
}

/**
 * Recuperar um dado (ajuste à mão, ex.: efeito externo decidido pelo mestre): +1 dado do grau
 * atual, sem passar da capacidade do grau (conta o total de dados, como o descanso longo).
 */
export function recoverOne(state: SanityState): SanityState {
  const { die, count } = gradeInfo(state.grade);
  if (totalDice(state.dice) >= count) return state;
  return { ...state, dice: clean({ ...state.dice, [die]: (state.dice[die] ?? 0) + 1 }) };
}

/** Fim da investigação (com repouso): reserva cheia do grau atual */
export function endInvestigation(state: SanityState): SanityState {
  return { ...state, dice: fullReserve(state.grade) };
}

/** Mudança de grau feita à mão (decisão do mestre): a reserva fica como está */
export function setGrade(state: SanityState, grade: number): SanityState {
  const g = clampGrade(grade);
  return { ...state, grade: g, ruptured: g < LAST_GRADE ? false : state.ruptured };
}

export const startSanityScene = (state: SanityState): SanityState => ({ ...state, forcedLimitThisScene: false });

/**
 * Lê o que veio salvo. Fichas antigas não têm reserva: o antigo dado de sanidade
 * (`sanityDie`, d4–d20) vira o grau e a reserva começa cheia.
 */
export function normalizeSanity(raw: unknown, legacySanityDie?: unknown): SanityState {
  const data = (raw ?? null) as Partial<SanityState> | null;
  if (data && typeof data === 'object' && typeof data.grade === 'number') {
    const dice = data.dice && typeof data.dice === 'object' ? clean(data.dice as SanityDice) : fullReserve(data.grade);
    return {
      grade: clampGrade(data.grade),
      dice,
      forcedLimitThisScene: Boolean(data.forcedLimitThisScene),
      ruptured: Boolean(data.ruptured),
    };
  }
  const legacyIndex = SANITY_GRADES.findIndex((g) => g.die === Number(legacySanityDie));
  return createSanityState(legacyIndex >= 0 ? legacyIndex : 0);
}
