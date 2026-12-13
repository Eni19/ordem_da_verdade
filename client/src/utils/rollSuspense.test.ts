import { describe, expect, it } from 'vitest';
import { shouldAnticipate, suspenseTimeline, teaseValue, tickInterval } from './rollSuspense';

describe('suspense da rolagem', () => {
  it('antecipa quando o primeiro dado cai no quarto de cima', () => {
    expect(shouldAnticipate(9, 12)).toBe(true);
    expect(shouldAnticipate(8, 12)).toBe(false);
    expect(shouldAnticipate(6, 6)).toBe(true);
  });

  it('o segundo dado trava depois do primeiro, e mais tarde com antecipação', () => {
    const a = suspenseTimeline({ anticipation: false, reduced: false });
    const b = suspenseTimeline({ anticipation: true, reduced: false });
    expect(a.lockSecond).toBeGreaterThan(a.lockFirst);
    expect(b.lockSecond).toBeGreaterThan(a.lockSecond);
    expect(suspenseTimeline({ anticipation: true, reduced: true }).lockSecond).toBeLessThanOrEqual(700);
  });

  it('desacelera ao longo da fase', () => {
    expect(tickInterval(0, 0, 1000, 40, 200)).toBe(40);
    expect(tickInterval(500, 0, 1000, 40, 200)).toBe(80);
    expect(tickInterval(2000, 0, 1000, 40, 200)).toBe(200);
  });

  it('na reta final passa raspando pelo resultado sem mostrá-lo', () => {
    for (let i = 0; i < 50; i++) {
      const v = teaseValue(7, 12, 200, () => i / 50);
      expect(v).not.toBe(7);
      expect(Math.abs(v - 7)).toBeLessThanOrEqual(2);
    }
    expect(teaseValue(1, 4, 100, () => 0)).toBe(2);
    expect(teaseValue(4, 4, 100, () => 0)).toBe(3);
  });
});
