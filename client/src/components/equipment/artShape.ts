// Contorno das artes (hull convexo do alfa), carregado uma vez por imagem e guardado em cache.
// Serve para o hover/clique seguir o recorte (e não o quadrado da imagem) e para a colisão
// da mochila livre.
import { useEffect, useState } from 'react';
import { SQUARE_HULL, hullFromAlpha, type Vec } from '@/utils/freeInventory';

const SIZE = 96;
const cache = new Map<string, Vec[]>();
const pending = new Map<string, Promise<Vec[]>>();

export function loadArtHull(url: string): Promise<Vec[]> {
  const hit = cache.get(url);
  if (hit) return Promise.resolve(hit);
  const wait = pending.get(url);
  if (wait) return wait;
  const p = new Promise<Vec[]>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(SQUARE_HULL);
        // "contain" num quadrado, igual ao object-contain dos <img>
        const k = Math.min(SIZE / img.naturalWidth, SIZE / img.naturalHeight);
        const dw = img.naturalWidth * k;
        const dh = img.naturalHeight * k;
        ctx.drawImage(img, (SIZE - dw) / 2, (SIZE - dh) / 2, dw, dh);
        const hull = hullFromAlpha(ctx.getImageData(0, 0, SIZE, SIZE).data, SIZE);
        cache.set(url, hull);
        resolve(hull);
      } catch {
        resolve(SQUARE_HULL);
      }
    };
    img.onerror = () => resolve(SQUARE_HULL);
    img.src = url;
  });
  pending.set(url, p);
  return p;
}

/** Contornos das artes pedidas (as que ainda carregam ficam fora do mapa). */
export function useArtHulls(urls: (string | undefined)[]): Record<string, Vec[]> {
  const key = Array.from(new Set(urls.filter(Boolean) as string[])).sort().join('|');
  const [hulls, setHulls] = useState<Record<string, Vec[]>>({});
  useEffect(() => {
    let alive = true;
    const list = key ? key.split('|') : [];
    for (const url of list) {
      const cached = cache.get(url);
      if (cached) {
        setHulls((h) => (h[url] ? h : { ...h, [url]: cached }));
        continue;
      }
      loadArtHull(url).then((hull) => {
        if (alive) setHulls((h) => ({ ...h, [url]: hull }));
      });
    }
    return () => {
      alive = false;
    };
  }, [key]);
  return hulls;
}
