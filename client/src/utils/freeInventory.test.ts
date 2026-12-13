import { describe, expect, it } from 'vitest';
import {
  SQUARE_HULL,
  pushOut,
  placedEdge,
  convexHull,
  findFreePlacement,
  hullFromAlpha,
  isFreeSpot,
  placedPolygon,
  pointInPolygon,
  resolveDrag,
  shrinkHull,
  separation,
  type FreeBoard,
  type FreeShape,
} from './freeInventory';

const unitSquare = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];
const square: FreeShape = { hull: unitSquare, w: 2, h: 2 };
const board = (others: FreeShape[] = [], at: { x: number; y: number; angle: number }[] = []): FreeBoard => ({
  width: 6,
  height: 4,
  others: others.map((s, i) => placedPolygon(s, at[i])),
});

describe('contorno', () => {
  it('convexHull tira pontos internos', () => {
    const hull = convexHull([...unitSquare, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0 }]);
    expect(hull).toHaveLength(4);
  });

  it('hullFromAlpha abraça só os pixels opacos', () => {
    const size = 10;
    const rgba = new Uint8ClampedArray(size * size * 4);
    for (let y = 2; y < 6; y++) for (let x = 3; x < 7; x++) rgba[(y * size + x) * 4 + 3] = 255;
    const hull = hullFromAlpha(rgba, size);
    const xs = hull.map((p) => p.x);
    const ys = hull.map((p) => p.y);
    expect(Math.min(...xs)).toBeCloseTo(0.3);
    expect(Math.max(...xs)).toBeCloseTo(0.7);
    expect(Math.min(...ys)).toBeCloseTo(0.2);
    expect(Math.max(...ys)).toBeCloseTo(0.6);
  });

  it('imagem vazia vira o quadrado padrão', () => {
    expect(hullFromAlpha(new Uint8ClampedArray(16 * 4), 4)).toBe(SQUARE_HULL);
  });

  it('pointInPolygon com o item girado', () => {
    const poly = placedPolygon(square, { x: 3, y: 2, angle: 45 });
    expect(pointInPolygon({ x: 3, y: 2 }, poly)).toBe(true);
    expect(pointInPolygon({ x: 3, y: 0.7 }, poly)).toBe(true); // ponta do losango
    expect(pointInPolygon({ x: 2.1, y: 1.1 }, poly)).toBe(false); // canto do quadrado sem giro
  });
});

describe('colisão', () => {
  it('separation acha a sobreposição e o vetor de saída', () => {
    const a = placedPolygon(square, { x: 1, y: 1, angle: 0 });
    const b = placedPolygon(square, { x: 2.5, y: 1, angle: 0 });
    const mtv = separation(a, b)!;
    expect(mtv.x).toBeCloseTo(-0.5);
    expect(mtv.y).toBeCloseTo(0);
    const touching = placedPolygon(square, { x: 3, y: 1, angle: 0 });
    expect(separation(a, touching)).toBeNull();
  });

  it('isFreeSpot respeita o quadro e os outros', () => {
    const b = board([square], [{ x: 1, y: 1, angle: 0 }]);
    expect(isFreeSpot(square, { x: 3, y: 1, angle: 0 }, b)).toBe(true);
    expect(isFreeSpot(square, { x: 2, y: 1, angle: 0 }, b)).toBe(false);
    expect(isFreeSpot(square, { x: 5.5, y: 1, angle: 0 }, b)).toBe(false);
  });

  it('resolveDrag desliza encostado em vez de atravessar', () => {
    const b = board([square], [{ x: 3, y: 2, angle: 0 }]);
    const r = resolveDrag(square, { x: 1, y: 2, angle: 0 }, { x: 1.6, y: 2, angle: 0 }, b)!;
    expect(r.x).toBeCloseTo(1, 1);
    expect(isFreeSpot(square, r, b)).toBe(true);
  });

  it('resolveDrag não deixa pular por cima de outro item', () => {
    const b = board([square], [{ x: 3, y: 2, angle: 0 }]);
    const r = resolveDrag(square, { x: 1, y: 2, angle: 0 }, { x: 3.2, y: 2, angle: 0 }, b)!;
    expect(r.x).toBeLessThanOrEqual(1.01);
    expect(isFreeSpot(square, r, b)).toBe(true);
  });

  it('girar perto da borda empurra para dentro', () => {
    const b = board();
    const r = resolveDrag(square, { x: 1, y: 1, angle: 0 }, { x: 1, y: 1, angle: 45 }, b)!;
    expect(isFreeSpot(square, r, b)).toBe(true);
    expect(r.angle).toBe(45);
  });
});

describe('findFreePlacement', () => {
  it('acha lugar até encher e depois devolve null', () => {
    const placed: { x: number; y: number; angle: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const b = board(placed.map(() => square), placed);
      const p = findFreePlacement(square, b);
      expect(p).not.toBeNull();
      placed.push(p!);
    }
    expect(findFreePlacement(square, board(placed.map(() => square), placed))).toBeNull();
  });
});

describe('shrinkHull', () => {
  it('encolhe em direção ao centro e deixa itens encostados caberem', () => {
    const small = shrinkHull(unitSquare, 0.9);
    expect(small[0].x).toBeCloseTo(0.05);
    expect(small[2].y).toBeCloseTo(0.95);
    const shape = { hull: small, w: 2, h: 2 };
    const b = { width: 6, height: 4, others: [placedPolygon(shape, { x: 1, y: 1, angle: 0 })] };
    // os quadrados de 2 unidades se sobrepõem 0,15, mas os contornos de colisão não
    expect(isFreeSpot(shape, { x: 2.85, y: 1, angle: 0 }, b)).toBe(true);
  });
});

describe('borda do quadro usa o contorno inteiro', () => {
  it('com edgeHull, o item não encosta a arte para fora da borda, mas a colisão entre itens segue menor', () => {
    const full = SQUARE_HULL;
    const shape = { hull: shrinkHull(full, 0.9), w: 2, h: 2, edgeHull: full };
    const board = { width: 4, height: 4, others: [] };
    // colado na borda esquerda: o contorno menor caberia, o inteiro não
    const p = { x: 0.85, y: 2, angle: 0 };
    expect(isFreeSpot({ ...shape, edgeHull: undefined }, p, board)).toBe(true);
    expect(isFreeSpot(shape, p, board)).toBe(false);
    const pushed = pushOut(shape, p, board);
    expect(pushed).not.toBeNull();
    expect(placedEdge(shape, pushed!).every((v) => v.x >= -1e-3)).toBe(true);
  });
});
