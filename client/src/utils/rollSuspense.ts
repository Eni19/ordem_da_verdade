// Suspense da rolagem do teste (painel de testes): em vez de os dois dados pararem juntos, os
// números desaceleram como um rolo de cassino, o dado de atributo trava primeiro e o de
// treinamento segue girando mais devagar. Se o primeiro caiu alto, o segundo "segura" mais
// um pouco (antecipação) e, perto de parar, passa raspando pelos vizinhos do resultado.
// Tudo em milissegundos de tempo real (performance.now), nada por frame.

export interface SuspenseTimeline {
  /** Quando o primeiro dado (atributo) trava. */
  lockFirst: number;
  /** Quando o segundo dado (treinamento) trava e o resultado sai. */
  lockSecond: number;
}

/** Primeiro dado alto (no quarto de cima da face): vale segurar o segundo. */
export function shouldAnticipate(firstValue: number, firstSides: number): boolean {
  return firstSides > 1 && firstValue >= Math.ceil(firstSides * 0.75);
}

export function suspenseTimeline({ anticipation, reduced }: { anticipation: boolean; reduced: boolean }): SuspenseTimeline {
  if (reduced) return { lockFirst: 450, lockSecond: 650 };
  const lockFirst = 950;
  return { lockFirst, lockSecond: lockFirst + (anticipation ? 1250 : 750) };
}

/**
 * Intervalo entre trocas de número no instante t de uma fase que vai de start a end: começa
 * rápido (from) e desacelera até to, com curva quadrática (freia mais no fim).
 */
export function tickInterval(t: number, start: number, end: number, from: number, to: number): number {
  const k = Math.min(1, Math.max(0, (t - start) / Math.max(1, end - start)));
  return from + (to - from) * k * k;
}

/**
 * Número mostrado enquanto o dado gira. Longe do fim é qualquer face; na reta final passa
 * raspando pelo resultado (vizinhos dele), sem nunca mostrar o próprio resultado antes da hora.
 */
export function teaseValue(final: number, sides: number, remainingMs: number, rand: () => number = Math.random): number {
  if (sides <= 1) return 1;
  if (remainingMs > 450) return Math.floor(rand() * sides) + 1;
  const near = [final - 1, final + 1, final - 2, final + 2].filter((v) => v >= 1 && v <= sides && v !== final);
  if (near.length === 0) return final === 1 ? 2 : 1;
  return near[Math.floor(rand() * Math.min(near.length, 2))];
}
