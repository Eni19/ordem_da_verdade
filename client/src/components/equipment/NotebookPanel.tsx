// Caderno do investigador: caixa de texto livre na aba do inventário (antes, os bolsos).
// O texto vai para a ficha (campo `caderno`) a cada tecla, como os outros campos; o limite
// (NOTEBOOK_MAX) é aplicado aqui e de novo ao carregar a ficha.

import { forwardRef } from 'react';
import { NOTEBOOK_MAX } from '@/utils/notebook';

interface NotebookPanelProps {
  value: string;
  onChange: (text: string) => void;
}

const NotebookPanel = forwardRef<HTMLTextAreaElement, NotebookPanelProps>(function NotebookPanel({ value, onChange }, ref) {
  const left = NOTEBOOK_MAX - value.length;
  return (
    <div className="mt-4">
      <div className="eq-notebook flex items-stretch gap-3 border border-primary/40 bg-black p-3">
        <img
          src="/itens/equipamento/caderno-do-investigador.webp"
          alt=""
          draggable={false}
          className="hidden w-20 shrink-0 self-start object-contain sm:block"
        />
        <label className="min-w-0 flex-1">
          <span className="mb-1.5 block font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-primary">Anotações</span>
          <textarea
            ref={ref}
            value={value}
            maxLength={NOTEBOOK_MAX}
            onChange={(e) => onChange(e.target.value.slice(0, NOTEBOOK_MAX))}
            placeholder="Pistas, nomes, lugares, o que você não pode esquecer…"
            spellCheck
            className="eq-notebook-text block h-72 w-full resize-y border border-primary/30 bg-transparent px-3 py-2 font-mono text-sm leading-7 text-white placeholder:text-white/25 focus:border-primary focus:outline-none"
          />
        </label>
      </div>
      <p className={`mt-1 text-right font-mono text-[9px] uppercase tracking-[0.15em] ${left < 200 ? 'text-primary' : 'text-white/35'}`}>
        {value.length} / {NOTEBOOK_MAX}
      </p>
    </div>
  );
});

export default NotebookPanel;
