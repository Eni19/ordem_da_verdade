// Abertura da criação e do level up: o número do nível sai da caixa dele no topo e cresce até o centro
// enquanto a ficha escurece; depois se desfaz e a luz volta só na seção da primeira etapa.
// A troca da tela acontece no escuro.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

export interface Abertura {
  numero: number;
  titulo: string;
}

// tempos em segundos
const ESCURECE = 0.5;
/** Folga depois do escuro total, para a troca nunca aparecer. */
const TROCA = 0.7;
const CLAREIA = 1.25;
const FIM = 1.95;
/** Quanto as peças da primeira etapa esperam, depois de montadas, para entrar com a luz já voltando. */
export const ESPERA_ABERTURA = CLAREIA - TROCA + 0.15;

const SUAVE = [0.65, 0, 0.2, 1] as const;

export default function AberturaNivel({
  abertura,
  onEscuro,
  onFim,
}: {
  abertura: Abertura;
  /** Tudo escuro: hora de trocar a ficha para o modo de level up. */
  onEscuro: () => void;
  onFim: () => void;
}) {
  const acoes = useRef({ onEscuro, onFim });
  acoes.current = { onEscuro, onFim };
  const numeroRef = useRef<HTMLDivElement>(null);
  /** De onde o número sai: a posição e o tamanho dele na caixa do nível. */
  const [origem, setOrigem] = useState<{ x: number; y: number; scale: number } | null>(null);

  useLayoutEffect(() => {
    const caixa = document.querySelector<HTMLElement>('[data-nivel-numero]');
    const grande = numeroRef.current?.getBoundingClientRect();
    if (!caixa || !grande) {
      setOrigem({ x: 0, y: 0, scale: 0.6 });
      return;
    }
    const pequeno = caixa.getBoundingClientRect();
    const tamanho = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
    setOrigem({
      x: pequeno.left + pequeno.width / 2 - (grande.left + grande.width / 2),
      y: pequeno.top + pequeno.height / 2 - (grande.top + grande.height / 2),
      scale: tamanho(caixa) / tamanho(numeroRef.current!),
    });
    // o número da caixa some enquanto ele está "fora"
    caixa.style.opacity = '0';
    return () => {
      caixa.style.opacity = '';
    };
  }, []);

  useEffect(() => {
    const escuro = window.setTimeout(() => acoes.current.onEscuro(), TROCA * 1000);
    const fim = window.setTimeout(() => acoes.current.onFim(), FIM * 1000);
    return () => {
      window.clearTimeout(escuro);
      window.clearTimeout(fim);
    };
  }, []);

  const saida = { delay: CLAREIA, duration: 0.45, ease: 'easeIn' } as const;
  return (
    <div className="lvl-abertura" role="status" aria-label={abertura.titulo}>
      <motion.div
        className="absolute inset-0 bg-black"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: FIM, times: [0, ESCURECE / FIM, CLAREIA / FIM, 1], ease: 'easeInOut' }}
      />
      <motion.div
        className="relative flex flex-col items-center"
        initial={{ opacity: 1, filter: 'blur(0px)' }}
        animate={{ opacity: 0, filter: 'blur(14px)' }}
        transition={saida}
        aria-hidden
      >
        <div ref={numeroRef} className="lvl-abertura-numero">
          {origem && (
            <motion.span
              className="block"
              initial={origem}
              animate={{ x: 0, y: 0, scale: 1 }}
              transition={{ duration: 0.75, ease: SUAVE }}
            >
              {abertura.numero}
            </motion.span>
          )}
          {!origem && <span className="invisible">{abertura.numero}</span>}
        </div>
        <motion.span
          className="font-display text-3xl uppercase leading-none text-white md:text-4xl"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.35, ease: 'easeOut' }}
        >
          {abertura.titulo}
        </motion.span>
      </motion.div>
    </div>
  );
}
