import { describe, expect, it } from 'vitest';
import { FIRST_DIE, ROULETTE, SECOND_DIE, rouletteFace, rouletteSchedule } from './rouletteRoll';

describe('ritmo de roleta da rolagem', () => {
  it('cada troca demora mais que a anterior e a última fica pendurada', () => {
    const t = rouletteSchedule();
    const gaps = t.map((v, i) => v - (t[i - 1] ?? 0));
    for (let i = 1; i < gaps.length - 1; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1]);
    expect(gaps[gaps.length - 1]).toBe(ROULETTE.hang);
    // dura entre 2 e 3 segundos
    expect(t[t.length - 1]).toBeGreaterThan(2000);
    expect(t[t.length - 1]).toBeLessThan(3000);
  });

  it('o resultado só aparece na última troca e as anteriores passam raspando', () => {
    const n = 12;
    for (let r = 0; r < 20; r++) {
      const rand = () => r / 20;
      for (let i = 0; i < n - 1; i++) expect(rouletteFace(5, 12, i, n, rand)).not.toBe(5);
      expect(Math.abs(rouletteFace(5, 12, n - 2, n, rand) - 5)).toBe(1);
      expect(rouletteFace(5, 12, n - 1, n, rand)).toBe(5);
    }
  });

  it('respeita os limites do dado', () => {
    for (let i = 0; i < 10; i++) {
      const v = rouletteFace(1, 4, i, 10, () => 0);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(4);
      expect(rouletteFace(4, 4, i, 10, () => 0.99)).toBeLessThanOrEqual(4);
    }
    expect(rouletteFace(1, 2, 0, 10)).toBe(2);
  });
});

describe('um resultado de cada vez', () => {
  it('o atributo trava bem antes da perícia, e tudo acaba em menos de 2s', () => {
    const a = rouletteSchedule(FIRST_DIE);
    const b = rouletteSchedule(SECOND_DIE);
    const endA = a[a.length - 1];
    const endB = b[b.length - 1];
    expect(endA).toBeLessThan(900);
    expect(endB - endA).toBeGreaterThan(600);
    expect(endB).toBeLessThan(2000);
  });
});
