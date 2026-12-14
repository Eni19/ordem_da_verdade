import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

// Arte das relações: a imagem de referência do autor (duas mãos em pontilhado, ligadas por um fio
// vermelho), separada em duas máscaras por scripts/relacoes/arte.py. A ficha pinta as mãos de
// branco e o fio na cor do tema (vermelho; roxo no Pavor), então a arte acompanha a ficha.
// "horizontal" é girada para as mãos se encontrarem na horizontal (quadro largo e botão de entrada);
// "diagonal" é a imagem como foi desenhada (quadro alto, no celular).

export type PosicaoArte = 'horizontal' | 'diagonal';

export const ARTE_RELACOES: Record<PosicaoArte, { maos: string; fio: string; proporcao: number }> = {
  horizontal: { maos: '/relacoes/maos-horizontal.webp', fio: '/relacoes/fio-horizontal.webp', proporcao: 1129 / 338 },
  diagonal: { maos: '/relacoes/maos-diagonal.webp', fio: '/relacoes/fio-diagonal.webp', proporcao: 735 / 1036 },
};

export const mascara = (url: string): CSSProperties => ({ WebkitMaskImage: `url(${url})`, maskImage: `url(${url})` });

/** Cada mão é uma metade da arte, que entra do seu lado; o fio de cada metade acende a partir do meio. */
const METADES: Record<PosicaoArte, Array<{ clip: string; de: { x: string; y: string }; fioDe: string }>> = {
  horizontal: [
    { clip: 'inset(0 50% 0 0)', de: { x: '-14%', y: '0%' }, fioDe: 'inset(0% 0% 0% 100%)' },
    { clip: 'inset(0 0 0 50%)', de: { x: '14%', y: '0%' }, fioDe: 'inset(0% 100% 0% 0%)' },
  ],
  diagonal: [
    { clip: 'polygon(0 0, 100% 100%, 0 100%)', de: { x: '-12%', y: '9%' }, fioDe: 'inset(0% 0% 0% 100%)' },
    { clip: 'polygon(0 0, 100% 0, 100% 100%)', de: { x: '12%', y: '-9%' }, fioDe: 'inset(0% 100% 0% 0%)' },
  ],
};

const SUAVE = [0.2, 0.8, 0.2, 1] as const;

/**
 * As mãos chegando uma até a outra e o fio acendendo entre elas. `toque` muda a cada efeito usado:
 * um clarão no ponto onde os dedos quase se tocam e o fio brilha mais por um instante.
 */
export function MaosEFio({ posicao, toque = 0 }: { posicao: PosicaoArte; toque?: number }) {
  const arte = ARTE_RELACOES[posicao];
  return (
    <div className="relative w-full max-h-full" style={{ aspectRatio: arte.proporcao }}>
      {METADES[posicao].map((m, i) => (
        <motion.div
          key={i}
          className="absolute inset-0"
          style={{ clipPath: m.clip }}
          initial={{ x: m.de.x, y: m.de.y, opacity: 0 }}
          animate={{ x: '0%', y: '0%', opacity: 1 }}
          transition={{ duration: 0.8, ease: SUAVE }}
        >
          <div className="rel-arte rel-arte-maos" style={mascara(arte.maos)} />
          <div className={`rel-arte-brilho ${toque ? 'rel-arte-brilho-forte' : ''}`}>
            <motion.div
              className="rel-arte rel-arte-fio"
              style={mascara(arte.fio)}
              initial={{ clipPath: m.fioDe }}
              animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
              transition={{ delay: 0.55, duration: 0.7, ease: SUAVE }}
            />
          </div>
        </motion.div>
      ))}

      {/* clarão entre os dedos a cada efeito usado */}
      <AnimatePresence>
        {toque > 0 && (
          <motion.div
            key={toque}
            className="rel-arte-clarao"
            initial={{ scale: 0.2, opacity: 1 }}
            animate={{ scale: 2.6, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
