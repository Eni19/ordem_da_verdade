// Peças comuns às cartas de poder jogáveis (CartaSangue).

import DadoCarta from '@/components/DadoCarta';
import type { SkillCardModel } from '@/utils/skillCards';

/** Um dado do teste que está na tela; `alvo` é como o DiceRoller o conhece. */
export type DadoAlvo = 'attribute' | 'training' | number;
export interface TesteNaMesa {
  id: number;
  total: number;
  dados: Array<{ alvo: DadoAlvo; valor: number; faces: number }>;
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
