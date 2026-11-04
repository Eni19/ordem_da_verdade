// Vitalidade (PV convencionais) + Marcos de Ferimento.
//
// - Marco de Metade: por padrão, metade (arredondada para baixo) dos PV de referência,
//   que são os PV no início do período de resistência. Gera 1 Ferimento quando um dano
//   leva os PV até ele ou abaixo; depois fica consumido até ser reativado manualmente.
// - Marco de Zero: fixo. Toda queda de um valor positivo para 0 gera 1 Ferimento e
//   um Teste de Lesão (a menos que seja o quarto Ferimento).
// - Só operações de dano atravessam marcos; correções manuais de PV não geram Ferimentos.

export type WoundAttribute = 'físico' | 'mental';

export interface Wounds {
  físico: number;
  mental: number;
}

export interface HalfMarker {
  value: number; // PV em que o marco dispara
  reference: number; // PV no início do período de resistência
  active: boolean; // false depois de consumido; reativado manualmente
  custom: boolean; // o jogador moveu o marco manualmente
}

export interface VitalityState {
  hp: { current: number; max: number };
  halfMarker: HalfMarker | null; // null = indisponível (menos de 2 PV de referência)
  wounds: Wounds;
  pendingWoundChoices: number; // Ferimentos aguardando a escolha do atributo
  injuryTestPending: boolean; // Teste de Lesão a resolver
  terminal: boolean; // quarto Ferimento: fora de combate
}

export const MAX_WOUNDS = 3;

export const WOUND_LABELS: Record<WoundAttribute, string> = {
  físico: 'Físico',
  mental: 'Mente',
};

// Dado de Ferimento por quantidade de Ferimentos no atributo (penalidades ainda não implementadas)
const WOUND_DICE = [null, 6, 8, 10] as const;

export function getWoundDie(count: number): number | null {
  return WOUND_DICE[Math.max(0, Math.min(WOUND_DICE.length - 1, count))];
}

export const totalWounds = (wounds: Wounds) => wounds.físico + wounds.mental;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// Marco padrão para um período que começa com `reference` PV
export function createHalfMarker(reference: number, active = true): HalfMarker | null {
  if (reference < 2) return null;
  return { value: Math.floor(reference / 2), reference, active, custom: false };
}

// Valores válidos: de 1 até (PV de referência - 1)
export function clampHalfMarkerValue(marker: HalfMarker, value: number): number {
  return clamp(Math.round(value), 1, marker.reference - 1);
}

/**
 * Aplica dano: reduz os PV (mínimo 0) e verifica quais marcos foram atravessados.
 * Ferimentos até o terceiro ficam pendentes para escolha de atributo; um quarto
 * Ferimento leva à condição terminal (sem Teste de Lesão).
 */
export function applyDamage(state: VitalityState, amount: number): VitalityState {
  const damage = Math.max(0, Math.floor(amount));
  const previous = state.hp.current;
  const current = Math.max(0, previous - damage);
  if (damage === 0 || current === previous) return state;

  let woundsGained = 0;
  let halfMarker = state.halfMarker;
  if (halfMarker?.active && previous > halfMarker.value && current <= halfMarker.value) {
    woundsGained += 1;
    halfMarker = { ...halfMarker, active: false };
  }
  const reachedZero = previous > 0 && current === 0;
  if (reachedZero) woundsGained += 1;

  const alreadyCounted = totalWounds(state.wounds) + state.pendingWoundChoices;
  const freeSlots = Math.max(0, MAX_WOUNDS - alreadyCounted);
  const choices = Math.min(woundsGained, freeSlots);
  const reachedFourth = woundsGained > freeSlots;

  return {
    ...state,
    hp: { ...state.hp, current },
    halfMarker,
    pendingWoundChoices: state.pendingWoundChoices + choices,
    terminal: state.terminal || reachedFourth,
    injuryTestPending: state.injuryTestPending || (reachedZero && !reachedFourth && !state.terminal),
  };
}

// Cura: recupera PV até o máximo. Não renova marcos.
export function applyHealing(state: VitalityState, amount: number): VitalityState {
  const heal = Math.max(0, Math.floor(amount));
  return { ...state, hp: { ...state.hp, current: clamp(state.hp.current + heal, 0, state.hp.max) } };
}

// Correção manual dos PV atuais: não atravessa marcos nem gera Ferimentos.
export function setCurrentHp(state: VitalityState, value: number): VitalityState {
  return { ...state, hp: { ...state.hp, current: clamp(Math.floor(value), 0, state.hp.max) } };
}

// Ajuste do máximo: mantém os PV atuais dentro do novo limite. Um marco ainda
// automático (não movido) de um personagem com PV cheios acompanha o novo máximo.
export function setMaxHp(state: VitalityState, value: number): VitalityState {
  const max = Math.max(0, Math.floor(value));
  const wasFull = state.hp.current >= state.hp.max;
  const current = wasFull ? max : Math.min(state.hp.current, max);
  let halfMarker = state.halfMarker;
  const markerIsDefault = !halfMarker || (halfMarker.active && !halfMarker.custom);
  if (wasFull && markerIsDefault) halfMarker = createHalfMarker(max);
  return { ...state, hp: { current, max }, halfMarker };
}

// Registra o atributo de um Ferimento pendente
export function chooseWound(state: VitalityState, attribute: WoundAttribute): VitalityState {
  if (state.pendingWoundChoices <= 0) return state;
  return {
    ...state,
    wounds: { ...state.wounds, [attribute]: state.wounds[attribute] + 1 },
    pendingWoundChoices: state.pendingWoundChoices - 1,
  };
}

// Ajuste manual: adiciona um Ferimento ao atributo (até o máximo de Ferimentos)
export function addWound(state: VitalityState, attribute: WoundAttribute): VitalityState {
  if (totalWounds(state.wounds) >= MAX_WOUNDS) return state;
  return { ...state, wounds: { ...state.wounds, [attribute]: state.wounds[attribute] + 1 } };
}

// Remover Ferimentos não restaura PV nem renova marcos
export function removeWound(state: VitalityState, attribute: WoundAttribute): VitalityState {
  return { ...state, wounds: { ...state.wounds, [attribute]: Math.max(0, state.wounds[attribute] - 1) } };
}

// Move o Marco de Metade (não altera PV nem gera Ferimento)
export function moveHalfMarker(state: VitalityState, value: number): VitalityState {
  if (!state.halfMarker) return state;
  const next = clampHalfMarkerValue(state.halfMarker, value);
  return { ...state, halfMarker: { ...state.halfMarker, value: next, custom: true } };
}

// Reativa o Marco de Metade iniciando um novo período a partir dos PV atuais
export function reactivateHalfMarker(state: VitalityState): VitalityState {
  return { ...state, halfMarker: createHalfMarker(state.hp.current) };
}

/**
 * Normaliza dados salvos (inclusive fichas anteriores aos Marcos). Preserva os
 * Ferimentos e o máximo de PV; não cria Ferimentos nem recupera PV. Um marco novo
 * nasce consumido se os PV atuais já estiverem nele ou abaixo.
 */
export function normalizeVitality(data: Partial<Record<keyof VitalityState, unknown>>, fallbackMax = 20): VitalityState {
  const rawHp = (data.hp ?? {}) as { current?: unknown; max?: unknown };
  const max = Math.max(0, Number(rawHp.max ?? fallbackMax) || 0);
  const current = clamp(Number(rawHp.current ?? max) || 0, 0, max);

  const rawWounds = (data.wounds ?? {}) as Partial<Record<WoundAttribute, unknown>>;
  const wounds: Wounds = {
    físico: Math.max(0, Math.floor(Number(rawWounds.físico ?? 0) || 0)),
    mental: Math.max(0, Math.floor(Number(rawWounds.mental ?? 0) || 0)),
  };

  let halfMarker: HalfMarker | null;
  const rawMarker = data.halfMarker as Partial<HalfMarker> | null | undefined;
  if (rawMarker === null) {
    halfMarker = null;
  } else if (rawMarker && Number(rawMarker.reference) >= 2) {
    const reference = Number(rawMarker.reference);
    const base: HalfMarker = { value: 1, reference, active: Boolean(rawMarker.active), custom: Boolean(rawMarker.custom) };
    halfMarker = { ...base, value: clampHalfMarkerValue(base, Number(rawMarker.value)) };
  } else {
    const created = createHalfMarker(max);
    halfMarker = created && { ...created, active: current > created.value };
  }

  return {
    hp: { current, max },
    halfMarker,
    wounds,
    pendingWoundChoices: Math.max(0, Math.floor(Number(data.pendingWoundChoices ?? 0) || 0)),
    injuryTestPending: Boolean(data.injuryTestPending),
    terminal: Boolean(data.terminal),
  };
}
