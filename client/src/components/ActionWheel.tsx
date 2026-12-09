// Roda de ações: o botão central (+) abre as ações em leque, num arco à
// esquerda do botão; vira × e recolhe ao escolher, clicar fora ou apertar Esc.
// Animações com framer-motion (molas em tempo real, independentes do framerate).
// Visual limpo: botão central branco e ações em vidro fosco.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, type LucideIcon } from 'lucide-react';

export interface WheelAction {
  id: string;
  label: string; // texto principal do círculo ("1d6", "ATR")
  sub?: string; // custo / ganho ("−2", "+1")
  hint: string; // descrição mostrada ao passar o mouse
  icon?: LucideIcon;
  disabled?: boolean;
  /** Devolva 'keep' para manter a roda aberta (ex.: trocar para um submenu). */
  onSelect: () => void | 'keep';
}

interface ActionWheelProps {
  actions: WheelAction[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHint?: (hint: string | null) => void;
  label?: string; // aria-label do botão central
}

const ITEM_SIZE = 42;

// Ângulos em graus (0 = direita, 90 = baixo): de cima (250°) para baixo (110°), passando pela esquerda
const ARC_START = 250;
const ARC_END = 110;

function itemOffset(index: number, count: number) {
  const radius = Math.min(92, 64 + Math.max(0, count - 3) * 7);
  const t = count === 1 ? 0.5 : index / (count - 1);
  const angle = ((ARC_START + (ARC_END - ARC_START) * t) * Math.PI) / 180;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

export default function ActionWheel({ actions, open, onOpenChange, onHint, label = 'Ações' }: ActionWheelProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) setHovered(null);
  }, [open]);

  useEffect(() => {
    onHint?.(hovered ? actions.find((a) => a.id === hovered)?.hint ?? null : null);
  }, [hovered, actions, onHint]);

  return (
    <div className="action-wheel relative w-14 h-14 flex-shrink-0">
      {/* Clicar fora fecha */}
      {open && <div className="fixed inset-0 z-40" onClick={() => onOpenChange(false)} aria-hidden />}

      <AnimatePresence>
        {open &&
          actions.map((action, index) => {
            const { x, y } = itemOffset(index, actions.length);
            const Icon = action.icon;
            const isHovered = hovered === action.id && !action.disabled;
            return (
              <motion.button
                key={action.id}
                type="button"
                disabled={action.disabled}
                initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                animate={{ x, y, scale: 1, opacity: action.disabled ? 0.3 : 1 }}
                exit={{ x: 0, y: 0, scale: 0.2, opacity: 0, transition: { duration: 0.16, delay: (actions.length - 1 - index) * 0.02 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 26, delay: index * 0.035 }}
                onMouseEnter={() => setHovered(action.id)}
                onMouseLeave={() => setHovered((h) => (h === action.id ? null : h))}
                onFocus={() => setHovered(action.id)}
                onBlur={() => setHovered((h) => (h === action.id ? null : h))}
                onClick={() => {
                  if (action.onSelect() !== 'keep') onOpenChange(false);
                }}
                title={action.hint}
                aria-label={action.hint}
                className={`wheel-item absolute z-50 rounded-full flex flex-col items-center justify-center gap-px leading-none disabled:cursor-not-allowed ${
                  isHovered ? 'is-hovered' : ''
                }`}
                style={{
                  width: ITEM_SIZE,
                  height: ITEM_SIZE,
                  left: `calc(50% - ${ITEM_SIZE / 2}px)`,
                  top: `calc(50% - ${ITEM_SIZE / 2}px)`,
                }}
              >
                {Icon && <Icon size={12} strokeWidth={2.5} />}
                <span className="font-semibold text-[10px]">{action.label}</span>
                {action.sub && <span className="text-[8px] opacity-70">{action.sub}</span>}
              </motion.button>
            );
          })}
      </AnimatePresence>

      {/* Botão central: + vira × */}
      <motion.button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={open ? 'Fechar ações' : label}
        aria-expanded={open}
        title={open ? 'Fechar' : label}
        whileTap={{ scale: 0.9 }}
        className={`wheel-trigger absolute inset-1 z-50 rounded-full flex items-center justify-center ${open ? 'is-open' : ''}`}
      >
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }} className="flex">
          <Plus size={20} strokeWidth={2.25} />
        </motion.span>
      </motion.button>
    </div>
  );
}
