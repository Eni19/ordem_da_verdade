import { describe, expect, it } from 'vitest';
import { LONG_ART_ANGLE, LONG_ART_MAX_ANGLE, equippedArtAngle, hullAxis } from './artTilt';

/** Retângulo w×h girado `deg` graus (sentido do CSS). */
const rect = (w: number, h: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => ({
    x: (x * Math.cos(a) - y * Math.sin(a)) / 2 + 0.1,
    y: (x * Math.sin(a) + y * Math.cos(a)) / 2 - 0.05,
  }));
};

describe('inclinação das artes equipadas', () => {
  it('mede o eixo e o alongamento do contorno', () => {
    const axis = hullAxis(rect(0.9, 0.3, 22));
    expect(axis.angle).toBeCloseTo(22);
    expect(axis.ratio).toBeCloseTo(3);
  });

  it('arte comprida e deitada sobe para o lado em que já pende', () => {
    expect(22 + equippedArtAngle(rect(0.9, 0.3, 22), 5)).toBeCloseTo(LONG_ART_ANGLE);
    expect(-32 + equippedArtAngle(rect(0.9, 0.3, -32), 5)).toBeCloseTo(-LONG_ART_ANGLE);
    // quase reta (rifle de precisão): sobe a ponta esquerda
    expect(-6 + equippedArtAngle(rect(0.9, 0.3, -6), 5)).toBeCloseTo(LONG_ART_ANGLE);
  });

  it('arte ampliada fica mais em pé, sem passar do teto', () => {
    const r = rect(0.9, 0.3, 22);
    expect(equippedArtAngle(r, 5, 1.1)).toBeGreaterThan(equippedArtAngle(r, 5));
    expect(22 + equippedArtAngle(r, 5, 3)).toBeCloseTo(LONG_ART_MAX_ANGLE);
  });

  it('arte compacta, já em pé ou sem contorno fica com o giro de antes', () => {
    expect(equippedArtAngle(rect(0.9, 0.7, 10), 5)).toBe(5);
    expect(equippedArtAngle(rect(0.9, 0.3, 70), -4)).toBe(-4);
    expect(equippedArtAngle(undefined, -4)).toBe(-4);
  });
});
