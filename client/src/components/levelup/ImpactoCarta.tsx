// O instante em que a escolha é confirmada: ela sai da mesa girando até o centro, puxa energia, estoura
// em faíscas na cor dela e volta ao lugar. O level up segue quando ela termina (ou ao tocar para pular).

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import FrenteCarta from '@/components/FrenteCarta';
import { cardArtDataUrl } from '@/components/skillCardCanvas';
import type { SkillCardModel } from '@/utils/skillCards';

export interface Impacto {
  id: string;
  card: SkillCardModel;
  /** O que aconteceu, embaixo da carta: "Aprendida", "Aprimorado", "Máximo". */
  frase: string;
  /** 1 = comum; cresce com o nível alcançado. */
  forca: number;
  /** A carta estava virada para ler: chega girando do verso para a arte. */
  doVerso: boolean;
}

// tempos em ms
const CHEGA = 430;
const ESTOURO = 900;
const VOLTA = 1750;
const FIM = 2130;

interface Faisca {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  dura: number;
  tamanho: number;
  branca: boolean;
}

/** Riscos de luz: chegam às bordas da carta até o estouro e depois saem dela. */
function animarFaiscas(tela: HTMLCanvasElement, cor: string, forca: number, carta: { w: number; h: number }) {
  const ctx = tela.getContext('2d');
  if (!ctx) return () => {};
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  tela.width = w * dpr;
  tela.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const cx = w / 2;
  const cy = h / 2;
  const faiscas: Faisca[] = [];
  /** Ponto sorteado na borda da carta. */
  const naBorda = () => {
    const t = Math.random() * 2 * (carta.w + carta.h);
    if (t < carta.w) return { x: t - carta.w / 2, y: -carta.h / 2 };
    if (t < 2 * carta.w) return { x: t - 1.5 * carta.w, y: carta.h / 2 };
    const r = t - 2 * carta.w;
    return r < carta.h ? { x: -carta.w / 2, y: r - carta.h / 2 } : { x: carta.w / 2, y: r - 1.5 * carta.h };
  };

  const inicio = performance.now();
  let antes = inicio;
  let devendo = 0;
  let estourou = false;
  let quadro = requestAnimationFrame(function passo(agora) {
    const t = agora - inicio;
    const dt = Math.min(0.05, Math.max(0, agora - antes) / 1000);
    antes = agora;
    ctx.clearRect(0, 0, w, h);

    // energia sendo puxada, cada vez mais
    if (t > CHEGA - 80 && t < ESTOURO - 60) {
      devendo += dt * (60 + 150 * ((t - CHEGA) / (ESTOURO - CHEGA))) * forca;
      for (; devendo >= 1; devendo--) {
        const b = naBorda();
        const dist = 130 + Math.random() * 190;
        const ang = Math.atan2(b.y, b.x) + (Math.random() - 0.5) * 0.5;
        const dura = 0.22 + Math.random() * 0.16;
        const x = b.x + Math.cos(ang) * dist;
        const y = b.y + Math.sin(ang) * dist;
        faiscas.push({
          x: cx + x,
          y: cy + y,
          vx: (b.x - x) / dura,
          vy: (b.y - y) / dura,
          vida: 0,
          dura,
          tamanho: 1 + Math.random(),
          branca: false,
        });
      }
    }
    if (!estourou && t >= ESTOURO) {
      estourou = true;
      faiscas.length = 0;
      for (let i = 0; i < 110 * forca; i++) {
        const b = naBorda();
        const ang = Math.atan2(b.y, b.x) + (Math.random() - 0.5) * 0.7;
        const vel = (180 + Math.random() ** 2 * 900) * (0.85 + forca * 0.2);
        faiscas.push({
          x: cx + b.x,
          y: cy + b.y,
          vx: Math.cos(ang) * vel,
          vy: Math.sin(ang) * vel,
          vida: 0,
          dura: 0.45 + Math.random() * 0.75,
          tamanho: 1 + Math.random() * 2,
          branca: Math.random() < 0.3,
        });
      }
    }

    for (let i = faiscas.length - 1; i >= 0; i--) {
      const f = faiscas[i];
      f.vida += dt;
      if (f.vida >= f.dura) {
        faiscas.splice(i, 1);
        continue;
      }
      if (estourou) {
        const freio = Math.exp(-3.2 * dt);
        f.vx *= freio;
        f.vy = f.vy * freio + 420 * dt;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const p = f.vida / f.dura;
      ctx.globalAlpha = estourou ? 1 - p * p : Math.min(1, p * 2);
      ctx.strokeStyle = f.branca ? '#fff' : cor;
      ctx.lineWidth = f.tamanho;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x - f.vx * 0.028, f.y - f.vy * 0.028);
      ctx.stroke();
    }
    if (t < FIM) quadro = requestAnimationFrame(passo);
  });
  return () => cancelAnimationFrame(quadro);
}

export default function ImpactoCarta({
  impacto,
  lugar,
  onFim,
}: {
  impacto: Impacto;
  /** A carta na mesa: de onde a animação sai e para onde volta. */
  lugar: HTMLElement;
  onFim: () => void;
}) {
  const vooRef = useRef<HTMLDivElement>(null);
  const giroRef = useRef<HTMLDivElement>(null);
  const telaRef = useRef<HTMLCanvasElement>(null);
  const fim = useRef(onFim);
  fim.current = onFim;
  const { card, frase, forca } = impacto;

  useEffect(() => {
    const voo = vooRef.current!;
    const giro = giroRef.current!;
    const escala = Math.min(1.4, (window.innerHeight * 0.5) / voo.offsetHeight);
    const naMesa = () => {
      const r = lugar.getBoundingClientRect();
      const x = r.left + r.width / 2 - window.innerWidth / 2;
      const y = r.top + r.height / 2 - window.innerHeight / 2;
      return `translate(${x}px, ${y}px) scale(${r.width / voo.offsetWidth})`;
    };
    const centro = (s = 1, dx = 0, dy = 0) => `translate(${dx}px, ${dy}px) scale(${escala * s})`;

    // a carta de verdade fica fora da mesa enquanto esta voa
    lugar.style.visibility = 'hidden';
    const tremor = Array.from({ length: 11 }, (_, i) => {
      const f = (i / 10) * 3.5 * Math.min(1.6, forca);
      return { transform: centro(1 - 0.05 * (i / 10), i % 2 ? f : -f, i % 3 ? f * 0.5 : -f * 0.5) };
    });
    voo.animate([{ transform: naMesa() }, { transform: centro() }], {
      duration: CHEGA,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      fill: 'both',
    });
    giro.animate([{ transform: `rotateY(${impacto.doVerso ? -180 : 0}deg)` }, { transform: 'rotateY(360deg)' }], {
      duration: CHEGA + 60,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      fill: 'both',
    });
    const tempos = [
      window.setTimeout(
        () => voo.animate(tremor, { duration: ESTOURO - CHEGA - 60, easing: 'linear', fill: 'both' }),
        CHEGA + 60,
      ),
      window.setTimeout(() => {
        voo.animate([{ transform: centro(0.93) }, { transform: centro(1.16), offset: 0.22 }, { transform: centro() }], {
          duration: 520,
          easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
          fill: 'both',
        });
        // no celular, o aparelho acompanha
        navigator.vibrate?.(forca > 1.5 ? [35, 40, 60] : 35);
      }, ESTOURO),
      window.setTimeout(
        () =>
          voo.animate([{ transform: centro() }, { transform: naMesa() }], {
            duration: FIM - VOLTA,
            easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
            fill: 'both',
          }),
        VOLTA,
      ),
      window.setTimeout(() => fim.current(), FIM),
    ];
    const parar = animarFaiscas(telaRef.current!, card.color, forca, {
      w: voo.offsetWidth * escala,
      h: voo.offsetHeight * escala,
    });
    return () => {
      tempos.forEach((t) => window.clearTimeout(t));
      parar();
      lugar.style.visibility = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div
      className="lvl-impacto"
      style={{ '--card-accent': card.color } as React.CSSProperties}
      onClick={onFim}
      role="status"
      aria-label={`${card.name}: ${frase}`}
    >
      <div className="lvl-impacto-fundo" />
      <div className="lvl-impacto-onda" />
      {forca > 1 && <div className="lvl-impacto-onda is-segunda" />}
      <div ref={vooRef} className="lvl-impacto-carta" aria-hidden>
        <div ref={giroRef} className="lvl-impacto-giro">
          <FrenteCarta card={card} arte={cardArtDataUrl(card)} oculta={false} selo={frase}>
            <span className="lvl-impacto-brilho" />
          </FrenteCarta>
          <div className="skill-card-face is-back" />
        </div>
        <div className="lvl-impacto-clarao" />
      </div>
      <canvas ref={telaRef} className="absolute inset-0 h-full w-full" aria-hidden />
      <span className="lvl-impacto-frase" aria-hidden>
        {frase}
      </span>
    </div>,
    document.body,
  );
}
