// Rolo de números dentro do cartão do dado durante a rolagem do teste, no mesmo desenho da
// rolagem de sanidade (SanityReels): os números sobem embaçados, o rolo freia e, ao travar,
// o número fica nítido com brilho e dá um tranco. Anima sozinho por tempo real, mexendo direto
// no DOM (sem renderizar o DiceRoller a cada quadro). O ritmo vem de utils/reelRoll.

import { useEffect, useRef } from 'react';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { reelFace, reelPosition, type ReelPlan } from '@/utils/reelRoll';

interface RollReelProps {
  plan: ReelPlan;
  /** performance.now() do início da rolagem */
  start: number;
  color: string;
}

const ROWS = [-1, 0, 1] as const;

export default function RollReel({ plan, start, color }: RollReelProps) {
  const rowsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const paint = (pos: number, done: boolean) => {
      const center = Math.round(pos);
      const frac = pos - center; // -0,5..0,5
      ROWS.forEach((k, i) => {
        const el = rowsRef.current[i];
        if (!el) return;
        el.textContent = String(done && k === 0 ? plan.value : reelFace(center + k, plan.sides));
        // números sobem: o próximo vem de baixo
        el.style.top = `${50 + (k - frac) * 62}%`;
        el.style.opacity = done ? (k === 0 ? '1' : '0') : k === 0 ? '1' : '0.28';
        el.style.filter = done ? 'none' : 'blur(1.1px)';
        el.style.color = done ? '#fff' : color;
        el.style.textShadow = done ? `0 0 16px ${color}, 0 0 4px ${color}` : 'none';
      });
    };
    const loop = (now: number) => {
      const t = Math.max(0, (now - start) / 1000);
      const { pos, done } = reelPosition(plan, t);
      paint(pos, done);
      if (done) {
        boxRef.current?.classList.add('roll-reel-locked');
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    paint(plan.offset, false);
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [plan, start, color]);

  return (
    <div ref={boxRef} className="roll-reel absolute inset-0 z-[1] pointer-events-none bg-black/70">
      {ROWS.map((k, i) => (
        <span
          key={k}
          ref={(el) => {
            rowsRef.current[i] = el;
          }}
          className="absolute inset-x-0 text-center leading-none tabular-nums"
          style={{
            transform: 'translateY(-50%)',
            fontFamily: INSANITY_DIE_FONT,
            fontSize: 'clamp(2rem, 7vw, 3.1rem)',
          }}
        />
      ))}
    </div>
  );
}
