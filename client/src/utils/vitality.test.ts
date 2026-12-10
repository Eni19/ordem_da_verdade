import { describe, expect, it } from 'vitest';
import { applyDamage, applyHealing, normalizeVitality, setMaxHp } from './vitality';

const base = { hp: { current: 10, max: 10 }, injuryTestPending: false, terminal: false };

describe('vitalidade (sem Ferimentos)', () => {
  it('dano reduz PV e chegar a 0 deixa Teste de Lesão pendente', () => {
    const hit = applyDamage(base, 4);
    expect(hit.hp.current).toBe(6);
    expect(hit.injuryTestPending).toBe(false);
    const down = applyDamage(hit, 10);
    expect(down.hp.current).toBe(0);
    expect(down.injuryTestPending).toBe(true);
  });

  it('cura não passa do máximo e PV cheios acompanham o novo máximo', () => {
    expect(applyHealing({ ...base, hp: { current: 8, max: 10 } }, 5).hp.current).toBe(10);
    expect(setMaxHp(base, 14).hp).toEqual({ current: 14, max: 14 });
  });

  it('ficha antiga com Ferimentos e Marcos carrega sem esses campos', () => {
    const old = { hp: { current: 5, max: 12 }, wounds: { físico: 2, mental: 1 }, halfMarker: { value: 6 }, pendingWoundChoices: 1, terminal: true };
    const state = normalizeVitality(old as never);
    expect(state).toEqual({ hp: { current: 5, max: 12 }, injuryTestPending: false, terminal: true });
  });
});
