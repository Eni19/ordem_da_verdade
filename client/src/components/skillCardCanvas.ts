// Desenho das cartas de habilidade em <canvas>: a arte (ilustração própria ou gerada:
// manchas de cor, pinceladas e um sigilo), a face completa (moldura, etiqueta, nome, estatísticas)
// e o verso. Usado como textura na vitrine 3D e como imagem nas cartas da ficha.

import type { Sigilo } from '@/data/sigilos';
import { seededRandom, THEME_RED, type SkillCardModel } from '@/utils/skillCards';

export const CARD_W = 512;
export const CARD_H = 716;
// Paleta "cripta": preto-ameixa, borda magenta (como as ilustrações) e texto osso-rosado
export const CARD_COLORS = {
  frameTop: '#1b0c15',
  frameBottom: '#080409',
  edge: '#e0245e',
  text: '#f4e6ec',
  muted: 'rgba(244,230,236,0.55)',
};
const C = CARD_COLORS;

// Ilustrações próprias já carregadas (URL -> imagem)
const imageCache = new Map<string, HTMLImageElement>();
/** Carrega as ilustrações das cartas antes de desenhar (as que falharem usam a arte gerada). */
export async function ensureCardImages(cards: SkillCardModel[]): Promise<void> {
  const urls = Array.from(new Set(cards.map((c) => c.image).filter((u): u is string => !!u && !imageCache.has(u))));
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            imageCache.set(url, img);
            // decodifica fora do desenho
            img.decode().then(resolve, () => resolve());
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
}

/** Garante as fontes da ficha antes de desenhar texto no canvas. */
export async function ensureCardFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([
    document.fonts.load('64px "Bebas Neue"'),
    document.fonts.load('700 16px "Roboto Mono"'),
    document.fonts.load('400 16px "Roboto Mono"'),
  ]).catch(() => undefined);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};
const mix = (hex: string, other: string, t: number) => {
  const a = hexToRgb(hex);
  const b = hexToRgb(other);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

function desenharSigilo(ctx: CanvasRenderingContext2D, sigilo: Sigilo, cor: string, cx: number, cy: number, tamanho: number) {
  ctx.save();
  ctx.translate(cx - tamanho / 2, cy - tamanho / 2);
  ctx.scale(tamanho / 100, tamanho / 100);
  ctx.strokeStyle = ctx.fillStyle = 'rgba(255,240,225,0.95)';
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 3.6;
  ctx.shadowColor = cor;
  ctx.shadowBlur = 26;
  const traco = new Path2D(sigilo.traco);
  // duas passadas: o brilho da cor fica mais denso em volta do traço
  ctx.stroke(traco);
  ctx.stroke(traco);
  for (const [x, y, r] of sigilo.pontos ?? []) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function sigiloGerado(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h, accent, blank, rand }: { x: number; y: number; w: number; h: number; accent: string; blank: boolean; rand: () => number },
) {
  const sx = x + w / 2;
  const sy = y + h * 0.4;
  const sr = Math.min(w, h) * 0.26;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rand() * Math.PI);
  ctx.strokeStyle = blank ? 'rgba(235,226,204,0.35)' : 'rgba(255,240,225,0.85)';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 24;
  ctx.lineWidth = 2.2;
  if (blank) ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, sr, 0, Math.PI * 2);
  ctx.stroke();
  if (!blank) {
    ctx.beginPath();
    ctx.arc(0, 0, sr * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    const points = 5 + Math.floor(rand() * 4);
    const skip = points % 2 === 0 ? 3 : 2;
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const a = ((i * skip) / points) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * sr * 0.78;
      const py = Math.sin(a) * sr * 0.78;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // runas em volta
    ctx.lineWidth = 1.6;
    const ticks = 12 + Math.floor(rand() * 12);
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      const len = 6 + rand() * 14;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * sr * 1.06, Math.sin(a) * sr * 1.06);
      ctx.lineTo(Math.cos(a) * (sr * 1.06 + len), Math.sin(a) * (sr * 1.06 + len));
      ctx.stroke();
    }
    // olho / núcleo
    ctx.fillStyle = 'rgba(255,240,225,0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, 4 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.setLineDash([]);
    ctx.font = `${Math.round(sr)}px "Bebas Neue"`;
    ctx.fillStyle = 'rgba(235,226,204,0.4)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, sr * 0.06);
  }
  ctx.restore();
}

/** Arte da carta no retângulo (x, y, w, h): fundo escuro, brilhos, pinceladas, sigilo, grão. */
export function drawCardArt(ctx: CanvasRenderingContext2D, card: SkillCardModel, x: number, y: number, w: number, h: number) {
  const rand = seededRandom(card.seed);
  const blank = card.key === 'blank';
  const accent = card.color;
  const second = card.profile ? THEME_RED : '#8d1028';

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const img = card.image ? imageCache.get(card.image) : undefined;
  if (img) {
    // ilustração própria, recortada para cobrir a janela (foco um pouco acima do centro)
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * scale;
    const ih = img.naturalHeight * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) * 0.35, iw, ih);
    const v = ctx.createRadialGradient(x + w / 2, y + h * 0.45, Math.min(w, h) * 0.35, x + w / 2, y + h / 2, Math.max(w, h) * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = v;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }

  // fundo
  const base = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
  base.addColorStop(0, mix(accent, '#000000', 0.82));
  base.addColorStop(1, '#050304');
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);

  // brilhos grandes
  ctx.globalCompositeOperation = 'screen';
  const glows = blank ? 2 : 5;
  for (let i = 0; i < glows; i++) {
    const gx = x + rand() * w;
    const gy = y + rand() * h * 0.8;
    const gr = (0.35 + rand() * 0.5) * Math.max(w, h);
    const color = [accent, second, mix(accent, '#ffffff', 0.35), mix(second, '#000000', 0.3)][i % 4];
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, rgba(color, blank ? 0.25 : 0.55));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  // pinceladas em redemoinho
  const strokes = blank ? 18 : 70;
  for (let i = 0; i < strokes; i++) {
    const cx = x + w * (0.5 + (rand() - 0.5) * 0.9);
    const cy = y + h * (0.42 + (rand() - 0.5) * 0.8);
    const r = 30 + rand() * w * 0.45;
    const a0 = rand() * Math.PI * 2;
    const a1 = a0 + (0.4 + rand() * 1.4) * (rand() > 0.5 ? 1 : -1);
    ctx.strokeStyle = rgba(rand() > 0.35 ? accent : second, 0.06 + rand() * 0.18);
    ctx.lineWidth = 1 + rand() * 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1, a1 < a0);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  // sigilo: o próprio da carta ou um gerado pela semente
  if (card.sigilo) desenharSigilo(ctx, card.sigilo, accent, x + w / 2, y + h * 0.36, Math.min(w, h) * 0.6);
  else sigiloGerado(ctx, { x, y, w, h, accent, blank, rand });

  // faíscas
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rgba(rand() > 0.5 ? '#ffffff' : accent, 0.15 + rand() * 0.5);
    ctx.fillRect(x + rand() * w, y + rand() * h, 1.5, 1.5);
  }
  // grão
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x + rand() * w, y + rand() * h, 2, 2);
  }
  // vinheta
  const v = ctx.createRadialGradient(x + w / 2, y + h * 0.45, Math.min(w, h) * 0.3, x + w / 2, y + h / 2, Math.max(w, h) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = v;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Texto que encolhe até caber na largura. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, family: string, weight = '') {
  const largura = (s: number) => {
    ctx.font = `${weight} ${s}px ${family}`.trim();
    return ctx.measureText(text).width;
  };
  const inteira = largura(size);
  if (inteira <= maxWidth) return size;
  // a largura é quase proporcional: começa perto do certo, em vez de medir de 2 em 2 (caro)
  let s = Math.max(12, size - 2 * Math.ceil((size * (1 - maxWidth / inteira)) / 2));
  while (s + 2 < size && largura(s + 2) <= maxWidth) s += 2;
  while (largura(s) > maxWidth && s > 12) s -= 2;
  return s;
}

/** Face da carta (figurinha): arte ocupando a carta inteira, nome e estatísticas por cima, na base. */
export function renderCardFace(card: SkillCardModel, options: { known?: boolean } = {}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;
  const inset = 14;
  const artX = inset;
  const artY = inset;
  const artW = CARD_W - inset * 2;
  const artH = CARD_H - inset * 2;

  // borda de corte da figurinha
  roundRect(ctx, 0, 0, CARD_W, CARD_H, 32);
  ctx.fillStyle = C.frameBottom;
  ctx.fill();
  roundRect(ctx, 3, 3, CARD_W - 6, CARD_H - 6, 30);
  ctx.strokeStyle = rgba(C.edge, 0.85);
  ctx.lineWidth = 4;
  ctx.stroke();

  // arte sangrando até a borda
  ctx.save();
  roundRect(ctx, artX, artY, artW, artH, 22);
  ctx.clip();
  drawCardArt(ctx, card, artX, artY, artW, artH);
  const shade = ctx.createLinearGradient(0, artY + artH * 0.55, 0, artY + artH);
  shade.addColorStop(0, 'rgba(8,4,9,0)');
  shade.addColorStop(0.6, 'rgba(8,4,9,0.78)');
  shade.addColorStop(1, 'rgba(8,4,9,0.96)');
  ctx.fillStyle = shade;
  ctx.fillRect(artX, artY, artW, artH);
  ctx.restore();

  // selo (inicial do perfil)
  const bx = artX + 40;
  const by = artY + 40;
  ctx.beginPath();
  ctx.arc(bx, by, 28, 0, Math.PI * 2);
  ctx.fillStyle = C.frameBottom;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.edge;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx, by, 20, 0, Math.PI * 2);
  ctx.fillStyle = card.color;
  ctx.fill();
  ctx.font = '28px "Bebas Neue"';
  ctx.fillStyle = '#0a0a0a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.selo ?? (card.core ? '★' : card.profile ? card.profile[0].toUpperCase() : '✦'), bx, by + 2);

  // número da coleção
  if (card.number) {
    ctx.font = '700 20px "Roboto Mono"';
    const nw = ctx.measureText(card.number).width + 22;
    roundRect(ctx, artX + artW - nw - 16, artY + 22, nw, 36, 8);
    ctx.fillStyle = 'rgba(8,4,9,0.75)';
    ctx.fill();
    ctx.strokeStyle = rgba(C.edge, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = C.text;
    ctx.fillText(card.number, artX + artW - nw / 2 - 16, artY + 41);
  }

  // etiqueta
  const left = artX + 24;
  ctx.font = '700 19px "Roboto Mono"';
  const tag = card.tag.toUpperCase();
  const tagW = ctx.measureText(tag).width + 22;
  const tagY = artY + artH - 214;
  roundRect(ctx, left, tagY, tagW, 32, 6);
  ctx.fillStyle = card.color;
  ctx.fill();
  ctx.fillStyle = '#0a0a0a';
  ctx.textAlign = 'left';
  ctx.fillText(tag, left + 11, tagY + 17);

  // nome
  const name = card.name.toUpperCase();
  ctx.fillStyle = C.text;
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 14;
  fitText(ctx, name, artW - 48, 92, '"Bebas Neue"');
  ctx.fillText(name, left, artY + artH - 92);
  ctx.shadowBlur = 0;

  // estatísticas em linha: valor grande + rótulo
  const colW = (artW - 48) / 3;
  card.stats.forEach((stat, i) => {
    const x = left + colW * i;
    if (i > 0) {
      ctx.strokeStyle = rgba(C.edge, 0.45);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 12, artY + artH - 74);
      ctx.lineTo(x - 12, artY + artH - 26);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    fitText(ctx, stat.value, colW - 26, 44, '"Bebas Neue"');
    ctx.fillText(stat.value, x, artY + artH - 40);
    ctx.font = '700 16px "Roboto Mono"';
    ctx.fillStyle = C.muted;
    ctx.fillText(stat.label.toUpperCase(), x, artY + artH - 18);
  });

  // já na ficha: carimbo
  if (options.known) {
    ctx.save();
    ctx.translate(CARD_W / 2, CARD_H * 0.36);
    ctx.rotate(-0.22);
    ctx.strokeStyle = THEME_RED;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 6;
    roundRect(ctx, -170, -44, 340, 88, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = '62px "Bebas Neue"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = THEME_RED;
    ctx.fillText('NA FICHA', 0, 4);
    ctx.restore();
  }
  return canvas;
}

/** Verso: moldura escura, arte gerada e o nome do sistema. */
export function renderCardBack(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;
  roundRect(ctx, 0, 0, CARD_W, CARD_H, 30);
  ctx.fillStyle = C.frameBottom;
  ctx.fill();
  roundRect(ctx, 3, 3, CARD_W - 6, CARD_H - 6, 28);
  ctx.strokeStyle = rgba(C.edge, 0.8);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, 22, 22, CARD_W - 44, CARD_H - 44, 18);
  ctx.clip();
  drawCardArt(
    ctx,
    { key: 'back', profile: null, name: '', tag: '', stats: [], color: C.edge, seed: 1337, core: false },
    22,
    22,
    CARD_W - 44,
    CARD_H - 44,
  );
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  ctx.font = '54px "Bebas Neue"';
  ctx.fillText('ORDEM DA VERDADE', CARD_W / 2, CARD_H * 0.8);
  return canvas;
}

const faces = new Map<string, HTMLCanvasElement>();
let verso: HTMLCanvasElement | undefined;
/** Frente e verso guardados entre uma abertura e outra das vitrines. Fontes e ilustrações já carregadas. */
export function faceGuardada(card: SkillCardModel, known: boolean): HTMLCanvasElement {
  const chave = JSON.stringify([card, known]);
  let face = faces.get(chave);
  if (!face) faces.set(chave, (face = renderCardFace(card, { known })));
  return face;
}
export const versoGuardado = () => (verso ??= renderCardBack());

/** Devolve a vez ao navegador, para um trabalho longo não travar a página. */
export const respiro = () => new Promise<void>((ok) => window.setTimeout(ok));

const artCache = new Map<string, string>();
/** Arte da carta como imagem (data URL) para as cartas da ficha; guardada em cache. */
export function cardArtDataUrl(card: SkillCardModel, width = 480, height = 400): string {
  if (card.image) return card.image;
  const key = `${card.seed}:${card.color}:${card.key === 'blank'}:${width}x${height}`;
  const hit = artCache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  drawCardArt(canvas.getContext('2d')!, card, 0, 0, width, height);
  const url = canvas.toDataURL('image/jpeg', 0.86);
  artCache.set(key, url);
  return url;
}
