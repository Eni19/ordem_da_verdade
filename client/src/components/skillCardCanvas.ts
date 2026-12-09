// Desenho das cartas de habilidade em <canvas>: a arte gerada (manchas de cor,
// pinceladas e um sigilo), a face completa (moldura, etiqueta, nome, estatísticas)
// e o verso. Usado como textura na vitrine 3D e como imagem nas cartas da ficha.

import { seededRandom, THEME_RED, type SkillCardModel } from '@/utils/skillCards';

export const CARD_W = 512;
export const CARD_H = 716;
const BONE = '#ebe2cc';
const BONE_DARK = '#cfc2a3';
const INK = '#1d1917';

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

  // sigilo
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
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${family}`.trim();
    if (ctx.measureText(text).width <= maxWidth) break;
    s -= 2;
  } while (s > 12);
  return s;
}

/** Face completa da carta (como a referência: moldura clara, arte, etiqueta, nome, 3 estatísticas, rodapé). */
export function renderCardFace(card: SkillCardModel, options: { known?: boolean } = {}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;
  const pad = 20;
  const footer = 56;
  const artX = pad;
  const artY = pad;
  const artW = CARD_W - pad * 2;
  const artH = CARD_H - pad - footer - pad / 2;
  const artBottom = artY + artH;

  // moldura
  roundRect(ctx, 0, 0, CARD_W, CARD_H, 30);
  const frame = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  frame.addColorStop(0, '#f3ecdb');
  frame.addColorStop(1, BONE_DARK);
  ctx.fillStyle = frame;
  ctx.fill();

  // arte
  ctx.save();
  roundRect(ctx, artX, artY, artW, artH, 20);
  ctx.clip();
  drawCardArt(ctx, card, artX, artY, artW, artH);
  // escurece embaixo para o texto
  const shade = ctx.createLinearGradient(0, artY + artH * 0.45, 0, artBottom);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0.75)');
  shade.addColorStop(1, 'rgba(0,0,0,0.95)');
  ctx.fillStyle = shade;
  ctx.fillRect(artX, artY, artW, artH);
  ctx.restore();
  // borda fina da janela da arte
  roundRect(ctx, artX, artY, artW, artH, 20);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // selo no canto (inicial do perfil)
  const bx = artX + 6;
  const by = artY + 6;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx + 26, by + 26, 30, 0, Math.PI * 2);
  ctx.fillStyle = BONE;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx + 26, by + 26, 22, 0, Math.PI * 2);
  ctx.fillStyle = card.color;
  ctx.fill();
  ctx.font = '30px "Bebas Neue"';
  ctx.fillStyle = '#0a0a0a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.core ? '★' : (card.profile ? card.profile[0].toUpperCase() : '✦'), bx + 26, by + 28);
  ctx.restore();

  // estatísticas
  const statsH = 64;
  const statsY = artBottom - statsH - 14;
  const statsX = artX + 18;
  const statsW = artW - 36;
  roundRect(ctx, statsX, statsY, statsW, statsH, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const colW = statsW / 3;
  card.stats.forEach((stat, i) => {
    const cx = statsX + colW * i + colW / 2;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(statsX + colW * i, statsY + 12);
      ctx.lineTo(statsX + colW * i, statsY + statsH - 12);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    fitText(ctx, stat.value, colW - 16, 32, '"Bebas Neue"');
    ctx.fillText(stat.value, cx, statsY + 36);
    ctx.font = '700 12px "Roboto Mono"';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(stat.label.toUpperCase(), cx, statsY + 54);
  });

  // nome
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  const nameSize = fitText(ctx, card.name.toUpperCase(), artW - 44, 78, '"Bebas Neue"');
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(card.name.toUpperCase(), artX + 22, statsY - 14);
  ctx.shadowBlur = 0;

  // etiqueta
  ctx.font = '700 15px "Roboto Mono"';
  const tag = card.tag.toUpperCase();
  const tagW = ctx.measureText(tag).width + 18;
  const tagY = statsY - 14 - nameSize * 0.86 - 30;
  roundRect(ctx, artX + 22, tagY, tagW, 24, 5);
  ctx.fillStyle = card.color;
  ctx.fill();
  ctx.fillStyle = '#0a0a0a';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, artX + 31, tagY + 13);

  // rodapé
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = '28px "Bebas Neue"';
  ctx.fillText('✦  ORDEM DA VERDADE', CARD_W / 2, CARD_H - footer / 2 - 4);

  // já na ficha: carimbo
  if (options.known) {
    ctx.save();
    ctx.translate(CARD_W / 2, CARD_H * 0.36);
    ctx.rotate(-0.22);
    ctx.strokeStyle = THEME_RED;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 6;
    roundRect(ctx, -170, -44, 340, 88, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = '62px "Bebas Neue"';
    ctx.fillStyle = THEME_RED;
    ctx.fillText('NA FICHA', 0, 4);
    ctx.restore();
  }
  return canvas;
}

/** Verso: fundo escuro com sigilo e o nome do sistema. */
export function renderCardBack(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;
  roundRect(ctx, 0, 0, CARD_W, CARD_H, 30);
  ctx.fillStyle = BONE_DARK;
  ctx.fill();
  ctx.save();
  roundRect(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 20);
  ctx.clip();
  drawCardArt(
    ctx,
    { key: 'back', profile: null, name: '', tag: '', stats: [], color: THEME_RED, seed: 1337, core: false },
    20,
    20,
    CARD_W - 40,
    CARD_H - 40,
  );
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = BONE;
  ctx.font = '54px "Bebas Neue"';
  ctx.fillText('ORDEM DA VERDADE', CARD_W / 2, CARD_H * 0.8);
  return canvas;
}

const artCache = new Map<string, string>();
/** Arte da carta como imagem (data URL) para as cartas da ficha; guardada em cache. */
export function cardArtDataUrl(card: SkillCardModel, width = 480, height = 400): string {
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
