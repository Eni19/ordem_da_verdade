import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clapperboard, X } from "lucide-react";
import { CENAS, cenaNome, type CenaTipo } from "@/utils/cena";
import { ConfirmarEncerrar } from "./scenePanelParts";

// Botão da cena, no quadro da vitalidade: sem cena, "Nova cena"; com cena, o nome dela. Abre por cima
// do quadro, no molde dos menus da ficha, para começar outra ou encerrar a atual. O que cada cena faz
// fica em CharacterSheet (handleNewScene).

export function SceneButton({
  atual,
  onAbrir,
}: {
  atual: CenaTipo | null;
  onAbrir: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      className="h-10 px-3 bg-black text-primary font-bold uppercase text-xs border-2 border-primary hover:bg-primary hover:text-black transition-all flex items-center gap-2"
      title={
        atual
          ? "Começar outra cena ou encerrar esta"
          : "Nova cena: esvazia o ímpeto, perde marcadores, encerra o pavor e os aumentos de atributo, e aplica habilidades de início de cena"
      }
    >
      <Clapperboard size={16} />
      {atual ? (
        <span className="text-left">
          <span className="block font-mono text-[9px] font-normal tracking-[0.16em] leading-none">
            cena
          </span>
          <span className="block mt-0.5 font-display text-lg font-normal leading-none">
            {cenaNome(atual)}
          </span>
        </span>
      ) : (
        "Nova cena"
      )}
    </button>
  );
}

const TILTS = [-2, 1.5, -1.5, 2];

interface ScenePickerProps {
  open: boolean;
  atual: CenaTipo | null;
  onEscolher: (tipo: CenaTipo) => void;
  onEncerrar: () => void;
  onFechar: () => void;
}

export function ScenePicker({
  open,
  atual,
  onEscolher,
  onEncerrar,
  onFechar,
}: ScenePickerProps) {
  const [confirmando, setConfirmando] = useState(false);
  const some = CENAS.find((c) => c.tipo === atual)?.some;
  useEffect(() => {
    if (open) setConfirmando(false);
  }, [open]);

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
          aria-label="Cena"
        >
          {confirmando && some ? (
            <div
              className="flex flex-col items-center gap-2 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <ConfirmarEncerrar
                aviso={some}
                onEncerrar={onEncerrar}
                onContinuar={onFechar}
              />
            </div>
          ) : (
            <>
              <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/60">
                {atual ? "começar outra cena?" : "que cena começa?"}
              </div>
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
                    transition={{
                      delay: 0.05 + i * 0.07,
                      type: "spring",
                      stiffness: 260,
                      damping: 18,
                    }}
                  >
                    <span className="block font-display text-2xl sm:text-3xl uppercase leading-none text-white group-hover:text-(--rel-accent) transition-colors">
                      {c.nome}
                    </span>
                    <span className="block mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-(--rel-accent)">
                      {c.tipo === atual ? "cena atual: recomeçar" : c.legenda}
                    </span>
                  </motion.button>
                ))}
              </div>
              {atual && (
                <div onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => (some ? setConfirmando(true) : onEncerrar())}
                    className="mt-1 px-2 py-1 font-display text-xl sm:text-2xl uppercase leading-none text-(--rel-accent) underline decoration-2 underline-offset-4 hover:text-white transition-colors"
                  >
                    Encerrar a cena
                  </button>
                </div>
              )}
            </>
          )}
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
