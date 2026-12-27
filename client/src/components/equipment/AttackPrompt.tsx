// Teste de ataque: tocar na arma de uma das mãos traz o recorte para o centro do quadro com um
// risco vermelho, e um carimbo "Atacar" grande. Atacar dá um golpe rápido com a arma e rola o
// teste (o mesmo de antes: onAttack). Tocar fora ou no ✕ fecha.
import { useRef } from 'react';
import { motion, useAnimate } from 'framer-motion';
import { getDamageBonus, type Weapon } from '@/utils/weapons';

interface Props {
  weapon: Weapon;
  art?: string;
  /** Centro do recorte no slot, relativo ao quadro (de onde a arma sai). */
  origin: { x: number; y: number } | null;
  /** Lado do slot: a arma entra inclinada para esse lado. */
  side: 'left' | 'right';
  handLabel: string;
  /** Arma que usa munição, sem munição na mochila: não atira. */
  noAmmo?: boolean;
  onAttack: (w: Weapon) => void;
  onClose: () => void;
}

export default function AttackPrompt({ weapon, art, origin, side, handLabel, noAmmo = false, onAttack, onClose }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scope, animate] = useAnimate();
  const busy = useRef(false);
  const dmg = getDamageBonus(weapon);
  const tilt = side === 'left' ? -10 : 10;

  // deslocamento do centro do quadro até o slot (para a arma sair de lá)
  const box = boxRef.current?.getBoundingClientRect();
  const from = origin && box ? { x: origin.x - box.width / 2, y: origin.y - box.height / 2 } : { x: side === 'left' ? -120 : 120, y: 0 };

  const attack = async () => {
    if (busy.current || noAmmo) return;
    busy.current = true;
    // golpe: recua, avança girando e volta
    await animate(
      '[data-attack-weapon]',
      { rotate: [tilt, tilt - 18 * Math.sign(tilt || 1), tilt + 28 * Math.sign(tilt || 1), tilt], x: [0, -14, 26, 0], scale: [1, 0.96, 1.12, 1] },
      { duration: 0.34, ease: 'easeOut' },
    );
    onAttack(weapon);
    onClose();
  };

  return (
    <motion.div
      ref={(el) => {
        boxRef.current = el;
        (scope as { current: HTMLDivElement | null }).current = el;
      }}
      className="eq-attack absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      onClick={onClose}
    >
      {/* risco vermelho atravessando o quadro */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <motion.path
          d={side === 'left' ? 'M -5 78 L 105 22' : 'M 105 78 L -5 22'}
          stroke="var(--primary)"
          strokeWidth="0.9"
          fill="none"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: [1, 1, 0.25] }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          style={{ strokeWidth: 3 }}
        />
      </svg>

      <button
        type="button"
        className="absolute right-2 top-2 z-10 px-2 font-mono text-sm font-bold text-white/60 hover:text-primary"
        aria-label="Fechar"
        onClick={onClose}
      >
        ✕
      </button>

      <motion.div
        className="font-mono text-[9px] font-bold uppercase tracking-[0.35em] text-primary"
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15 }}
      >
        {handLabel}
      </motion.div>

      {art ? (
        <motion.img
          data-attack-weapon=""
          src={art}
          alt={weapon.name}
          draggable={false}
          className="eq-attack-weapon pointer-events-none my-2 max-h-[42%] max-w-[78%] object-contain"
          initial={{ x: from.x, y: from.y, scale: 0.4, rotate: tilt * 2 }}
          animate={{ x: 0, y: 0, scale: 1, rotate: tilt }}
          transition={{ type: 'spring', stiffness: 170, damping: 15 }}
        />
      ) : (
        <motion.div data-attack-weapon="" className="eq-forge-blank my-2 flex items-center justify-center px-6 font-display text-3xl uppercase text-black" initial={{ scale: 0.4 }} animate={{ scale: 1, rotate: tilt }}>
          {weapon.name}
        </motion.div>
      )}

      <motion.div
        className="eq-forge-glitch font-display text-4xl uppercase leading-none text-white"
        data-text={weapon.name}
        style={{ rotate: '-2deg' }}
        initial={{ y: 14, opacity: 0, filter: 'blur(6px)' }}
        animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
        transition={{ delay: 0.2, duration: 0.35 }}
      >
        {weapon.name || 'Arma'}
      </motion.div>
      <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/60">
        {weapon.skill} + {weapon.attribute} · dano RA {dmg >= 0 ? '+' : ''}
        {dmg}
      </div>

      <motion.button
        type="button"
        disabled={noAmmo}
        className="eq-attack-btn mt-4 font-display uppercase"
        initial={{ scale: 2.2, opacity: 0, rotate: -14 }}
        animate={{ scale: 1, opacity: 1, rotate: -3 }}
        transition={{ delay: 0.3, type: 'spring', stiffness: 380, damping: 14 }}
        whileHover={noAmmo ? undefined : { scale: 1.06 }}
        whileTap={noAmmo ? undefined : { scale: 0.94 }}
        onClick={(e) => {
          e.stopPropagation();
          void attack();
        }}
      >
        {noAmmo ? 'Sem munição' : 'Atacar'}
      </motion.button>
      {noAmmo && <p className="mt-2 font-mono text-[10px] text-white/60">Guarde munição na mochila para atirar.</p>}
    </motion.div>
  );
}
