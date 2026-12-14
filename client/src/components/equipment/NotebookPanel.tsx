// Caderno do investigador: anotações livres na aba do inventário (antes, os bolsos).
//
// Desempenho: o texto fica num rascunho local enquanto a pessoa digita e só vai para a ficha
// (campo `caderno`) NOTEBOOK_COMMIT_MS depois da última tecla, ao sair da caixa ou ao fechar a
// aba. Assim cada tecla redesenha só o caderno, não a ficha inteira (que é pesada no celular).
// O auto-save da ficha continua como sempre (2 s depois da última mudança da ficha).
// Os limites (NOTEBOOK_MAX caracteres, NOTEBOOK_MAX_LINES linhas) valem aqui e de novo ao carregar a ficha.

import { forwardRef, useEffect, useRef, useState } from 'react';
import { NOTEBOOK_MAX, NOTEBOOK_MAX_LINES, clampNotebook, notebookLines } from '@/utils/notebook';

/** Espera depois da última tecla antes de passar o texto para a ficha. */
export const NOTEBOOK_COMMIT_MS = 400;

interface NotebookPanelProps {
  value: string;
  onChange: (text: string) => void;
}

const NotebookPanel = forwardRef<HTMLTextAreaElement, NotebookPanelProps>(function NotebookPanel({ value, onChange }, ref) {
  const [draft, setDraft] = useState(value);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const flush = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (pending.current !== null) {
      onChangeRef.current(pending.current);
      pending.current = null;
    }
  };

  // ficha trocada ou carregada (outro texto vindo de fora): o rascunho acompanha
  useEffect(() => {
    if (pending.current === null) setDraft(value);
  }, [value]);

  // ao sair da aba (desmontar), nada fica para trás
  useEffect(() => flush, []);

  const write = (text: string) => {
    const next = clampNotebook(text);
    setDraft(next);
    pending.current = next;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, NOTEBOOK_COMMIT_MS);
  };

  const lines = notebookLines(draft);
  // o medidor mostra o que estiver mais perto do fim: caracteres ou linhas
  const used = Math.max(draft.length / NOTEBOOK_MAX, lines / NOTEBOOK_MAX_LINES);
  const saving = pending.current !== null;

  return (
    <div className="eq-notebook mt-4">
      {/* capa: a arte do caderno presa na página, título e quanto da página já foi usada */}
      <header className="eq-notebook-head">
        <img src="/itens/equipamento/caderno-do-investigador.webp" alt="" draggable={false} className="eq-notebook-art" />
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-primary">Anotações</div>
          <div className="font-display text-3xl uppercase leading-[0.9] text-white sm:text-4xl">Caderno do investigador</div>
        </div>
      </header>

      <div className="eq-notebook-page">
        <span className="eq-notebook-margin" aria-hidden />
        <textarea
          ref={ref}
          value={draft}
          maxLength={NOTEBOOK_MAX}
          onChange={(e) => write(e.target.value)}
          onBlur={flush}
          placeholder={'Pistas, nomes, lugares…\no que você não pode esquecer.'}
          spellCheck
          aria-label="Anotações do caderno do investigador"
          className="eq-notebook-text"
        />
      </div>

      <footer className="eq-notebook-foot">
        <span className={saving ? 'text-primary' : 'text-white/35'}>{saving ? 'Escrevendo…' : lines ? 'Anotado' : 'Página em branco'}</span>
        <span className="eq-notebook-meter" aria-hidden>
          <span style={{ width: `${Math.min(100, used * 100)}%` }} data-full={used > 0.95 ? '' : undefined} />
        </span>
        <span className={lines / NOTEBOOK_MAX_LINES > 0.95 ? 'text-primary' : 'text-white/35'} title="Linhas usadas">
          {lines} / {NOTEBOOK_MAX_LINES} linhas
        </span>
        <span className={draft.length / NOTEBOOK_MAX > 0.95 ? 'text-primary' : 'text-white/35'} title="Caracteres usados">
          {draft.length} / {NOTEBOOK_MAX}
        </span>
      </footer>
    </div>
  );
});

export default NotebookPanel;
