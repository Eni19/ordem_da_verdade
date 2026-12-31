// Peças comuns às cartas de poder jogáveis (CartaSangue, CartaMorte, CartaConhecimento, CartaEnergia).

import { useEffect, useRef, useState } from 'react';
import DadoCarta from '@/components/DadoCarta';
import type { SkillCardModel } from '@/utils/skillCards';

/** Um dado do teste que está na tela; `alvo` é como o DiceRoller o conhece. */
export type DadoAlvo = 'attribute' | 'training' | number;
export interface TesteNaMesa {
  id: number;
  total: number;
  /** "Crítico!" ou "Desastre!". */
  aviso?: string;
  dados: Array<{ alvo: DadoAlvo; valor: number; faces: number }>;
  /** Os dados no valor máximo que contam para o Golpe de sorte. */
  noMaximo: DadoAlvo[];
}

/** O que toda carta de poder recebe para desenhar a própria frente. */
export interface Frente {
  card: SkillCardModel;
  arte: string;
  oculta: boolean;
}

export function Botao({ cheio, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { cheio?: boolean }) {
  return (
    <button type="button" className="carta-botao" data-cheio={cheio || undefined} {...props}>
      {children}
    </button>
  );
}

/** Os dados do teste na tela, para tocar em um. */
export function DadosDoTeste({ teste, cor, disabled, rotulo, onEscolher }: {
  teste: TesteNaMesa;
  cor?: string;
  disabled?: boolean;
  rotulo: (dado: TesteNaMesa['dados'][number]) => string;
  onEscolher: (dado: TesteNaMesa['dados'][number]) => void;
}) {
  return (
    <>
      {teste.dados.map((d) => (
        <button key={d.alvo} type="button" className="carta-troca" disabled={disabled} aria-label={rotulo(d)} title={rotulo(d)} onClick={() => onEscolher(d)}>
          <DadoCarta faces={d.faces} valor={d.valor} cor={cor} />
        </button>
      ))}
    </>
  );
}

/** Quanto o dado fica armado antes de bater no número novo. */
const TIQUE_MS = 240;

/**
 * Muda de número como um ponteiro emperrado: o dado recua, segura o número antigo e bate no novo.
 * Devolve o número à vista e a fase da animação.
 */
export function useTique(valor: number | undefined): { mostrado: number | undefined; fase?: 'armado' | 'bateu' } {
  const [mostrado, setMostrado] = useState(valor);
  const [fase, setFase] = useState<'armado' | 'bateu' | undefined>();
  const atual = useRef(valor);
  useEffect(() => {
    if (atual.current === valor) return;
    if (atual.current === undefined || valor === undefined) {
      atual.current = valor;
      setMostrado(valor);
      setFase(undefined);
      return;
    }
    setFase('armado');
    const t = window.setTimeout(() => {
      atual.current = valor;
      setMostrado(valor);
      setFase('bateu');
    }, TIQUE_MS);
    return () => window.clearTimeout(t);
  }, [valor]);
  return { mostrado: mostrado ?? valor, fase };
}
