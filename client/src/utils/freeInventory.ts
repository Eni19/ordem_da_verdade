// Mochila livre: itens soltos num quadro, que se movem e giram à vontade mas não se
// atravessam. Cada item colide pelo contorno convexo da sua arte (hull), não pelo quadrado
// da imagem. Funções puras: geometria em unidades do quadro (1 unidade = 1 célula do grid).

export interface Vec {
  x: number;
  y: number;
}

/** Posição de um item no quadro: centro (unidades) e ângulo em graus. */
export interface FreePlacement {
  x: number;
  y: number;
  angle: number;
}

/** Contorno de um item: hull normalizado (0..1 no quadrado da arte) e tamanho em unidades. */
export interface FreeShape {
  hull: Vec[];
  w: number;
  h: number;
  /** Contorno usado contra a borda do quadro, quando o de colisão é menor que a arte
   *  (a arte não pode passar da borda, senão aparece cortada). Sem ele, vale `hull`. */
  edgeHull?: Vec[];
}

/** Contorno padrão (item sem arte): o quadrado com uma pequena margem. */
export const SQUARE_HULL: Vec[] = [
  { x: 0.06, y: 0.06 },
  { x: 0.94, y: 0.06 },
  { x: 0.94, y: 0.94 },
  { x: 0.06, y: 0.94 },
];

const EPS = 1e-6;

/** Contorno convexo (monotone chain), no sentido anti-horário, sem pontos colineares. */
export function convexHull(points: Vec[]): Vec[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: Vec, a: Vec, b: Vec) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Vec[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Vec[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/**
 * Hull normalizado a partir do canal alfa de uma imagem (RGBA, size×size).
 * Usa os cantos de cada pixel opaco da borda de cada linha, então o contorno abraça a arte.
 */
export function hullFromAlpha(rgba: ArrayLike<number>, size: number, threshold = 40): Vec[] {
  const pts: Vec[] = [];
  for (let y = 0; y < size; y++) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < size; x++) {
      if (rgba[(y * size + x) * 4 + 3] > threshold) {
        if (first < 0) first = x;
        last = x;
      }
    }
    if (first < 0) continue;
    pts.push({ x: first, y }, { x: first, y: y + 1 }, { x: last + 1, y }, { x: last + 1, y: y + 1 });
  }
  if (pts.length < 3) return SQUARE_HULL;
  return simplifyHull(convexHull(pts).map((p) => ({ x: p.x / size, y: p.y / size })), 28);
}

/**
 * Contorno de colisão: o hull encolhido em direção ao centro (k = 0,9 tira 10%). Assim um
 * item que só encosta na borda de papel do outro ainda pode ficar ali; o hover usa o hull inteiro.
 */
export function shrinkHull(hull: Vec[], k: number): Vec[] {
  let cx = 0;
  let cy = 0;
  for (const p of hull) {
    cx += p.x;
    cy += p.y;
  }
  cx /= hull.length;
  cy /= hull.length;
  return hull.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }));
}

/** Reduz o hull a no máximo `max` vértices, tirando os que menos mudam a área. */
export function simplifyHull(hull: Vec[], max: number): Vec[] {
  const h = [...hull];
  const area = (a: Vec, b: Vec, c: Vec) => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  while (h.length > max) {
    let best = 0;
    let bestArea = Infinity;
    for (let i = 0; i < h.length; i++) {
      const a = area(h[(i - 1 + h.length) % h.length], h[i], h[(i + 1) % h.length]);
      if (a < bestArea) {
        bestArea = a;
        best = i;
      }
    }
    h.splice(best, 1);
  }
  return h;
}

/** Polígono do item no quadro (unidades), já girado e posicionado. */
export function placedPolygon(shape: FreeShape, p: FreePlacement): Vec[] {
  const rad = (p.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return shape.hull.map((v) => {
    const lx = (v.x - 0.5) * shape.w;
    const ly = (v.y - 0.5) * shape.h;
    return { x: p.x + lx * cos - ly * sin, y: p.y + lx * sin + ly * cos };
  });
}

/** Polígono do item contra a borda do quadro (contorno inteiro da arte). */
export function placedEdge(shape: FreeShape, p: FreePlacement): Vec[] {
  return placedPolygon(shape.edgeHull ? { ...shape, hull: shape.edgeHull } : shape, p);
}

/** Ponto dentro de polígono convexo. */
export function pointInPolygon(pt: Vec, poly: Vec[]): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const c = (b.x - a.x) * (pt.y - a.y) - (b.y - a.y) * (pt.x - a.x);
    if (Math.abs(c) < EPS) continue;
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

const project = (poly: Vec[], ax: Vec) => {
  let min = Infinity;
  let max = -Infinity;
  for (const p of poly) {
    const d = p.x * ax.x + p.y * ax.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
};

const centroid = (poly: Vec[]): Vec => {
  let x = 0;
  let y = 0;
  for (const p of poly) {
    x += p.x;
    y += p.y;
  }
  return { x: x / poly.length, y: y / poly.length };
};

/**
 * Teorema do eixo separador entre dois polígonos convexos. Se eles se sobrepõem, devolve o
 * menor vetor que tira `a` de dentro de `b`; encostar não conta como colisão.
 */
export function separation(a: Vec[], b: Vec[], tolerance = 1e-4): Vec | null {
  let best = Infinity;
  let axis: Vec = { x: 0, y: 0 };
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const len = Math.hypot(q.y - p.y, q.x - p.x);
      if (len < EPS) continue;
      const n = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
      const pa = project(a, n);
      const pb = project(b, n);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= tolerance) return null;
      if (overlap < best) {
        best = overlap;
        axis = n;
      }
    }
  }
  const ca = centroid(a);
  const cb = centroid(b);
  const dir = (ca.x - cb.x) * axis.x + (ca.y - cb.y) * axis.y < 0 ? -1 : 1;
  return { x: axis.x * best * dir, y: axis.y * best * dir };
}

/** Quanto mover o polígono para ele caber no quadro (null se é maior que o quadro). */
export function boundsShift(poly: Vec[], width: number, height: number): Vec | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  if (maxX - minX > width + EPS || maxY - minY > height + EPS) return null;
  return {
    x: minX < 0 ? -minX : maxX > width ? width - maxX : 0,
    y: minY < 0 ? -minY : maxY > height ? height - maxY : 0,
  };
}

export interface FreeBoard {
  width: number;
  height: number;
  /** Polígonos dos outros itens, já posicionados. */
  others: Vec[][];
}

/** O item cabe ali: dentro do quadro e sem atravessar ninguém. */
export function isFreeSpot(shape: FreeShape, p: FreePlacement, board: FreeBoard): boolean {
  const shift = boundsShift(placedEdge(shape, p), board.width, board.height);
  if (!shift || Math.abs(shift.x) > 1e-3 || Math.abs(shift.y) > 1e-3) return false;
  const poly = placedPolygon(shape, p);
  return board.others.every((o) => !separation(poly, o));
}

/** Empurra o item para fora dos outros e para dentro do quadro (algumas iterações). */
export function pushOut(shape: FreeShape, p: FreePlacement, board: FreeBoard, iterations = 12): FreePlacement | null {
  let cur = { ...p };
  for (let i = 0; i < iterations; i++) {
    const shift = boundsShift(placedEdge(shape, cur), board.width, board.height);
    if (!shift) return null;
    cur = { ...cur, x: cur.x + shift.x, y: cur.y + shift.y };
    let moved = Math.abs(shift.x) > 1e-4 || Math.abs(shift.y) > 1e-4;
    const placed = placedPolygon(shape, cur);
    for (const o of board.others) {
      const mtv = separation(placed, o);
      if (mtv) {
        cur = { ...cur, x: cur.x + mtv.x * 1.02, y: cur.y + mtv.y * 1.02 };
        moved = true;
        break;
      }
    }
    if (!moved) return cur;
  }
  return isFreeSpot(shape, cur, board) ? cur : null;
}

/**
 * Para onde o item vai quando o jogador o arrasta para `target`, saindo de `from` (que já era
 * válido): desliza encostando nos outros; se não der, para no último ponto livre do caminho.
 */
export function resolveDrag(shape: FreeShape, from: FreePlacement | null, target: FreePlacement, board: FreeBoard): FreePlacement | null {
  const pushed = pushOut(shape, target, board);
  // não aceita empurrões grandes (o item "pularia" por cima de outro)
  if (pushed && Math.hypot(pushed.x - target.x, pushed.y - target.y) < 0.9) return pushed;
  if (!from || !isFreeSpot(shape, from, board)) return pushed;
  let lo = 0;
  let hi = 1;
  const at = (t: number): FreePlacement => ({
    x: from.x + (target.x - from.x) * t,
    y: from.y + (target.y - from.y) * t,
    angle: from.angle + (target.angle - from.angle) * t,
  });
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (isFreeSpot(shape, at(mid), board)) lo = mid;
    else hi = mid;
  }
  return at(lo);
}

/** Primeiro lugar livre, de cima para baixo e da esquerda para a direita. */
export function findFreePlacement(shape: FreeShape, board: FreeBoard, step = 0.25, angles = [0, 90]): FreePlacement | null {
  for (let y = 0; y <= board.height + EPS; y += step) {
    for (let x = 0; x <= board.width + EPS; x += step) {
      for (const angle of angles) {
        const p = { x, y, angle };
        if (isFreeSpot(shape, p, board)) return p;
      }
    }
  }
  return null;
}
