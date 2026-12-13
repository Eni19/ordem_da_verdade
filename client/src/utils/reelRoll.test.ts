import { describe, expect, it } from 'vitest';
import { TEST_REELS, planReel, reelEnd, reelFace, reelPosition } from './reelRoll';

describe('rolos da rolagem do teste', () => {
  it('cada rolo para exatamente no valor sorteado', () => {
    for (const sides of [4, 6, 8, 10, 12, 20]) {
      for (let value = 1; value <= sides; value++) {
        for (const timing of [TEST_REELS.first, TEST_REELS.last]) {
          const plan = planReel(sides, value, timing, () => 0.37);
          const end = reelPosition(plan, reelEnd(timing) + 0.01);
          expect(end.done).toBe(true);
          expect(reelFace(end.pos, sides)).toBe(value);
        }
      }
    }
  });

  it('a freada só anda para a frente e fica cada vez mais lenta', () => {
    const plan = planReel(20, 7, TEST_REELS.last, () => 0.5);
    let prev = reelPosition(plan, 0).pos;
    let prevStep = Infinity;
    for (let t = TEST_REELS.last.stopAt; t <= reelEnd(TEST_REELS.last); t += 0.05) {
      const pos = reelPosition(plan, t).pos;
      const step = pos - prev;
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThanOrEqual(prevStep + 1e-9);
      prevStep = step;
      prev = pos;
    }
  });

  it('o atributo trava bem antes e o resultado sai em menos de 2,5s', () => {
    expect(reelEnd(TEST_REELS.first)).toBeLessThan(reelEnd(TEST_REELS.last) - 0.8);
    expect(reelEnd(TEST_REELS.last) + TEST_REELS.silence).toBeLessThan(2.5);
  });
});
