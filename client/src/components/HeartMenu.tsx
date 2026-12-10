// Menu do coração: abre por cima do tórax quando o jogador toca no coração. Os dados voam para
// fora (na cena 3D) e aparecem, estilizados, as informações do grau e as formas de recuperar
// sanidade. Os efeitos de regra vêm de utils/sanity.ts; aqui é só apresentação.

import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, X } from 'lucide-react';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { LAST_GRADE, SANITY_GRADES, formatDice, gradeInfo, longRest, recoverOne, totalDice, type SanityState } from '@/utils/sanity';

export type RecoverKind = 'um' | 'descanso' | 'investigacao';

interface HeartMenuProps {
  open: boolean;
  sanity: SanityState;
  onClose: () => void;
  onRecover: (kind: RecoverKind) => void;
  onGradeChange: (steps: number) => void; // ajuste à mão (decisão do mestre)
}

const ACCENT = 'var(--insanity)'; // cor tema da insanidade (index.css)

export default function HeartMenu({ open, sanity, onClose, onRecover, onGradeChange }: HeartMenuProps) {
  const grade = gradeInfo(sanity.grade);
  const next = sanity.grade < LAST_GRADE ? gradeInfo(sanity.grade + 1) : null;
  const have = totalDice(sanity.dice);
  const restGain = totalDice(longRest(sanity).dice) - have;
  const canOne = recoverOne(sanity) !== sanity;
  const full = have >= grade.count;

  const options: Array<{
    kind: RecoverKind;
    title: string;
    detail: string;
    disabled: boolean;
    tilt: number;
  }> = [
    {
      kind: 'um',
      title: 'Recuperar 1 dado',
      detail: canOne ? `+1d${grade.die} · efeito externo` : 'reserva cheia',
      disabled: !canOne,
      tilt: -2.5,
    },
    {
      kind: 'descanso',
      title: 'Descanso longo',
      detail: restGain > 0 ? `+${restGain}d${grade.die}` : 'nada a recuperar',
      disabled: restGain <= 0,
      tilt: 1.5,
    },
    {
      kind: 'investigacao',
      title: 'Fim da investigação',
      detail: full ? 'reserva já cheia' : `reserva cheia · ${grade.count}d${grade.die}`,
      disabled: full,
      tilt: -1,
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="heart-menu"
          className="absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-3 select-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          onClick={onClose}
        >
          {/* Grau atual, no alto */}
          <motion.div
            className="text-center"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: -18, opacity: 0, filter: 'blur(6px)' }}
            animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
            transition={{ delay: 0.35, duration: 0.45 }}
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/55">
              grau {sanity.grade + 1} de {SANITY_GRADES.length}
            </div>
            <div className="flex items-center justify-center gap-3 mt-1">
              <button
                type="button"
                onClick={() => onGradeChange(-1)}
                disabled={sanity.grade <= 0}
                className="chest-icon-btn"
                title="Baixar um grau (decisão do mestre: fim de arco ou campanha)"
              >
                <Minus size={12} />
              </button>
              <div
                className="heart-glitch font-display text-2xl sm:text-4xl uppercase leading-none text-white"
                data-text={sanity.ruptured ? 'Ruptura' : grade.name}
              >
                {sanity.ruptured ? 'Ruptura' : grade.name}
              </div>
              <button
                type="button"
                onClick={() => onGradeChange(1)}
                disabled={sanity.grade >= LAST_GRADE}
                className="chest-icon-btn"
                title="Subir um grau à mão"
              >
                <Plus size={12} />
              </button>
            </div>
            <div className="mt-1 flex items-center justify-center gap-2 font-mono text-[10px] text-white/70">
              <span style={{ fontFamily: INSANITY_DIE_FONT, color: ACCENT }} className="text-base leading-none">
                d{grade.die}
              </span>
              <span>
                reserva {have ? formatDice(sanity.dice) : 'vazia'} / {grade.count}d{grade.die}
              </span>
            </div>
            <div className="font-mono text-[9px] text-white/45 mt-0.5">
              {next ? `próximo: ${next.name.toLowerCase()} · ${next.count}d${next.die}` : 'último grau: reserva vazia é ruptura'}
              {sanity.forcedLimitThisScene ? ' · limite já forçado na cena' : ''}
            </div>
          </motion.div>

          {/* Recuperar, embaixo (o coração fica livre no meio) */}
          <div className="flex flex-col items-center gap-0.5 sm:gap-1.5" onClick={(e) => e.stopPropagation()}>
            {options.map((o, i) => (
              <motion.button
                key={o.kind}
                type="button"
                disabled={o.disabled}
                onClick={() => onRecover(o.kind)}
                className="heart-option group relative px-3 py-0.5 text-center disabled:cursor-not-allowed"
                style={{ rotate: `${o.tilt}deg` }}
                initial={{ y: 24, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: o.disabled ? 0.38 : 1, scale: 1 }}
                transition={{
                  delay: 0.45 + i * 0.09,
                  type: 'spring',
                  stiffness: 260,
                  damping: 18,
                }}
              >
                <span className="block font-display text-base sm:text-2xl uppercase leading-none text-white group-enabled:group-hover:text-(--insanity) transition-colors">
                  {o.title}
                </span>
                <span className="block font-mono text-[9px] uppercase tracking-widest" style={{ color: ACCENT }}>
                  {o.detail}
                </span>
              </motion.button>
            ))}
          </div>

          <motion.button
            type="button"
            onClick={onClose}
            className="absolute top-2 right-2 p-1 text-white/70 hover:text-(--insanity)"
            title="Voltar (os dados voltam ao coração)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            <X size={16} />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
