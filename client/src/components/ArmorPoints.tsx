// Pontos de armadura ao lado da vitalidade: o escudo estilhaçado com o total no meio. Tocar
// mostra o botão que confirma o gasto de 1 ponto (reduz um dano em 10). Cada caco do desenho é animado num canvas maior que o
// botão (não ocupa espaço na caixa): os cacos se juntam ao vestir, saltam no golpe, ficam
// espalhados e apagados sem pontos e voltam ao consertar. As animações saem da mudança do total.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DAMAGE_PER_ARMOR_POINT } from '@/utils/armor';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { loadShards, type Shard } from './armorShards';

const SHIELD = 36; // lado do escudo, em px
const STAGE = 96; // área do canvas, com folga para os cacos voarem

type Motion = 'entrar' | 'golpe' | 'quebrar' | 'consertar' | 'repouso';
const DURATION: Record<Motion, number> = { entrar: 750, golpe: 620, quebrar: 800, consertar: 700, repouso: 220 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** Onde o caco está: deslocamento (fração do escudo), giro, opacidade e clarão. */
function pose(shard: Shard, motion: Motion, t: number, hover: number, broken: boolean) {
  const { dx, dy, seed } = shard;
  // quebrado: afastado do centro e caído
  const fallen = { x: dx * 0.22, y: dy * 0.16 + 0.07 + seed * 0.05, r: (seed - 0.5) * 0.7, a: 0.35, flash: 0 };
  const whole = { x: dx * 0.09 * hover, y: dy * 0.09 * hover, r: 0, a: 1, flash: 0 };
  const rest = broken ? fallen : whole;
  if (motion === 'entrar' || motion === 'consertar') {
    const k = easeBack(clamp((t - seed * 0.3) / 0.7));
    const from = motion === 'entrar' ? { x: dx * 1.1, y: dy * 1.1, r: (seed - 0.5) * 3, a: 0 } : fallen;
    return {
      x: from.x + (whole.x - from.x) * k,
      y: from.y + (whole.y - from.y) * k,
      r: from.r * (1 - k),
      a: clamp(from.a + (1 - from.a) * k),
      flash: Math.sin(Math.PI * clamp((t - 0.55) / 0.45)),
    };
  }
  if (motion === 'golpe') {
    const kick = Math.sin(Math.PI * clamp(t / 0.8)) * (1 - t * 0.5);
    const shake = Math.sin(t * 46) * (1 - t) * 0.05;
    return {
      x: rest.x + dx * kick * (0.25 + seed * 0.3) + shake,
      y: rest.y + dy * kick * (0.25 + seed * 0.3),
      r: (seed - 0.5) * kick * 1.4,
      a: 1,
      flash: clamp(1 - t * 3),
    };
  }
  if (motion === 'quebrar') {
    const k = easeOut(t);
    const jump = Math.sin(Math.PI * t) * 0.45;
    return {
      x: fallen.x * k + dx * jump,
      y: fallen.y * k + dy * jump + t * t * 0.02,
      r: fallen.r * k + (seed - 0.5) * jump * 3,
      a: 1 - (1 - fallen.a) * clamp((t - 0.4) / 0.6),
      flash: clamp(1 - t * 3),
    };
  }
  return rest;
}

interface Props {
  current: number;
  max: number;
  onSpend: () => void;
}

export default function ArmorPoints({ current, max, onSpend }: Props) {
  const label = `${current} de ${max} pontos de armadura`;
  const [asking, setAsking] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shards, setShards] = useState<Shard[] | null>(null);
  const anim = useRef<{ motion: Motion; start: number }>({ motion: 'entrar', start: 0 });
  const hover = useRef({ value: 0, target: 0 });
  const prev = useRef(current);
  const wake = useRef<() => void>(() => {});
  const [hit, setHit] = useState<number | null>(null);
  const broken = current <= 0;
  const brokenRef = useRef(broken);
  brokenRef.current = broken;

  useEffect(() => {
    let alive = true;
    loadShards().then((list) => {
      if (!alive) return;
      anim.current = { motion: 'entrar', start: performance.now() };
      setShards(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const before = prev.current;
    if (before === current) return;
    prev.current = current;
    const motion: Motion = current > before ? 'consertar' : current <= 0 ? 'quebrar' : 'golpe';
    anim.current = { motion, start: performance.now() };
    setHit(current < before ? performance.now() : null);
    wake.current();
  }, [current]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !shards) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.height = Math.round(STAGE * dpr);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = performance.now();

    const draw = (now: number) => {
      frame = 0;
      const { motion, start } = anim.current;
      const t = still ? 1 : clamp((now - start) / DURATION[motion]);
      const h = hover.current;
      const step = still ? 1 : (now - last) / 140;
      last = now;
      h.value += Math.max(-step, Math.min(step, h.target - h.value));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, STAGE, STAGE);
      let flash = 0;
      for (const shard of shards) {
        const p = pose(shard, motion, t, h.value, brokenRef.current);
        flash = Math.max(flash, p.flash);
        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.translate(STAGE / 2 + (shard.dx + p.x) * SHIELD, STAGE / 2 + (shard.dy + p.y) * SHIELD);
        ctx.rotate(p.r);
        ctx.drawImage(shard.image, (-shard.w * SHIELD) / 2, (-shard.h * SHIELD) / 2, shard.w * SHIELD, shard.h * SHIELD);
        ctx.restore();
      }
      // pinta os cacos de uma vez: a cor vem do tema (muda no Pavor) e apaga sem pontos
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = brokenRef.current && (motion !== 'quebrar' || t > 0.6) ? '#8a8a8a' : getComputedStyle(canvas).color;
      ctx.fillRect(0, 0, STAGE, STAGE);
      if (flash > 0) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = `rgba(255,255,255,${flash * 0.9})`;
        ctx.fillRect(0, 0, STAGE, STAGE);
      }
      if (t < 1 || h.value !== h.target) frame = requestAnimationFrame(draw);
    };

    wake.current = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    wake.current();
    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => {};
    };
  }, [shards]);

  const [hovering, setHovering] = useState(false);
  // os cacos se abrem com o mouse em cima e enquanto a pergunta está aberta
  useEffect(() => {
    hover.current.target = (hovering || asking) && !broken ? 1 : 0;
    // o repouso redesenha sem repetir a última animação
    if (performance.now() - anim.current.start > DURATION[anim.current.motion]) anim.current = { motion: 'repouso', start: 0 };
    wake.current();
  }, [hovering, asking, broken]);

  return (
    <div className="relative" style={{ width: SHIELD, height: SHIELD }}>
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-primary"
        style={{ width: STAGE, height: STAGE, maxWidth: 'none' }}
      />
      <Popover open={asking} onOpenChange={setAsking}>
        <PopoverTrigger asChild>
          <button
            type="button"
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => setHovering(false)}
            onFocus={() => setHovering(true)}
            onBlur={() => setHovering(false)}
            aria-label={label}
            title={label}
            className="relative grid h-full w-full place-items-center rounded-full transition-transform active:scale-90"
          >
            <motion.span
              key={current}
              initial={{ scale: 2.2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className={`font-mono text-sm font-bold leading-none ${broken ? 'text-white/50' : 'text-white'}`}
              style={{ textShadow: '0 0 3px #000, 0 0 6px #000, 0 1px 2px #000' }}
            >
              {current}
            </motion.span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="right"
          sideOffset={6}
          collisionPadding={4}
          className="w-auto rounded-none border-0 bg-transparent p-0 shadow-none"
        >
          <button
            type="button"
            onClick={() => {
              setAsking(false);
              if (!broken) onSpend();
            }}
            className="block whitespace-nowrap border border-primary bg-black px-1.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide text-primary hover:bg-primary hover:text-black"
          >
            {broken ? 'Sem pontos de armadura' : 'Gastar ponto de armadura'}
          </button>
        </PopoverContent>
      </Popover>
      <AnimatePresence>
        {hit !== null && (
          <motion.span
            key={hit}
            aria-hidden
            initial={{ y: 0, opacity: 0, scale: 0.6 }}
            animate={{ y: -30, opacity: [0, 1, 1, 0], scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
            onAnimationComplete={() => setHit(null)}
            className="pointer-events-none absolute inset-x-0 top-0 whitespace-nowrap text-center font-display text-xl leading-none text-white"
            style={{ textShadow: '0 0 6px var(--primary), 0 1px 2px #000' }}
          >
            −{DAMAGE_PER_ARMOR_POINT} dano
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
