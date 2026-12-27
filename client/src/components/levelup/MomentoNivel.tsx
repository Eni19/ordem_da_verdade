// O instante em que o nível sobe: o número antigo sai, o novo entra, e o patamar novo carimba a tela.

import { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface Momento {
  de: number;
  para: number;
  patamar?: string;
}

export default function MomentoNivel({ momento, onFim }: { momento: Momento; onFim: () => void }) {
  const parado = useReducedMotion();
  const duracao = parado ? 1100 : momento.patamar ? 2600 : 1800;
  useEffect(() => {
    const t = window.setTimeout(onFim, duracao);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      className="lvl-momento"
      onClick={onFim}
      role="status"
      aria-label={`Nível ${momento.para}${momento.patamar ? `, patamar ${momento.patamar}` : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45 } }}
      transition={{ duration: 0.18 }}
    >
      {!parado && (
        <motion.div
          className="lvl-momento-corte"
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: 1, opacity: [1, 1, 0] }}
          transition={{ delay: 0.35, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
      <div className="relative flex flex-col items-center" aria-hidden>
        <div className="lvl-momento-numero">
          {!parado && (
            <motion.span
              className="absolute inset-0 text-white/40"
              initial={{ y: 0 }}
              animate={{ y: '-105%' }}
              transition={{ delay: 0.4, duration: 0.5, ease: [0.7, 0, 0.3, 1] }}
            >
              {momento.de}
            </motion.span>
          )}
          <motion.span
            className="block text-primary"
            initial={parado ? false : { y: '105%' }}
            animate={{ y: 0 }}
            transition={{ delay: 0.4, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            {momento.para}
          </motion.span>
        </div>
        {momento.patamar && (
          <motion.span
            className="lvl-momento-patamar"
            initial={parado ? false : { opacity: 0, scale: 2.4, rotate: -9 }}
            animate={{ opacity: 1, scale: 1, rotate: -4 }}
            transition={{
              delay: 1.05,
              duration: 0.28,
              ease: [0.5, 0, 0.9, 0.6],
            }}
          >
            {momento.patamar}
          </motion.span>
        )}
      </div>
    </motion.div>
  );
}
