import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import type { DadoRolado } from '@/utils/cena';

// Peças comuns dos painéis de cena (StealthPanel e ChasePanel): dados, folhas por cima da imagem,
// menu de ações, carimbo e a confirmação para encerrar.

const CARIMBO_MS = 2400;
export const SUAVE = [0.2, 0.8, 0.2, 1] as const;
export const TILTS = [-2, 1.5, -1, 2, -1.5];
export const dieFont = { fontFamily: INSANITY_DIE_FONT };
export const micro = 'font-mono text-[9px] uppercase tracking-[0.16em] leading-snug';

/** Silhueta de cada tipo de dado, para reconhecer sem ler. */
export const FORMAS: Record<number, string> = {
  4: '50,8 94,88 6,88',
  6: '12,12 88,12 88,88 12,88',
  8: '50,3 95,50 50,97 5,50',
  10: '50,3 96,40 80,86 50,97 20,86 4,40',
  12: '50,3 95,36 78,92 22,92 5,36',
  20: '50,3 93,27 93,73 50,97 7,73 7,27',
};

export function Dado({ dado, className = '' }: { dado: DadoRolado; className?: string }) {
  return (
    <span className={`fur-dado ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <polygon points={FORMAS[dado.faces] ?? FORMAS[6]} />
      </svg>
      <span className={`fur-dado-valor ${dado.faces === 4 ? 'pt-2' : ''}`} style={dieFont}>
        {dado.valor}
      </span>
      <span className="fur-dado-tipo">d{dado.faces}</span>
    </span>
  );
}

export const ESCOLHA = 'heart-option font-display text-2xl uppercase leading-none text-white hover:text-(--rel-accent)';

export function Grande({ texto }: { texto: string }) {
  return (
    <div className="heart-glitch heart-option font-display text-4xl uppercase leading-none text-white" data-text={texto}>
      {texto}
    </div>
  );
}

/** Resposta de "e aí, deu certo?": a legenda diz o que acontece, e o não fica mais apagado. */
export function Resposta({ passou, legenda, onClick }: { passou: boolean; legenda: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group px-2">
      <span
        className={`heart-option block font-display text-2xl uppercase leading-none group-hover:text-(--rel-accent) ${
          passou ? 'text-white' : 'text-white/50'
        }`}
      >
        {passou ? 'Deu certo' : 'Não deu'}
      </span>
      <span
        className={`font-mono text-[10px] uppercase tracking-[0.06em] leading-snug ${
          passou ? 'text-(--rel-accent)' : 'text-white/50'
        }`}
      >
        {legenda}
      </span>
    </button>
  );
}

/** Camada por cima da imagem; dentro de um AnimatePresence, com key. */
export function Folha({ children, onFundo }: { children: ReactNode; onFundo?: () => void }) {
  return (
    <motion.div
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 px-1 pt-6 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      onClick={onFundo}
    >
      {children}
    </motion.div>
  );
}

export function BotaoFechar({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pointer-events-auto -mt-2 -mr-1 max-md:mr-4 p-2 text-white/70 hover:text-(--rel-accent)"
      title="Fechar"
      aria-label="Fechar"
    >
      <X size={18} />
    </button>
  );
}

export interface OpcaoDeCena {
  id: string;
  titulo: string;
  legenda: string;
  fora?: boolean;
  usar: () => void;
}

export function MenuDeAcoes({ opcoes, onEncerrar }: { opcoes: OpcaoDeCena[]; onEncerrar: () => void }) {
  return (
    <>
      {opcoes.map((o, i) => (
        <motion.div
          key={o.id}
          className="max-w-full"
          style={{ rotate: `${TILTS[i % TILTS.length]}deg` }}
          initial={{ y: 24, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: o.fora ? 0.38 : 1, scale: 1 }}
          transition={{ delay: 0.05 + i * 0.07, type: 'spring', stiffness: 260, damping: 18 }}
          onClick={(e) => e.stopPropagation()}
        >
          <button type="button" disabled={o.fora} onClick={o.usar} className="heart-option group px-1 disabled:cursor-not-allowed">
            <span className="font-display text-2xl uppercase leading-none text-white group-enabled:group-hover:text-(--rel-accent) transition-colors">
              {o.titulo}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] leading-snug block text-(--rel-accent)">{o.legenda}</span>
          </button>
        </motion.div>
      ))}
      <div className="mt-2" onClick={(e) => e.stopPropagation()}>
        <LinkEncerrar onClick={onEncerrar} />
      </div>
    </>
  );
}

export function LinkEncerrar({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${micro} p-1 text-white/60 hover:text-white underline underline-offset-2`}>
      encerrar a cena
    </button>
  );
}

export function ConfirmarEncerrar({ aviso, onEncerrar, onContinuar }: { aviso: string; onEncerrar: () => void; onContinuar: () => void }) {
  return (
    <>
      <Grande texto="Encerrar?" />
      <span className={`${micro} text-(--rel-accent)`}>{aviso}</span>
      <button type="button" onClick={onEncerrar} className={`${ESCOLHA} mt-2`}>
        Encerrar a cena
      </button>
      <button type="button" onClick={onContinuar} className={ESCOLHA}>
        Continuar
      </button>
    </>
  );
}

export interface CarimboInfo {
  key: number;
  titulo: string;
  sub: string;
}

/** Aviso grande que some sozinho. */
export function useCarimbo() {
  const [carimbo, setCarimbo] = useState<CarimboInfo | null>(null);
  useEffect(() => {
    if (!carimbo) return;
    const t = window.setTimeout(() => setCarimbo(null), CARIMBO_MS);
    return () => window.clearTimeout(t);
  }, [carimbo]);
  return {
    carimbo,
    mostrar: (titulo: string, sub: string) => setCarimbo({ key: Date.now(), titulo, sub }),
    fechar: () => setCarimbo(null),
  };
}

export function Carimbo({ carimbo, onFechar }: { carimbo: CarimboInfo; onFechar: () => void }) {
  return (
    <button type="button" onClick={onFechar} aria-label="Fechar">
      <motion.div
        initial={{ scale: 1.35, filter: 'blur(10px)' }}
        animate={{ scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.5, ease: SUAVE }}
      >
        <Grande texto={carimbo.titulo} />
      </motion.div>
      <span className={`${micro} inline-block mt-2 px-2 py-0.5 bg-(--rel-accent) text-black font-bold`}>{carimbo.sub}</span>
    </button>
  );
}
