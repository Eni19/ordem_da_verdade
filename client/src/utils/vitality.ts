// Vitalidade (PV convencionais).
//
// A mecânica de Ferimentos (Marcos de Metade/Zero, Dado de Ferimento, Marca 4) foi
// retirada em 2026-12-10. Fica só:
// - dano e cura sobre os PV;
// - chegar a 0 PV por dano deixa um Teste de Lesão pendente.
// A condição terminal (botão "ativo/terminal") também saiu, em 2026-12-10.

export interface VitalityState {
  hp: { current: number; max: number };
  injuryTestPending: boolean; // Teste de Lesão a resolver
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Aplica dano: reduz os PV (mínimo 0). Chegar a 0 deixa um Teste de Lesão pendente. */
export function applyDamage(state: VitalityState, amount: number): VitalityState {
  const damage = Math.max(0, Math.floor(amount));
  const previous = state.hp.current;
  const current = Math.max(0, previous - damage);
  if (damage === 0 || current === previous) return state;
  const reachedZero = previous > 0 && current === 0;
  return {
    ...state,
    hp: { ...state.hp, current },
    injuryTestPending: state.injuryTestPending || reachedZero,
  };
}

// Cura: recupera PV até o máximo.
export function applyHealing(state: VitalityState, amount: number): VitalityState {
  const heal = Math.max(0, Math.floor(amount));
  return { ...state, hp: { ...state.hp, current: clamp(state.hp.current + heal, 0, state.hp.max) } };
}

// Correção manual dos PV atuais (não gera Teste de Lesão).
export function setCurrentHp(state: VitalityState, value: number): VitalityState {
  return { ...state, hp: { ...state.hp, current: clamp(Math.floor(value), 0, state.hp.max) } };
}

// Ajuste do máximo: mantém os PV atuais dentro do novo limite (PV cheios acompanham o máximo).
export function setMaxHp(state: VitalityState, value: number): VitalityState {
  const max = Math.max(0, Math.floor(value));
  const wasFull = state.hp.current >= state.hp.max;
  const current = wasFull ? max : Math.min(state.hp.current, max);
  return { ...state, hp: { current, max } };
}

/** Soma no máximo e no atual; ao tirar, o atual nunca passa do novo máximo nem fica negativo. */
export function somarRecurso(recurso: { current: number; max: number }, valor: number) {
  if (!valor) return recurso;
  const max = Math.max(0, recurso.max + valor);
  return { max, current: Math.max(0, Math.min(max, recurso.current + valor)) };
}

/**
 * Normaliza dados salvos. Fichas antigas podem trazer `wounds`, `halfMarker` e
 * `pendingWoundChoices` (mecânica de Ferimentos retirada) e `terminal` (condição retirada):
 * esses campos são ignorados.
 */
export function normalizeVitality(data: Partial<Record<keyof VitalityState | 'terminal', unknown>>, fallbackMax = 20): VitalityState {
  const rawHp = (data.hp ?? {}) as { current?: unknown; max?: unknown };
  const max = Math.max(0, Number(rawHp.max ?? fallbackMax) || 0);
  const current = clamp(Number(rawHp.current ?? max) || 0, 0, max);
  return {
    hp: { current, max },
    injuryTestPending: Boolean(data.injuryTestPending),
  };
}
