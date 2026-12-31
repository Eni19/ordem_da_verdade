// Riscos de luz em canvas 2D, no mesmo traço do impacto das cartas do level up (levelup/ImpactoCarta).

interface Faisca {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  dura: number;
  tamanho: number;
  cor: string;
  solta: boolean;
}

export interface Ponto {
  x: number;
  y: number;
}

export function criarFaiscas(tela: HTMLCanvasElement) {
  const ctx = tela.getContext('2d')!;
  let lista: Faisca[] = [];
  let limpa = true;
  let w = 0;
  let h = 0;

  return {
    medir(largura: number, altura: number) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      [w, h] = [largura, altura];
      tela.width = w * dpr;
      tela.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    /** Uma faísca que corre de um ponto a outro. */
    puxar(de: Ponto, ate: Ponto, cor: string) {
      const dura = 0.35 + Math.random() * 0.25;
      lista.push({
        ...de,
        vx: (ate.x - de.x) / dura,
        vy: (ate.y - de.y) / dura,
        vida: 0,
        dura,
        tamanho: 1 + Math.random(),
        cor,
        solta: false,
      });
    },
    /** Faíscas saindo da borda de um retângulo. */
    estourar(centro: Ponto, largura: number, altura: number, cor: string, quantas: number, forca = 1) {
      for (let i = 0; i < quantas; i++) {
        const ang = Math.random() * Math.PI * 2;
        const borda = Math.min(largura / 2 / Math.abs(Math.cos(ang) || 1e-6), altura / 2 / Math.abs(Math.sin(ang) || 1e-6));
        const vel = (180 + Math.random() ** 2 * 900) * forca;
        lista.push({
          x: centro.x + Math.cos(ang) * borda,
          y: centro.y + Math.sin(ang) * borda,
          vx: Math.cos(ang) * vel,
          vy: Math.sin(ang) * vel,
          vida: 0,
          dura: 0.45 + Math.random() * 0.75,
          tamanho: 1 + Math.random() * 2,
          cor: Math.random() < 0.3 ? '#fff' : cor,
          solta: true,
        });
      }
    },
    passo(dt: number) {
      // sem faíscas não há o que redesenhar
      if (limpa && !lista.length) return;
      ctx.clearRect(0, 0, w, h);
      limpa = !lista.length;
      if (limpa) return;
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      const freio = Math.exp(-3.2 * dt);
      lista = lista.filter((f) => {
        f.vida += dt;
        if (f.vida >= f.dura) return false;
        if (f.solta) {
          f.vx *= freio;
          f.vy = f.vy * freio + 420 * dt;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        const p = f.vida / f.dura;
        ctx.globalAlpha = f.solta ? 1 - p * p : Math.min(1, p * 2);
        ctx.strokeStyle = f.cor;
        ctx.lineWidth = f.tamanho;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x - f.vx * 0.028, f.y - f.vy * 0.028);
        ctx.stroke();
        return true;
      });
      ctx.globalAlpha = 1;
    },
  };
}
