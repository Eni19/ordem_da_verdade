// Medidas do círculo de rituais (sistema da arte, 1000 × 1034) e o desenho dele com o NEX aceso, para a
// versão em SVG (CirculoNex) e a textura da cena 3D (ritualCena) ficarem iguais.

import { MARCOS_NEX } from '@/utils/nex';

export const CX = 500;
export const CY = 517;
export const LARGURA = 1000;
export const ALTURA = 1034;
/** Faixa das runas do anel, entre as duas linhas. */
export const RAIO_RUNAS = 293;
export const FAIXA = 50;
/** Mais estreita que a faixa, para a cor não pegar nas linhas do anel. */
export const LUZ = 40;
/** Cor única da exposição: sigilos, olho e rótulo. */
export const COR_NEX = '#d8b4fe';
/** Raio em que ficam as luas. */
export const RAIO_LUAS = 420;
const FOLGA = 5; // graus livres em volta de cada marco

export const ponto = (graus: number, raio: number) => {
  const a = ((graus - 90) * Math.PI) / 180;
  return { x: CX + raio * Math.cos(a), y: CY + raio * Math.sin(a) };
};

export const TRECHOS = MARCOS_NEX.map((marco, i) => {
  const inicio = i * 36 + FOLGA;
  const fim = (i + 1) * 36 - FOLGA;
  const de = ponto(inicio, RAIO_RUNAS);
  const ate = ponto(fim, RAIO_RUNAS);
  return {
    marco,
    inicio,
    fim,
    no: ponto((i + 1) * 36, RAIO_RUNAS),
    d: `M ${de.x} ${de.y} A ${RAIO_RUNAS} ${RAIO_RUNAS} 0 0 1 ${ate.x} ${ate.y}`,
  };
});

/** Onde fica o ponto do marco, nas medidas da arte. */
export const posicaoDoMarco = (marco: number) => TRECHOS.find((t) => t.marco === marco)?.no ?? { x: CX, y: CY };

/** A arte com as runas apagadas e acesas, sem os controles. */
export function desenharCirculo(arte: HTMLImageElement, valor: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(arte, 0, 0, LARGURA, ALTURA);
  // só pinta onde já há tinta
  ctx.globalCompositeOperation = 'source-atop';
  const arco = (de: number, ate: number, cor: string, largura: number) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.beginPath();
    ctx.arc(CX, CY, RAIO_RUNAS, ((de - 90) * Math.PI) / 180, ((ate - 90) * Math.PI) / 180);
    ctx.stroke();
  };
  arco(0, 360, 'rgba(0,0,0,0.62)', FAIXA);
  for (const t of TRECHOS) if (t.marco <= valor) arco(t.inicio, t.fim, '#f0e2ff', LUZ);
  // a lua do topo passa por cima da faixa e continua branca
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.arc(500, 254, 57, 0, Math.PI * 2);
  ctx.clip();
  ctx.clearRect(400, 190, 200, 130);
  ctx.drawImage(arte, 0, 0, LARGURA, ALTURA);
  return canvas;
}
