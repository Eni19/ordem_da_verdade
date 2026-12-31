// Dado dos poderes: o mesmo dado 3D dos testes, no tamanho da carta. A versão desenhada a tinta
// (DadoEntalhado) fica guardada a pedido do autor: para voltar a ela, troque ESTILO.

import { useCallback, useEffect, useRef, useState } from 'react';
import HoloDie from '@/components/HoloDie';
import DadoEntalhado from '@/components/DadoEntalhado';
import { rollDie } from '@/utils/dice';

const ESTILO = '3d' as '3d' | 'tinta';
const COR = '#ff1744';

export default function DadoCarta({ faces, valor, rolando = false, cor = COR }: { faces: number; valor: number | string; rolando?: boolean; cor?: string }) {
  if (ESTILO === 'tinta') return <DadoEntalhado faces={faces} valor={valor} rolando={rolando} />;
  return (
    <span className="dado-carta">
      <HoloDie sides={faces} label={valor} rolling={rolando} color={cor} opacity={1.5} solido calmo className="absolute inset-0" />
    </span>
  );
}

const DURACAO_MS = 650;
/** Vários dados param um depois do outro, com este intervalo. */
const PASSO_MS = 190;

/**
 * Rola dados pelo relógio: `mostrados` troca de número enquanto rola e `parados` diz quantos já
 * assentaram (na ordem). O resultado é sorteado na hora e entregue a `aoParar` mesmo que a carta
 * saia da tela no meio.
 */
export function useRolagem() {
  const [estado, setEstado] = useState<{ mostrados: number[]; parados: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const ocupado = useRef(false);
  useEffect(() => () => window.clearInterval(timer.current), []);
  const rolar = useCallback((faces: number[], aoParar: (valores: number[]) => void, { duracao = DURACAO_MS, passo = PASSO_MS } = {}) => {
    if (ocupado.current) return;
    ocupado.current = true;
    const valores = faces.map(rollDie);
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduzido) {
      const inicio = performance.now();
      const quadro = () => {
        const parados = Math.max(0, Math.floor((performance.now() - inicio - duracao) / passo) + 1);
        setEstado({ mostrados: valores.map((v, i) => (i < parados ? v : rollDie(faces[i]))), parados });
      };
      quadro();
      timer.current = window.setInterval(quadro, 70);
    }
    window.setTimeout(() => {
      window.clearInterval(timer.current);
      ocupado.current = false;
      setEstado(null);
      navigator.vibrate?.(18);
      aoParar(valores);
    }, reduzido ? 0 : duracao + (faces.length - 1) * passo);
  }, []);
  return { mostrados: estado?.mostrados ?? null, parados: estado?.parados ?? 0, rolar };
}
