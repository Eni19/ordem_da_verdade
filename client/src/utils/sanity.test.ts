import { describe, expect, it } from 'vitest';
import {
  canBet,
  canForceLimit,
  createSanityState,
  endInvestigation,
  failWithEmptyReserve,
  forceLimit,
  formatDice,
  longRest,
  normalizeSanity,
  recoverOne,
  rollBet,
  spendBet,
  startSanityScene,
  totalDice,
} from './sanity';

describe('reserva de sanidade', () => {
  it('começa São com 8d4', () => {
    const s = createSanityState();
    expect(s.grade).toBe(0);
    expect(formatDice(s.dice)).toBe('8d4');
  });

  it('a aposta sai da reserva e precisa de pelo menos 1 dado', () => {
    const s = createSanityState();
    expect(canBet(s, {})).toBe(false);
    expect(canBet(s, { 4: 9 })).toBe(false);
    expect(spendBet(s, { 4: 2 }).dice).toEqual({ 4: 6 });
  });

  it('rola um valor por dado apostado, dentro das faces', () => {
    const rolls = rollBet({ 4: 2, 6: 1 }, () => 0.999);
    expect(rolls).toEqual([
      { sides: 4, value: 4 },
      { sides: 4, value: 4 },
      { sides: 6, value: 6 },
    ]);
  });

  it('falhar com a reserva vazia sobe 1 grau e enche a reserva; no último grau é Ruptura', () => {
    const empty = { ...createSanityState(), dice: {} };
    const next = failWithEmptyReserve(empty);
    expect(next.grade).toBe(1);
    expect(next.dice).toEqual({ 6: 7 });
    const last = failWithEmptyReserve({ ...createSanityState(5), dice: {} });
    expect(last.grade).toBe(5);
    expect(last.ruptured).toBe(true);
  });

  it('Forçar o Limite: só com ≤ 2 dados, 1× por cena, soma a reserva nova', () => {
    const s = createSanityState();
    expect(canForceLimit(s)).toBe(false);
    const low = { ...s, dice: { 4: 2 } };
    const forced = forceLimit(low);
    expect(forced.grade).toBe(1);
    expect(forced.dice).toEqual({ 4: 2, 6: 7 });
    expect(canForceLimit({ ...forced, dice: { 6: 1 } })).toBe(false); // já usou nesta cena
    expect(canForceLimit(startSanityScene({ ...forced, dice: { 6: 1 } }))).toBe(true);
    expect(canForceLimit({ ...createSanityState(5), dice: {} })).toBe(false); // último grau
  });

  it('descanso longo recupera ⌈n/3⌉ sem passar da capacidade; fim da investigação enche', () => {
    const s = { ...createSanityState(), dice: { 4: 1 } };
    expect(longRest(s).dice).toEqual({ 4: 4 });
    expect(longRest({ ...s, dice: { 4: 7 } }).dice).toEqual({ 4: 8 });
    const forced = { ...createSanityState(1), dice: { 4: 2, 6: 7 } };
    expect(totalDice(longRest(forced).dice)).toBe(9);
    expect(endInvestigation(forced).dice).toEqual({ 6: 7 });
  });

  it('ficha antiga: o dado de sanidade vira o grau com a reserva cheia', () => {
    expect(normalizeSanity(undefined, 8)).toMatchObject({ grade: 2, dice: { 8: 6 } });
    expect(normalizeSanity(undefined, undefined)).toMatchObject({ grade: 0, dice: { 4: 8 } });
    expect(normalizeSanity({ grade: 1, dice: { 4: 2, 6: 0 } })).toMatchObject({ grade: 1, dice: { 4: 2 } });
  });

  it('recuperar um dado soma 1 do grau atual até a capacidade', () => {
    const cheia = createSanityState();
    expect(recoverOne(cheia)).toBe(cheia);
    const gasta = spendBet(cheia, { 4: 3 });
    expect(formatDice(recoverOne(gasta).dice)).toBe('6d4');
    const abalado = { ...spendBet(cheia, { 4: 6 }), grade: 1 };
    expect(formatDice(recoverOne(abalado).dice)).toBe('2d4 + 1d6');
  });
});
