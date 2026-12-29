// Recorta o desenho do escudo (public/armadura/escudo.png) nos seus cacos, para animar cada um.
// Cada caco é uma região ligada de pixels opacos; a borda suave vai junto com o vizinho.

export interface Shard {
  image: HTMLCanvasElement;
  /** Centro em relação ao centro do escudo, e tamanho: tudo em frações do lado. */
  dx: number;
  dy: number;
  w: number;
  h: number;
  /** 0 a 1, fixo por caco: varia atraso, giro e alcance. */
  seed: number;
}

let cache: Promise<Shard[]> | null = null;

export function loadShards(): Promise<Shard[]> {
  cache ??= new Promise<Shard[]>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(cut(img));
    img.onerror = () => {
      cache = null;
      reject(new Error('escudo não carregou'));
    };
    img.src = '/armadura/escudo.png';
  });
  return cache;
}

function cut(img: HTMLImageElement): Shard[] {
  const size = img.naturalWidth;
  const source = document.createElement('canvas');
  source.width = source.height = size;
  const sctx = source.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0);
  const pixels = sctx.getImageData(0, 0, size, size).data;
  const alpha = (i: number) => pixels[i * 4 + 3];
  const around = (i: number) => {
    const x = i % size;
    return [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size].filter((j) => j >= 0 && j < size * size);
  };

  const owner = new Int32Array(size * size);
  const groups: number[][] = [];
  for (let start = 0; start < owner.length; start++) {
    if (owner[start] || alpha(start) < 128) continue;
    const id = groups.length + 1;
    const members = [start];
    owner[start] = id;
    for (let k = 0; k < members.length; k++) {
      for (const j of around(members[k])) {
        if (!owner[j] && alpha(j) >= 128) {
          owner[j] = id;
          members.push(j);
        }
      }
    }
    groups.push(members);
  }
  // borda suavizada: duas passadas para fora de cada caco
  for (let pass = 0; pass < 2; pass++) {
    for (const members of groups) {
      const id = owner[members[0]];
      for (const i of members.slice()) {
        for (const j of around(i)) {
          if (!owner[j] && alpha(j) > 0) {
            owner[j] = id;
            members.push(j);
          }
        }
      }
    }
  }

  return groups
    .filter((members) => members.length > 6)
    .map((members, n) => {
      let x0 = size, y0 = size, x1 = 0, y1 = 0;
      for (const i of members) {
        const x = i % size;
        const y = (i / size) | 0;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const w = x1 - x0 + 1;
      const h = y1 - y0 + 1;
      const image = document.createElement('canvas');
      image.width = w;
      image.height = h;
      const data = new ImageData(w, h);
      for (const i of members) {
        const at = ((((i / size) | 0) - y0) * w + ((i % size) - x0)) * 4;
        data.data.set(pixels.subarray(i * 4, i * 4 + 4), at);
      }
      image.getContext('2d')!.putImageData(data, 0, 0);
      return {
        image,
        dx: (x0 + w / 2) / size - 0.5,
        dy: (y0 + h / 2) / size - 0.5,
        w: w / size,
        h: h / size,
        seed: (n * 0.618034) % 1,
      };
    });
}
