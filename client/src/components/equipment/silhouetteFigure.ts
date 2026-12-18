// Figura do painel de equipamento: a silhueta anatômica enviada pelo autor
// (public/equipment/silhueta.webp, fundo transparente, já recortada).
// As âncoras dos slots são pixels dessa imagem.

export const FIGURE_SRC = '/equipment/silhueta.webp';
export const FIGURE_W = 760;
export const FIGURE_H = 1867;
export const FIGURE_ASPECT = FIGURE_W / FIGURE_H;

export type BodyAnchor =
  | 'cabeca'
  | 'ombro'
  | 'peito'
  | 'tronco'
  | 'mao1'
  | 'mao2'
  | 'quadril'
  | 'coxa';

/** Pontos do corpo onde as linhas dos slots chegam (pixels da imagem). */
export const BODY_ANCHORS: Record<BodyAnchor, { x: number; y: number }> = {
  cabeca: { x: 372, y: 100 },
  ombro: { x: 512, y: 352 },
  peito: { x: 420, y: 436 },
  tronco: { x: 392, y: 712 },
  mao1: { x: 82, y: 974 },
  mao2: { x: 104, y: 1000 }, // também na mão esquerda: os dois slots de mão ficam desse lado e a linha não cruza a perna
  quadril: { x: 478, y: 872 }, // quadril direito: a Ferramenta fica do lado direito desde 2026-12-14
  coxa: { x: 452, y: 1212 },
};

/** Brilho do coração (pixels da imagem). */
export const HEART = { x: 382, y: 344 };

/** Pixel da imagem para UV (origem embaixo, como no WebGL). */
export function figureToUv(x: number, y: number): [number, number] {
  return [x / FIGURE_W, 1 - y / FIGURE_H];
}
