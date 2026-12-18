import { AnimatePresence, motion } from 'framer-motion';
import { Clapperboard, X } from 'lucide-react';
import { CENAS, cenaNome, type CenaTipo } from '@/utils/cena';

// "Nova cena", no quadro da vitalidade: o botão e a escolha do tipo, que abre por cima do quadro
// no molde dos menus da ficha. O que cada cena faz fica em CharacterSheet (handleNewScene).

export function SceneButton({ atual, onAbrir }: { atual: CenaTipo | null; onAbrir: () => void }) {
  return (
    <div className="flex items-center gap-3">
      {atual && (
        <div className="text-right leading-tight">
          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/55">cena</div>
          <div className="font-display text-base uppercase leading-none text-primary">{cenaNome(atual)}</div>
        </div>
      )}
      <button
        type="button"
        onClick={onAbrir}
        className="h-10 px-3 bg-black text-primary font-bold uppercase text-xs border-2 border-primary hover:bg-primary hover:text-black transition-all flex items-center gap-2"
        title="Nova cena: esvazia o ímpeto, perde marcadores, encerra o pavor e os aumentos de atributo, e aplica habilidades de início de cena"
      >
        <Clapperboard size={16} />
        Nova cena
      </button>
    </div>
  );
}

const TILTS = [-2, 1.5, -1.5, 2];

interface ScenePickerProps {
  open: boolean;
  onEscolher: (tipo: CenaTipo) => void;
  onFechar: () => void;
}

export function ScenePicker({ open, onEscolher, onFechar }: ScenePickerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="rel-scope scene-picker absolute inset-0 z-30 bg-black/95 flex flex-col items-center justify-center gap-3 p-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          onClick={onFechar}
          role="dialog"
          aria-label="Escolher o tipo de cena"
        >
          <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/60">que cena começa?</div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 justify-items-center">
            {CENAS.map((c, i) => (
              <motion.button
                key={c.tipo}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEscolher(c.tipo);
                }}
                className="heart-option group px-1 py-1 text-center"
                style={{ rotate: `${TILTS[i]}deg` }}
                initial={{ y: 20, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ delay: 0.05 + i * 0.07, type: 'spring', stiffness: 260, damping: 18 }}
              >
                <span className="block font-display text-2xl sm:text-3xl uppercase leading-none text-white group-hover:text-(--rel-accent) transition-colors">
                  {c.nome}
                </span>
                <span className="block mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-(--rel-accent)">{c.legenda}</span>
              </motion.button>
            ))}
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="absolute top-2 right-2 p-1 text-white/70 hover:text-(--rel-accent)"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
