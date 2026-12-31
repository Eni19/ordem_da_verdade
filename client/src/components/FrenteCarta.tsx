import type { ReactNode } from 'react';
import type { SkillCardModel } from '@/utils/skillCards';

/** Frente das cartas de habilidade: a arte é a carta (área de habilidades e escolhas do level up). */
export default function FrenteCarta({
  card,
  arte,
  oculta,
  selo,
  etiqueta,
  acao,
  dormente,
  lenta,
  elemento,
  tinta,
  children,
}: {
  card: SkillCardModel;
  arte: string;
  oculta: boolean;
  /** Troca a linha de custo e nível. */
  selo?: string;
  /** Carta jogável: a situação e os botões tomam o lugar da etiqueta e do custo. */
  etiqueta?: string;
  acao?: ReactNode;
  /** Carta jogável fora de uso: a arte apaga. */
  dormente?: boolean;
  /** A ilustração se move bem devagar (Dilatação temporal). */
  lenta?: boolean;
  /** Cores dos botões e do brilho (poderes.css). */
  elemento?: string;
  /** Efeito desenhado por cima da ilustração, por baixo dos textos (EspiralMorte). */
  tinta?: ReactNode;
  children?: ReactNode;
}) {
  const tamanho = card.name.length > 18 ? 'text-[1.25rem]' : card.name.length > 16 ? 'text-[1.35rem]' : card.name.length > 11 ? 'text-[1.6rem]' : 'text-[1.95rem]';
  return (
    <div
      className="skill-card-face"
      style={acao ? undefined : { backgroundImage: `url(${arte})` }}
      data-acesa={acao && !dormente ? '' : undefined}
      data-elemento={elemento}
      aria-hidden={oculta}
      inert={!!acao && oculta}
    >
      {acao && <div className="carta-arte" style={{ backgroundImage: `url(${arte})` }} data-dormente={dormente || undefined} data-lenta={(lenta && !oculta) || undefined}>{tinta}</div>}
      <div className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-b from-transparent via-[#080409]/75 to-[#080409]" />
      <span
        className="absolute top-2 left-2 w-7 h-7 rounded-full border-2 border-[#e0245e] bg-[#080409] flex items-center justify-center"
        aria-hidden
      >
        <span
          className="w-[18px] h-[18px] rounded-full flex items-center justify-center font-display text-xs text-black leading-none"
          style={{ backgroundColor: card.color }}
        >
          {card.selo ?? (card.core ? '★' : card.profile ? card.profile[0].toUpperCase() : '✦')}
        </span>
      </span>
      {card.number && !acao && (
        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-[5px] bg-[#080409]/75 border border-[#e0245e]/60 font-mono text-[10px] font-bold">
          {card.number}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 px-3 pb-2.5">
        <span
          className="inline-block px-1.5 py-px rounded-[4px] text-[9px] font-mono font-bold uppercase text-black mb-1"
          style={{ backgroundColor: card.color }}
        >
          {etiqueta ?? card.tag}
        </span>
        <h3
          className={`font-display ${tamanho} leading-[0.92] uppercase drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]`}
          title={card.name}
        >
          {card.name}
        </h3>
        {acao ? <div className="mt-1.5">{acao}</div> : (
        <div className="mt-1 flex items-baseline gap-2 font-display text-base leading-none">
          {selo ?? (
            <>
              <span>{card.stats[0].value}</span>
              <span className="text-[#e0245e]">·</span>
              <span>{card.stats[1].value}</span>
            </>
          )}
        </div>
        )}
      </div>
      <div className="skill-card-glare" aria-hidden />
      {children}
    </div>
  );
}
