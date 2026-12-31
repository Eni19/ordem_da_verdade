// Visão do oculto: a tela para jogar de olhos fechados. O jogador toca em qualquer lugar para rolar
// Percepção; o resultado fica enorme, porque quem lê os dados é outra pessoa.

import { useEffect, useRef, useState } from 'react';
import DadoCarta from '@/components/DadoCarta';
import { COR_CONHECIMENTO } from '@/components/CartaConhecimento';
import type { TesteNaMesa } from '@/components/PecasPoder';
import './poderes.css';

export default function NoEscuro({ faces, teste, onRolar, onVerFicha, onAbrirOlhos }: {
  /** Atributo, perícia e o dado da visão, antes de rolar. */
  faces: number[];
  teste: TesteNaMesa | null;
  /** Rola Percepção e devolve o id do teste. */
  onRolar: () => number;
  /** Volta para a ficha ainda de olhos fechados (outra pessoa mexe nela). */
  onVerFicha: () => void;
  onAbrirOlhos: () => void;
}) {
  const [rolado, setRolado] = useState<{ id: number; pronto: boolean } | null>(null);
  const deste = rolado && teste?.id === rolado.id ? teste : null;
  const rolando = !!rolado && !rolado.pronto;
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => botao.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!rolando) return;
    // com o resultado na tela, um toque por engano não rola de novo na hora
    const t = window.setTimeout(() => setRolado((r) => r && { ...r, pronto: true }), deste ? 1500 : 15000);
    return () => window.clearTimeout(t);
  }, [rolando, deste]);

  const dados = deste?.dados ?? faces.map((f) => ({ faces: f, valor: '?' as const }));
  return (
    <div className="no-escuro" role="dialog" aria-modal="true" aria-label="De olhos fechados" onKeyDown={(e) => e.key === 'Escape' && onVerFicha()}>
      <div className="no-escuro-olhos" aria-hidden />
      <button
        ref={botao}
        type="button"
        className="no-escuro-toque"
        aria-disabled={rolando}
        onClick={() => !rolando && setRolado({ id: onRolar(), pronto: false })}
      >
        <span className="no-escuro-titulo">Percepção</span>
        <span className="no-escuro-total" aria-live="assertive">{deste ? deste.total : rolando ? '…' : ''}</span>
        {deste?.aviso && <span className="no-escuro-aviso">{deste.aviso}</span>}
        <span className="no-escuro-dados">
          {dados.map((d, i) => (
            <span key={i}><DadoCarta faces={d.faces} valor={d.valor} rolando={rolando && !deste} cor={COR_CONHECIMENTO} /></span>
          ))}
        </span>
        <span className="no-escuro-dica">{rolando && !deste ? 'Escute' : deste ? 'Outra pessoa lê. Toque para rolar de novo' : 'Feche os olhos e toque em qualquer lugar'}</span>
      </button>
      <div className="no-escuro-pe">
        <button type="button" onClick={onVerFicha}>Ver a ficha</button>
        <button type="button" onClick={onAbrirOlhos}>Abrir os olhos</button>
      </div>
      <div className="no-escuro-palpebra" aria-hidden />
      <div className="no-escuro-palpebra is-baixo" aria-hidden />
    </div>
  );
}
