// Mecânica das habilidades de Sangue (texto em data/elementos/sangue.ts; regra do autor em
// docs/regras/engenharia-reversa/10-habilidades-de-elemento.md). A Afinidade ainda não existe na ficha.
//
// Na ficha: campo `sangue` (vai para `extra`). Guarda o que está em jogo; ter ou não cada poder vem
// de `nex.poderes`.

import type { NexState } from '@/utils/nex';
import { shiftPericiaDie } from '@/utils/dice';

export const SANGUE_VIVO_MAX = 3;
export const SANGUE_VIVO_FACES = 4;
/** Custo em PV de moldar o sangue. */
export const CUSTO_MOLDAR = 2;
export const ARMA_DE_SANGUE_DANO = 2;

export const PISTAS_PRESA = [
  { id: 'sangue', nome: 'Sangue', texto: 'você a feriu' },
  { id: 'rastro', nome: 'Rastro', texto: 'sabe onde se esconde ou por onde passa' },
  { id: 'instinto', nome: 'Instinto', texto: 'sabe o que ela quer ou teme' },
  { id: 'fraco', nome: 'Ponto fraco', texto: 'sabe como feri-la melhor ou o que a detém' },
] as const;
export type PistaId = (typeof PISTAS_PRESA)[number]['id'];

export interface Presa {
  nome: string;
  pistas: PistaId[];
  /** O uso grátis desta cena já foi. */
  usada: boolean;
}

export type PericiaDaArma = 'Luta' | 'Pontaria';

export interface SangueState {
  /** Sangue vivo: dados na mesa. */
  derramado: number;
  /** Arma de sangue: o que está moldado agora. */
  forma: 'arma' | 'ferramenta' | null;
  /** A ferramenta entra no próximo teste de perícia. */
  ferramentaPronta: boolean;
  /** Perícia do ataque com a arma moldada. */
  pericia: PericiaDaArma;
  presa: Presa | null;
}

export const createSangue = (): SangueState => ({ derramado: 0, forma: null, ferramentaPronta: false, pericia: 'Luta', presa: null });

export function normalizeSangue(raw: unknown): SangueState {
  if (typeof raw !== 'object' || raw === null) return createSangue();
  const r = raw as Record<string, any>;
  const forma = r.forma === 'arma' || r.forma === 'ferramenta' ? r.forma : null;
  const nome = typeof r.presa?.nome === 'string' ? r.presa.nome.trim() : '';
  const pistas = Array.isArray(r.presa?.pistas) ? r.presa.pistas : [];
  return {
    derramado: limitarDerramado(Number(r.derramado) || 0),
    forma,
    ferramentaPronta: forma === 'ferramenta' && Boolean(r.ferramentaPronta),
    pericia: r.pericia === 'Pontaria' ? 'Pontaria' : 'Luta',
    presa: nome
      ? { nome, pistas: PISTAS_PRESA.map((p) => p.id).filter((id) => pistas.includes(id)), usada: Boolean(r.presa.usada) }
      : null,
  };
}

export const temPoder = (nex: NexState, id: string): boolean => nex.poderes.some((p) => p.id === id);

/** A cena acabou: o sangue seca, o que foi moldado se desfaz e a presa volta a ter um uso grátis. */
export const secarSangue = (s: SangueState): SangueState => ({
  ...createSangue(),
  pericia: s.pericia,
  presa: s.presa && { ...s.presa, usada: false },
});

// ---------- Arma de sangue ----------

export const moldar = (s: SangueState, forma: SangueState['forma']): SangueState => ({
  ...s,
  forma,
  ferramentaPronta: forma === 'ferramenta',
});

// ---------- Sangue fervente ----------

export const estaFervendo = (nex: NexState, hp: { current: number; max: number }): boolean =>
  temPoder(nex, 'sangue.fervente') && hp.current < hp.max / 2;

/**
 * O dado ferveu e espera o jogador rolar de novo? `valores` são o resultado do dado e o que já saiu
 * ao ferver: enquanto o último cair no máximo, ferve outra vez.
 */
export const esperaFerver = (faces: number, valores: number[]): boolean => valores[valores.length - 1] === faces;

// ---------- Sangue vivo ----------

const limitarDerramado = (n: number) => Math.max(0, Math.min(SANGUE_VIVO_MAX, Math.floor(n)));

export const mudarDerramado = (s: SangueState, n: number): SangueState => ({ ...s, derramado: limitarDerramado(n) });

// ---------- Espreitar a presa ----------

/** d4, e um passo a mais por pista. */
export const dadoDaPresa = (presa: Presa): number => shiftPericiaDie(4, presa.pistas.length);

export const escolherPresa = (nome: string): Presa | null =>
  nome.trim() ? { nome: nome.trim(), pistas: [], usada: false } : null;

export const alternarPista = (presa: Presa, id: PistaId): Presa => ({
  ...presa,
  pistas: presa.pistas.includes(id) ? presa.pistas.filter((p) => p !== id) : [...presa.pistas, id],
});

/** PD para usar o dado da presa agora. */
export const custoDaPresa = (presa: Presa): number => (presa.usada ? 1 : 0);
