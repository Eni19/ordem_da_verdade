// Nível e patamar. O patamar nunca é salvo: sai sempre do nível.

import { NIVEL_MAX, NIVEL_MIN, PATAMARES, type PatamarInfo } from '@/data/patamares';

/** Nível salvo → 1 a 10 (ficha antiga, sem nível, começa no 1). */
export function normalizeNivel(value: unknown): number {
  const nivel = Math.round(Number(value));
  if (!Number.isFinite(nivel)) return NIVEL_MIN;
  return Math.max(NIVEL_MIN, Math.min(NIVEL_MAX, nivel));
}

export function patamarDoNivel(nivel: number): PatamarInfo {
  const n = normalizeNivel(nivel);
  return PATAMARES.find((p) => n <= p.niveis[1])!;
}

/**
 * Dados que o jogador pode escolher: até o máximo do patamar. Um valor atual acima do limite
 * (ficha antiga, nível reduzido) continua na lista, para a ficha não mudar sozinha.
 */
export const dadosPermitidos = (escala: readonly number[], maximo: number, atual: number): number[] =>
  escala.filter((dado) => dado <= maximo || dado === atual);
