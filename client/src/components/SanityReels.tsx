// Rolagem do teste de sanidade com suspense de cassino. Usada dentro do quadro do tórax
// (InsanityPanel) e na janela do teste sem WebGL (SanityTestDialog).
// - cada dado é um rolo de números girando dentro da silhueta do dado; os rolos param um a um,
//   da esquerda para a direita, desacelerando;
// - o último rolo fica sozinho: os outros apagam, ele cresce, a tela
//   treme cada vez mais e ele se arrasta número a número até parar;
// - um instante de silêncio e o resultado bate (clarão e tranco);
// - a soma mostra o que já parou mais "?" até o fim.
// Tudo por tempo real (performance.now), não por quadro. O resultado já vem sorteado (rolls).

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { DIE_NEON } from '@/components/thoraxScene';

interface SanityReelsProps {
  rolls: Array<{ sides: number; value: number }>;
  /** Chamado quando a soma final aparece */
  onFinish?: (total: number) => void;
  className?: string;
}

const ACCENT = 'var(--insanity)';

// silhueta de cada dado (em %, serve para o SVG e para o recorte do rolo)
const DIE_SHAPE: Record<number, Array<[number, number]>> = {
  4: [
    [50, 8],
    [93, 86],
    [7, 86],
  ],
  6: [
    [15, 15],
    [85, 15],
    [85, 85],
    [15, 85],
  ],
  8: [
    [50, 4],
    [95, 50],
    [50, 96],
    [5, 50],
  ],
  10: [
    [50, 4],
    [93, 44],
    [50, 96],
    [7, 44],
  ],
  12: [
    [50, 5],
    [95, 38],
    [78, 93],
    [22, 93],
    [5, 38],
  ],
  20: [
    [50, 4],
    [91, 27],
    [91, 73],
    [50, 96],
    [9, 73],
    [9, 27],
  ],
};
const shapeOf = (sides: number) => DIE_SHAPE[sides] ?? DIE_SHAPE[6];

// ---------- tempo dos rolos ----------
const SPIN_SPEED = 15; // números por segundo girando solto
const SILENCE = 0.45; // s de silêncio entre o último rolo parar e o resultado
interface ReelPlan {
  value: number;
  offset: number; // fase inicial, para os rolos não girarem iguais
  stopAt: number; // s: começa a desacelerar
  decel: number; // s: duração da desaceleração
  power: number; // curva: 3 normal, 5 no último (arrasta no fim)
  from: number; // posição ao começar a desacelerar
  distance: number; // quanto anda desacelerando (cai exatamente no valor)
}

function planReels(rolls: Array<{ sides: number; value: number }>): ReelPlan[] {
  const n = rolls.length;
  const gap = Math.max(0.28, Math.min(0.6, 1.8 / n));
  return rolls.map((r, i) => {
    const last = i === n - 1;
    // o último espera os outros pararem, mais uma pausa, e então se arrasta
    const stopAt = last ? (n === 1 ? 1.4 : 1.1 + (n - 2) * gap + 0.75 + 0.55) : 1.1 + i * gap;
    const decel = last ? 2.6 : 0.75;
    const power = last ? 5 : 3;
    const offset = Math.random() * r.sides;
    const from = offset + SPIN_SPEED * stopAt;
    const base = (SPIN_SPEED * decel) / power; // mesma velocidade no começo da freada
    // posição k mostra o número (k mod lados) + 1: anda o mínimo além de `base` até o valor
    const land = (((r.value - 1 - (from + base)) % r.sides) + r.sides) % r.sides;
    return { value: r.value, offset, stopAt, decel, power, from, distance: base + land };
  });
}

function reelPosition(plan: ReelPlan, t: number): { pos: number; done: boolean } {
  if (t < plan.stopAt) return { pos: plan.offset + SPIN_SPEED * t, done: false };
  const u = Math.min(1, (t - plan.stopAt) / plan.decel);
  const e = 1 - Math.pow(1 - u, plan.power);
  return { pos: plan.from + plan.distance * e, done: u >= 1 };
}

export default function SanityReels({ rolls, onFinish, className = '' }: SanityReelsProps) {
  const [, setTick] = useState(0);
  const [slam, setSlam] = useState(0); // muda a cada rolo que para (tranco)
  const [finished, setFinished] = useState(false);
  const plans = useRef<ReelPlan[]>([]);
  const positions = useRef<number[]>([]);
  const stopped = useRef<boolean[]>([]);
  const shakeRef = useRef<HTMLDivElement>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const n = rolls.length;
  const total = useMemo(() => rolls.reduce((s, r) => s + r.value, 0), [rolls]);

  useEffect(() => {
    plans.current = planReels(rolls);
    positions.current = plans.current.map((p) => p.offset);
    stopped.current = rolls.map(() => false);
    setFinished(false);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduce || !rolls.length) {
      positions.current = plans.current.map((p) => p.value - 1);
      stopped.current = rolls.map(() => true);
      setFinished(true);
      finishRef.current?.(total);
      return;
    }
    const start = performance.now();
    let done = false;
    let raf = 0;
    const loop = (now: number) => {
      // o carimbo do rAF pode vir antes do performance.now() do início
      const t = Math.max(0, (now - start) / 1000);
      let changed = false;
      plans.current.forEach((plan, i) => {
        const r = reelPosition(plan, t);
        positions.current[i] = r.pos;
        if (r.done && !stopped.current[i]) {
          stopped.current[i] = true;
          changed = true;
        }
      });
      const doneCount = stopped.current.filter(Boolean).length;
      const lastPlan = plans.current[n - 1];
      const suspense = !stopped.current[n - 1] && (n === 1 || stopped.current[n - 2]);
      const lastU = suspense ? Math.min(1, Math.max(0, (t - lastPlan.stopAt) / lastPlan.decel)) : 0;
      const allDone = doneCount === n;
      const sinceEnd = allDone ? t - (lastPlan.stopAt + lastPlan.decel) : -1;

      // tremor crescendo no último rolo
      if (shakeRef.current) {
        const amp = suspense && t > lastPlan.stopAt ? 1 + lastU * 3.5 : 0;
        shakeRef.current.style.transform = amp ? `translate(${(Math.random() - 0.5) * amp}px, ${(Math.random() - 0.5) * amp}px)` : '';
      }
      if (changed) setSlam((s) => s + 1);
      if (allDone && sinceEnd >= SILENCE && !done) {
        done = true;
        setFinished(true);
        finishRef.current?.(total);
      }
      setTick((x) => (x + 1) % 1_000_000);
      if (!(allDone && sinceEnd > SILENCE + 1.2)) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolls]);

  const lastSpinningAlone = !finished && n > 1 && stopped.current.slice(0, n - 1).every(Boolean) && !stopped.current[n - 1];
  const partial = useMemo(() => rolls.reduce((s, r, i) => s + (stopped.current[i] ? r.value : 0), 0), [rolls, slam]); // eslint-disable-line react-hooks/exhaustive-deps
  const missing = n - stopped.current.filter(Boolean).length;
  // dados menores quando há muitos
  const reelSize = n > 8 ? 'w-11 h-11 sm:w-14 sm:h-14' : n > 5 ? 'w-12 h-12 sm:w-16 sm:h-16' : 'w-14 h-14 sm:w-20 sm:h-20';

  return (
    <div className={`relative ${className}`}>
      {/* vinheta que aperta no último rolo */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{ background: 'radial-gradient(ellipse at center, transparent 22%, rgba(0,0,0,0.92) 72%)', opacity: lastSpinningAlone ? 1 : 0 }}
      />
      {/* clarão do resultado */}
      <AnimatePresence>
        {finished && (
          <motion.div
            key="flash"
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: `radial-gradient(circle at 50% 60%, #fff 0%, ${ACCENT} 28%, transparent 68%)` }}
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      <motion.div
        key={finished ? 'hit' : 'calm'}
        animate={finished ? { x: [0, -10, 8, -5, 3, 0], y: [0, 6, -4, 2, 0] } : {}}
        transition={{ duration: 0.45 }}
        className="relative h-full"
      >
        <div ref={shakeRef} className="h-full flex flex-col items-center justify-center gap-3 sm:gap-5 px-3">
          {/* rolos */}
          <div className="flex flex-wrap justify-center gap-x-2 gap-y-5 sm:gap-x-3">
            {rolls.map((r, i) => {
              const pos = positions.current[i] ?? 0;
              const isDone = !!stopped.current[i];
              const isLast = i === n - 1;
              const focus = lastSpinningAlone && isLast;
              const dim = lastSpinningAlone && !isLast;
              const color = DIE_NEON[r.sides] ?? '#fff';
              const shape = shapeOf(r.sides);
              const center = Math.round(pos);
              const frac = pos - center; // -0,5..0,5
              return (
                <motion.div
                  key={i}
                  className={`relative ${reelSize}`}
                  initial={{ opacity: 0, y: -10, scale: 0.6 }}
                  animate={{ y: 0, scale: focus ? 1.45 : 1, opacity: dim ? 0.28 : 1 }}
                  transition={{ duration: focus ? 0.6 : 0.3, ease: 'easeOut', delay: focus ? 0 : i * 0.04 }}
                  style={{ zIndex: focus ? 2 : 1 }}
                >
                  {/* tranco ao parar */}
                  <motion.div
                    key={isDone ? 'parado' : 'girando'}
                    className="absolute inset-0"
                    initial={isDone ? { scale: 1.3 } : false}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 14 }}
                  >
                    {/* o rolo, recortado pela silhueta do dado */}
                    <div className="absolute inset-0 bg-black/85" style={{ clipPath: `polygon(${shape.map(([x, y]) => `${x}% ${y}%`).join(',')})` }}>
                      {[-2, -1, 0, 1, 2].map((k) => {
                        const value = ((((center + k) % r.sides) + r.sides) % r.sides) + 1;
                        return (
                          <span
                            key={k}
                            className="absolute inset-x-0 text-center leading-none tabular-nums"
                            style={{
                              // números sobem: o próximo vem de baixo
                              top: `${(r.sides === 4 ? 60 : 50) + (k - frac) * 58}%`,
                              transform: 'translateY(-50%)',
                              fontFamily: INSANITY_DIE_FONT,
                              fontSize: n > 5 ? 'clamp(1rem, 3vw, 1.5rem)' : 'clamp(1.2rem, 3.6vw, 1.9rem)',
                              color: isDone ? '#fff' : color,
                              opacity: k === 0 ? 1 : 0.3,
                              filter: isDone ? undefined : 'blur(1.1px)',
                              textShadow: isDone ? `0 0 14px ${color}` : undefined,
                            }}
                          >
                            {value}
                          </span>
                        );
                      })}
                    </div>
                    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
                      <polygon
                        points={shape.map((p) => p.join(',')).join(' ')}
                        fill="none"
                        stroke={color}
                        strokeWidth={isDone || focus ? 3.2 : 2}
                        strokeLinejoin="round"
                        style={isDone || focus ? { filter: `drop-shadow(0 0 ${focus ? 10 : 6}px ${color})` } : undefined}
                      />
                      <polygon
                        points={shape.map((p) => p.join(',')).join(' ')}
                        fill="none"
                        stroke={color}
                        strokeOpacity={0.45}
                        strokeWidth={1.5}
                        strokeLinejoin="round"
                        transform={`translate(${isDone ? 3 : 1.5},${isDone ? -2.5 : 1}) rotate(${isDone ? 2 : -1} 50 50)`}
                      />
                    </svg>
                  </motion.div>
                </motion.div>
              );
            })}
          </div>

          {/* soma */}
          <div className="text-center">
            <div className="font-mono text-[9px] font-bold uppercase tracking-[0.35em] text-white/55">Soma</div>
            {finished ? (
              <motion.div
                key="total"
                className="heart-glitch font-display uppercase leading-[0.85] text-white tabular-nums text-[4.5rem] sm:text-[6.5rem]"
                data-text={String(total)}
                initial={{ scale: 1.9, opacity: 0, filter: 'blur(10px)' }}
                animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.4, ease: [0.2, 1.4, 0.4, 1] }}
                style={{ textShadow: `0 0 32px ${ACCENT}` }}
              >
                {total}
              </motion.div>
            ) : (
              <motion.div
                key={`p-${slam}`}
                className="font-display uppercase leading-[0.85] text-white/85 tabular-nums text-[2.6rem] sm:text-[3.6rem]"
                initial={{ scale: 1.12 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.25 }}
              >
                {partial}
                {missing > 0 && (
                  <span className="animate-pulse" style={{ color: ACCENT }}>
                    {' '}
                    + ?
                  </span>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
