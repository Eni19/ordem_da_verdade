// Rolos de número da rolagem do teste, no mesmo jeito da rolagem de sanidade (SanityReels):
// cada dado é um rolo de números girando solto; o primeiro freia e trava, o último fica sozinho
// e se arrasta número a número (freada com curva mais forte) até parar; depois um instante de
// silêncio e o resultado bate. Mais curto que o de sanidade, que é um momento raro.
// Tempos em segundos de tempo real; o resultado já vem sorteado.

export const REEL_SPIN_SPEED = 15; // números por segundo girando solto

export interface ReelTiming {
  stopAt: number; // começa a frear
  decel: number; // duração da freada
  power: number; // curva da freada: maior = arrasta mais no fim
}

/** Atributo trava em ~1s; perícia fica sozinha e trava em ~2,15s; o resultado bate em ~2,4s. */
export const TEST_REELS: { first: ReelTiming; last: ReelTiming; silence: number } = {
  first: { stopAt: 0.4, decel: 0.6, power: 3 },
  last: { stopAt: 1.0, decel: 1.15, power: 5 },
  silence: 0.25,
};

export interface ReelPlan extends ReelTiming {
  sides: number;
  value: number;
  offset: number; // fase inicial, para os rolos não girarem iguais
  from: number; // posição ao começar a frear
  distance: number; // quanto anda freando (cai exatamente no valor)
}

export function planReel(sides: number, value: number, timing: ReelTiming, rand: () => number = Math.random): ReelPlan {
  const offset = rand() * sides;
  const from = offset + REEL_SPIN_SPEED * timing.stopAt;
  const base = (REEL_SPIN_SPEED * timing.decel) / timing.power; // mesma velocidade ao começar a frear
  // posição k mostra a face (k mod lados) + 1: anda o mínimo além de `base` até o valor
  const land = (((value - 1 - (from + base)) % sides) + sides) % sides;
  return { ...timing, sides, value, offset, from, distance: base + land };
}

export function reelPosition(plan: ReelPlan, t: number): { pos: number; done: boolean } {
  if (t < plan.stopAt) return { pos: plan.offset + REEL_SPIN_SPEED * Math.max(0, t), done: false };
  const u = Math.min(1, (t - plan.stopAt) / plan.decel);
  const e = 1 - Math.pow(1 - u, plan.power);
  return { pos: plan.from + plan.distance * e, done: u >= 1 };
}

export const reelEnd = (plan: ReelTiming) => plan.stopAt + plan.decel;

/** Face mostrada na posição `pos` (posição inteira k mostra a face k mod lados + 1). */
export function reelFace(pos: number, sides: number): number {
  return ((((Math.round(pos)) % sides) + sides) % sides) + 1;
}
