import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import TextoPoder from '@/components/TextoPoder';
import { GRUPOS_PODER, PODERES, type GrupoPoder } from '@/data/elementos';
import { bloqueioPoder, poderDoMarco, type FichaNex } from '@/utils/nex';
import { cardFromPoder } from '@/utils/skillCards';
import { criarRitualCena, facesDasCartas, medidasDoRitual, type CartaDaCena, type RitualCena } from './ritualCena';
import './nex.css';

// Escolha do poder de um marco: a cena 3D (ritualCena) e, por cima, os elementos, o texto da carta em
// foco e os botões. Cada elemento é uma mão de cartas, com começo e fim.

const GRUPOS = Object.keys(GRUPOS_PODER) as GrupoPoder[];

export const cartasDoRitual = (ficha: Pick<FichaNex, 'nex' | 'attributes'>, marco: number): CartaDaCena[] => {
  const atual = poderDoMarco(ficha.nex, marco)?.id;
  return PODERES.map((p) => ({
    card: cardFromPoder(p),
    grupo: p.grupo,
    tomada: p.id !== atual && !!bloqueioPoder(ficha, p, marco),
  }));
};

interface RitualPoderesProps {
  ficha: Pick<FichaNex, 'nex' | 'attributes'>;
  marco: number;
  /** O círculo do painel, de onde a cena sai. */
  base: HTMLElement;
  /** Esconde ou devolve o círculo do painel. */
  onCirculo: (visivel: boolean) => void;
  onAprender: (id: string) => void;
  onFim: () => void;
}

export default function RitualPoderes({ ficha, marco, base, onCirculo, onAprender, onFim }: RitualPoderesProps) {
  const palco = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const faiscas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<RitualCena | null>(null);

  // a ficha como estava ao abrir: aprender não muda as cartas no meio da animação
  const [inicial] = useState(ficha);
  const cartas = useMemo(() => cartasDoRitual(inicial, marco), [inicial, marco]);
  const atual = poderDoMarco(inicial.nex, marco)?.id;
  const [foco, setFoco] = useState(() =>
    Math.max(0, atual ? PODERES.findIndex((p) => p.id === atual) : cartas.findIndex((c) => c.grupo !== 'geral' && !c.tomada)),
  );
  const [fase, setFase] = useState<'abrindo' | 'aberta' | 'premio' | 'estouro' | 'saindo'>('abrindo');
  const [altura, setAltura] = useState({ w: 0, h: 0 });
  /** Sem WebGL: as cartas como imagem, sem a cena. */
  const [imagens, setImagens] = useState<string[] | null>(null);

  const acoes = useRef({ onCirculo, onFim });
  acoes.current = { onCirculo, onFim };

  useLayoutEffect(() => {
    const el = palco.current!;
    const medir = () => setAltura({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    let vivo = true;
    try {
      cena.current = criarRitualCena({
        palco: palco.current!,
        tela: tela.current!,
        faiscas: faiscas.current!,
        base,
        cartas,
        foco,
        marco,
        valor: inicial.nex.valor,
        parado: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onCirculo: (v) => acoes.current.onCirculo(v),
        onAberta: () => setFase((f) => (f === 'abrindo' ? 'aberta' : f)),
        onEstouro: () => setFase('estouro'),
        onVoltar: () => setFase('saindo'),
        onFim: () => acoes.current.onFim(),
        onEscolherCarta: setFoco,
      });
    } catch {
      facesDasCartas(cartas).then((lista) => {
        if (!vivo) return;
        setImagens(lista.map((c) => c.toDataURL('image/png')));
        acoes.current.onCirculo(false);
        setFase('aberta');
      });
    }
    return () => {
      vivo = false;
      cena.current?.dispose();
      cena.current = null;
    };
    // a cena vive enquanto o ritual está aberto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => cena.current?.focar(foco), [foco]);

  const aberta = fase === 'aberta';
  const ir = (delta: number) => setFoco((f) => Math.max(0, Math.min(PODERES.length - 1, f + delta)));
  const fechar = () => {
    if (fase !== 'abrindo' && fase !== 'aberta') return;
    if (cena.current) cena.current.fechar();
    else sairSemCena();
  };
  const sairSemCena = () => {
    onCirculo(true);
    onFim();
  };

  const teclas = useRef({ ir, fechar, aberta });
  teclas.current = { ir, fechar, aberta };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const { ir, fechar, aberta } = teclas.current;
      if (e.key === 'Escape') fechar();
      else if (aberta && e.key === 'ArrowRight') ir(1);
      else if (aberta && e.key === 'ArrowLeft') ir(-1);
      else return;
      e.preventDefault();
    };
    // roda do mouse: um passo por gesto, menos em cima do texto, que rola
    const el = palco.current!;
    let livreEm = 0;
    const rolagem = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('[data-rola]')) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const agora = performance.now();
      const pode = agora > livreEm;
      livreEm = agora + 220;
      if (pode && teclas.current.aberta && Math.abs(delta) > 4) teclas.current.ir(Math.sign(delta));
    };
    window.addEventListener('keydown', tecla);
    el.addEventListener('wheel', rolagem, { passive: false });
    return () => {
      window.removeEventListener('keydown', tecla);
      el.removeEventListener('wheel', rolagem);
    };
  }, []);

  const poder = PODERES[foco];
  const { cor } = GRUPOS_PODER[poder.grupo];
  const mao = PODERES.filter((p) => p.grupo === poder.grupo);
  const daqui = poder.id === atual;
  const bloqueio = bloqueioPoder(inicial, poder, marco);
  const medidas = medidasDoRitual(altura.w, altura.h);

  const aprender = () => {
    onAprender(poder.id);
    if (!cena.current) return sairSemCena();
    cena.current.aprender(foco);
    setFase('premio');
  };

  return (
    <div
      ref={palco}
      className="ritual"
      data-fase={fase}
      role="dialog"
      aria-label={`Poder paranormal do NEX ${marco}%`}
      style={{ '--cor': cor } as React.CSSProperties}
    >
      <div className="ritual-escuro" />
      <canvas ref={tela} className="ritual-tela" />
      {imagens && <img src={imagens[foco]} alt="" className="ritual-imagem" style={{ top: 114, height: medidas.altura }} />}

      <div className="ritual-ui ritual-topo" inert={!aberta}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl leading-none text-white">NEX {marco}%</h3>
          <button type="button" onClick={fechar} className="p-2.5 -m-2.5 text-white/70 hover:text-white" aria-label="Voltar ao círculo">
            <X size={20} />
          </button>
        </div>
        <div className="ritual-grupos" role="tablist" aria-label="Elemento">
          {GRUPOS.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={poder.grupo === g}
              onClick={() => poder.grupo !== g && setFoco(PODERES.findIndex((p) => p.grupo === g))}
              style={{ '--cor': GRUPOS_PODER[g].cor } as React.CSSProperties}
            >
              {GRUPOS_PODER[g].nome}
            </button>
          ))}
        </div>
      </div>

      <div className="ritual-ui ritual-texto" style={{ top: medidas.texto }} inert={!aberta}>
        <div className="ritual-mao" aria-hidden>
          {mao.map((p) => (
            <span key={p.id} data-foco={p === poder} />
          ))}
        </div>
        <div key={poder.id} data-rola className="ritual-regra" tabIndex={0} role="region" aria-label={`Regra de ${poder.nome}`}>
          <TextoPoder poder={poder} cor={cor} />
        </div>
        <div className="ritual-acoes">
          <button type="button" className="ritual-seta" onClick={() => ir(-1)} disabled={foco === 0} aria-label="Poder anterior">
            <ChevronLeft size={20} />
          </button>
          <button type="button" className="ritual-aprender" disabled={daqui || !!bloqueio} onClick={aprender}>
            {daqui ? `Seu poder de ${marco}%` : (bloqueio ?? (atual ? 'Trocar por este' : 'Aprender'))}
          </button>
          <button type="button" className="ritual-seta" onClick={() => ir(1)} disabled={foco === PODERES.length - 1} aria-label="Próximo poder">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <canvas ref={faiscas} className="ritual-faiscas" aria-hidden />
      {(fase === 'premio' || fase === 'estouro') && (
        <button type="button" className="ritual-pular" onClick={() => cena.current?.pular()} aria-label="Pular animação" />
      )}
      {fase === 'estouro' && (
        <div className="ritual-frase" role="status">
          <strong>Poder desperto</strong>
          <span>NEX {marco}%</span>
        </div>
      )}
    </div>
  );
}
