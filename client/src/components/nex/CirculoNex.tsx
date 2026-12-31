import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { NEX_LIMITE, corDoMarco, daPoder, poderDoMarco, proximoMarco, RECURSOS_POR_MARCO, type NexState } from '@/utils/nex';
import { COR_NEX, CX, CY, FAIXA, LUZ, RAIO_RUNAS, TRECHOS } from './circulo';
import './nex.css';

// O círculo de rituais com o NEX desenhado nele: a cada marco, um trecho das runas do anel acende
// e o olho do centro se abre. A cor do elemento fica só no ponto do marco. Medidas no sistema da arte (1000 × 1034).

const RAIO_TOQUE = 60;

/** Partes do desenho que passam por cima da faixa e não são sigilos: a lua do topo e as pontas do triângulo. */
const ORNAMENTOS = (
  <>
    <circle cx="500" cy="254" r="57" />
    <path d="M 234 676 L 262 622 L 310 676 Z M 766 676 L 738 622 L 690 676 Z" />
  </>
);

/** Número que corre até o valor novo em vez de pular. */
function useContagem(alvo: number): number {
  const [valor, setValor] = useState(alvo);
  const atual = useRef(alvo);
  useEffect(() => {
    const de = atual.current;
    if (de === alvo) return;
    const duracao = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const t = duracao ? Math.min(1, Math.max(0, (agora - inicio) / duracao)) : 1;
      atual.current = Math.round(de + (alvo - de) * (1 - (1 - t) ** 3));
      setValor(atual.current);
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo]);
  return valor;
}

const botao = (rotulo: string, acao: () => void, desligado = false) => ({
  role: 'button',
  'aria-label': rotulo,
  'aria-disabled': desligado,
  tabIndex: desligado ? -1 : 0,
  onClick: desligado ? undefined : acao,
  onKeyDown: (e: KeyboardEvent) => {
    if (desligado || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    acao();
  },
});

interface CirculoNexProps {
  nex: NexState;
  marcoAberto: number | null;
  onSubir: () => void;
  onRecuar: () => void;
  onAbrirMarco: (marco: number) => void;
}

export default function CirculoNex({ nex, marcoAberto, onSubir, onRecuar, onAbrirMarco }: CirculoNexProps) {
  const contagem = useContagem(nex.valor);
  const proximo = proximoMarco(nex.valor);
  /** O NEX acabou de subir: uma onda sai do olho e os ganhos aparecem. */
  const anterior = useRef(nex.valor);
  const [subiu, setSubiu] = useState(0);
  useEffect(() => {
    if (nex.valor > anterior.current && nex.valor === proximoMarco(anterior.current)) setSubiu(nex.valor);
    else setSubiu(0);
    anterior.current = nex.valor;
  }, [nex.valor]);

  const trechos = TRECHOS.map(({ marco, d }) => (
    <path
      key={marco}
      d={d}
      pathLength={1}
      className="nex-trecho"
      data-aceso={marco <= nex.valor}
      fill="none"
      stroke={COR_NEX}
      strokeWidth={LUZ}
    />
  ));

  // três camadas: a arte e a luz têm filtros caros e só são redesenhadas quando elas mesmas mudam
  return (
    <>
    <svg viewBox="0 0 1000 1034" className="nex-camada absolute inset-0 w-full h-full" aria-hidden>
      <defs>
        {/* a própria arte recorta a luz: só os sigilos acendem */}
        <mask id="nex-tinta" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1034">
          <image href="/rituais.png" width="1000" height="1034" />
          <g fill="#000">{ORNAMENTOS}</g>
        </mask>
        {/* as runas ainda apagadas ficam mais fracas que o resto do desenho */}
        <mask id="nex-apagadas" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1034">
          <rect width="1000" height="1034" fill="#fff" />
          <circle cx={CX} cy={CY} r={RAIO_RUNAS} fill="none" stroke="#5a5a5a" strokeWidth={FAIXA} />
          <g fill="#fff">{ORNAMENTOS}</g>
        </mask>
        <filter id="nex-brilho" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse" x="130" y="150" width="740" height="740">
          <feGaussianBlur stdDeviation="2.2" result="halo" />
          {/* miolo quase branco: o traço parece aceso, não só pintado */}
          <feColorMatrix in="SourceGraphic" values="0.6 0 0 0 0.4  0 0.6 0 0 0.4  0 0 0.6 0 0.4  0 0 0 1 0" result="miolo" />
          <feMerge>
            <feMergeNode in="halo" />
            <feMergeNode in="halo" />
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="miolo" />
          </feMerge>
        </filter>
      </defs>

      <image href="/rituais.png" width="1000" height="1034" mask="url(#nex-apagadas)" className="nex-arte" />
    </svg>

    <svg viewBox="0 0 1000 1034" className="nex-camada absolute inset-0 w-full h-full" aria-hidden>
      {/* só a tinta acende, com um brilho curto: o fundo da faixa continua preto */}
      <g filter="url(#nex-brilho)">
        <g mask="url(#nex-tinta)">{trechos}</g>
      </g>
    </svg>

    <svg viewBox="0 0 1000 1034" className="nex-circulo absolute inset-0 w-full h-full">

      {TRECHOS.map(({ marco, no }) => {
        const alcancado = marco <= nex.valor;
        const cor = corDoMarco(nex, marco);
        const vazio = alcancado && daPoder(marco) && !poderDoMarco(nex, marco);
        const rotulo = `NEX ${marco}%${vazio ? ': escolher poder paranormal' : ''}`;
        return (
          <g
            key={marco}
            className="nex-no"
            data-aberto={marcoAberto === marco}
            {...botao(rotulo, () => onAbrirMarco(marco), !alcancado)}
          >
            <title>{marco > NEX_LIMITE ? `NEX ${marco}% (ainda não disponível)` : rotulo}</title>
            <circle cx={no.x} cy={no.y} r={RAIO_TOQUE} fill="transparent" />
            <g transform={`translate(${no.x} ${no.y})`}>
              <circle r="21" fill="#000" />
              {alcancado ? (
                <g className="nex-no-marca">
                  <circle r="15" fill={vazio ? '#000' : cor} stroke={cor} strokeWidth="5" />
                  {!daPoder(marco) && <circle r="7" fill="#000" />}
                </g>
              ) : (
                <circle r={marco > NEX_LIMITE ? 4 : 8} fill="#6b6b6b" />
              )}
            </g>
          </g>
        );
      })}

      {/* o olho se abre com a exposição */}
      <circle className="nex-pupila" cx="500" cy="420" r="26" fill={COR_NEX} style={{ transform: `scale(${nex.valor / 99})` }} />
      {subiu > 0 && (
        <g key={subiu} className="nex-subiu" fill="none" stroke={COR_NEX} aria-hidden>
          <circle cx={CX} cy={420} r="310" strokeWidth="5" />
          <circle cx={CX} cy={420} r="310" strokeWidth="2" />
          <text x="500" y="596" fontSize="36" textAnchor="middle" fill="#fff" stroke="#000" strokeWidth="10" paintOrder="stroke" className="font-display">
            +{RECURSOS_POR_MARCO} PV  +{RECURSOS_POR_MARCO} PD
          </text>
        </g>
      )}
      <g role="status" aria-label={`NEX ${nex.valor}%`} textAnchor="middle" className="font-display" fill="#fff">
        <text x="500" y="510" fontSize="64">{contagem}%</text>
        <text x="500" y="537" fontSize="26" fill={COR_NEX}>NEX</text>
      </g>

      {/* os dois olhos menores do triângulo recuam e avançam */}
      <g className="nex-controle" {...botao('Recuar NEX', onRecuar, !nex.valor)}>
        <circle cx="360" cy="657" r={RAIO_TOQUE} fill="transparent" />
        <circle className="nex-controle-fundo" cx="360" cy="657" r="31" />
        <path d="M 345 657 H 375" />
      </g>
      <g className="nex-controle" {...botao(proximo ? `Subir NEX para ${proximo}%` : 'NEX no limite atual', onSubir, !proximo)}>
        <circle cx="640" cy="657" r={RAIO_TOQUE} fill="transparent" />
        <circle className="nex-controle-fundo" cx="640" cy="657" r="31" />
        <path d="M 625 657 H 655 M 640 642 V 672" />
      </g>
    </svg>
    </>
  );
}
