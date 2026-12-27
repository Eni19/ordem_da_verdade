// Escala de dados de atributos e perícias.
// Atributos: d4 a d12 (d20 = sobre-humano). Perícias: d4 a d12.

export const ATTRIBUTE_DICE = [4, 6, 8, 10, 12, 20] as const;
export const PERICIA_DICE = [4, 6, 8, 10, 12] as const;

// Fonte do número dos dados de Insanidade e de Pavor
export const INSANITY_DIE_FONT = "'Cinzel', serif";

export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

const nearestIndex = (scale: readonly number[], die: number): number => {
  const exact = scale.indexOf(die);
  if (exact !== -1) return exact;
  const higher = scale.findIndex((d) => d > die);
  return higher === -1 ? scale.length - 1 : Math.max(0, higher - 1);
};

// Degrau do dado na escala (d4 = 0 ... d20 = 5). Usado por regras derivadas
// que antes liam o valor numérico 0-5 (Evasão, mochila, mão de cartas).
export function getAttributeStep(die: number): number {
  return nearestIndex(ATTRIBUTE_DICE, die);
}

export function shiftAttributeDie(die: number, steps: number): number {
  const index = getAttributeStep(die) + steps;
  return ATTRIBUTE_DICE[Math.max(0, Math.min(ATTRIBUTE_DICE.length - 1, index))];
}

export function shiftPericiaDie(die: number, steps: number): number {
  const index = nearestIndex(PERICIA_DICE, die) + steps;
  return PERICIA_DICE[Math.max(0, Math.min(PERICIA_DICE.length - 1, index))];
}

/** Passos mexidos à mão em um teste só: sobem ou descem o dado, sem mudar a ficha. */
export interface PassosTeste {
  atributo: number;
  pericia: number;
}

export const SEM_PASSOS: PassosTeste = { atributo: 0, pericia: 0 };

/** Dados do teste com os passos aplicados: de d4 a d12 (o d20 do paranormal só se mantém ou desce). */
export function aplicarPassos(atributo: number, pericia: number, passos: PassosTeste): { atributo: number; pericia: number } {
  return {
    atributo: Math.min(shiftAttributeDie(atributo, passos.atributo), Math.max(12, atributo)),
    pericia: shiftPericiaDie(pericia, passos.pericia),
  };
}

// Fichas antigas guardavam atributos de 0 a 5 (0 = 2d6 pega menor, 5 = 2d12 pega maior).
export function legacyAttributeValueToDie(value: number): number {
  return ATTRIBUTE_DICE[Math.max(0, Math.min(ATTRIBUTE_DICE.length - 1, Math.round(value)))];
}

// Fichas antigas guardavam o treino da perícia como nível.
const LEGACY_TRAINING_DIE: Record<string, number> = {
  treinado: 6,
  veterano: 8,
  expert: 10,
};

export function normalizePericiaDie(training: unknown): number {
  if (typeof training === 'number') return PERICIA_DICE[nearestIndex(PERICIA_DICE, training)];
  if (typeof training === 'string') {
    const numeric = Number(training);
    if (!Number.isNaN(numeric) && numeric > 0) return normalizePericiaDie(numeric);
    return LEGACY_TRAINING_DIE[training] ?? 6;
  }
  return 6;
}
