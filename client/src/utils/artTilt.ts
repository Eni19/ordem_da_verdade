// Inclinação das artes equipadas no quadro do corpo: arte comprida e deitada (machado, rifle)
// invade o meio do quadro e disputa espaço com a figura; girada para cima, ocupa menos largura.
import type { Vec } from './freeInventory';

/** A partir de quantas vezes mais comprida que larga a arte conta como comprida. */
export const LONG_ART_RATIO = 1.8;
/** Inclinação mínima (graus a partir da horizontal) de uma arte comprida. */
export const LONG_ART_ANGLE = 52;
/** Graus a mais por unidade de escala acima de 1: quanto maior a arte, mais em pé. */
const ANGLE_PER_SCALE = 45;
/** Teto do giro: o ângulo do machado. Acima disso a arma parece de pé, não inclinada. */
export const LONG_ART_MAX_ANGLE = 62;
/** Abaixo disso a arte é praticamente reta e não tem lado: sobe a ponta esquerda. */
const FLAT_ANGLE = 10;

/**
 * Eixo principal do contorno (momentos de área do polígono). `angle` em graus no sentido do CSS
 * (horário, y para baixo), entre -90 e 90; `ratio` = comprimento ÷ largura.
 */
export function hullAxis(hull: Vec[]): { angle: number; ratio: number } {
  let area = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  hull.forEach((p, i) => {
    const q = hull[(i + 1) % hull.length];
    const c = p.x * q.y - q.x * p.y;
    area += c / 2;
    sx += ((p.x + q.x) * c) / 6;
    sy += ((p.y + q.y) * c) / 6;
    sxx += ((p.x * p.x + p.x * q.x + q.x * q.x) * c) / 12;
    syy += ((p.y * p.y + p.y * q.y + q.y * q.y) * c) / 12;
    sxy += ((2 * p.x * p.y + p.x * q.y + q.x * p.y + 2 * q.x * q.y) * c) / 24;
  });
  if (Math.abs(area) < 1e-9) return { angle: 0, ratio: 1 };
  const mx = sx / area;
  const my = sy / area;
  const xx = sxx / area - mx * mx;
  const yy = syy / area - my * my;
  const xy = sxy / area - mx * my;
  const t = Math.hypot(xx - yy, 2 * xy);
  return {
    angle: (Math.atan2(2 * xy, xx - yy) * 90) / Math.PI,
    ratio: Math.sqrt((xx + yy + t) / Math.max(1e-9, xx + yy - t)),
  };
}

/**
 * Giro (graus, CSS) da arte num slot. Arte comprida e deitada gira até LONG_ART_ANGLE, para o
 * lado em que já pende (arte ampliada, `scale` > 1, sobe ainda mais); as outras (e enquanto o contorno carrega) ficam com o giro `base`.
 */
export function equippedArtAngle(hull: Vec[] | undefined, base: number, scale = 1): number {
  if (!hull) return base;
  const { angle, ratio } = hullAxis(hull);
  const target = Math.min(LONG_ART_MAX_ANGLE, LONG_ART_ANGLE + Math.max(0, scale - 1) * ANGLE_PER_SCALE);
  if (ratio < LONG_ART_RATIO || Math.abs(angle + base) >= target) return base;
  const side = angle < -FLAT_ANGLE ? -1 : 1;
  return side * target - angle;
}
