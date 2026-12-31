// Frente das cartas de Sangue: o poder é jogado na própria carta. A ilustração fica apagada enquanto
// o poder dorme e acende quando ele está em uso; os dados da regra ficam pousados sobre ela.
// Regra em utils/sangue; o texto completo continua no verso.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { X } from 'lucide-react';
import BocaSangue, { BOCA_ABRIU_MS, BOCA_MORDEU_MS } from '@/components/BocaSangue';
import { useDepoisDoGolpe } from '@/components/EfeitoDaArte';
import FrenteCarta from '@/components/FrenteCarta';
import DadoCarta, { useRolagem } from '@/components/DadoCarta';
import { Botao, DadosDoTeste, type DadoAlvo, type Frente, type TesteNaMesa } from '@/components/PecasPoder';
import {
  ARMA_DE_SANGUE_DANO, CUSTO_MOLDAR, PISTAS_PRESA, SANGUE_VIVO_FACES, SANGUE_VIVO_MAX,
  alternarPista, custoDaPresa, dadoDaPresa, escolherPresa, esperaFerver, moldar, mudarDerramado, type SangueState,
} from '@/utils/sangue';
import './poderes.css';

export interface SangueNaFicha {
  estado: SangueState;
  fervendo: boolean;
  pv: { current: number; max: number };
  pd: number;
  /** O teste que ainda aceita troca de dado (null = nenhum). */
  teste: TesteNaMesa | null;
  onChange: (update: (s: SangueState) => SangueState) => void;
  onMoldar: (forma: 'arma' | 'ferramenta') => void;
  onAtacar: () => void;
  onCurar: (pv: number) => void;
  /** Paga o uso e troca um dado do teste pelo da presa. */
  onUsarPresa: (alvo: DadoAlvo, valor: number, faces: number) => void;
}

export default function CartaSangue({ poder, sangue, ...frente }: Frente & { poder: string; sangue: SangueNaFicha }) {
  switch (poder) {
    case 'sangue.arma':
      return <Arma {...frente} sangue={sangue} />;
    case 'sangue.vivo':
      return <Vivo {...frente} sangue={sangue} />;
    case 'sangue.presa':
      return <PresaCarta {...frente} sangue={sangue} />;
    default:
      return <Fervente {...frente} sangue={sangue} />;
  }
}

type Props = Frente & { sangue: SangueNaFicha };

// ---------- Arma de sangue ----------

const FORMAS = [
  { id: 'arma', nome: 'Arma' },
  { id: 'ferramenta', nome: 'Ferramenta' },
] as const;

function Arma({ sangue, ...frente }: Props) {
  const { forma, ferramentaPronta, pericia } = sangue.estado;
  const [golpe, setGolpe] = useState(0);
  // cada vez que o sangue é moldado
  const [moldou, setMoldou] = useState(0);
  const moldarEm = (nova: 'arma' | 'ferramenta') => {
    setMoldou((n) => n + 1);
    sangue.onMoldar(nova);
  };
  const semPv = sangue.pv.current < CUSTO_MOLDAR;

  let acao: ReactNode;
  if (forma === 'arma') {
    acao = (
      <>
        <button
          type="button"
          className="carta-atacar"
          onClick={() => {
            setGolpe((n) => n + 1);
            sangue.onAtacar();
          }}
        >
          Atacar <small>RA+{ARMA_DE_SANGUE_DANO}</small>
        </button>
        <div className="flex gap-1" role="radiogroup" aria-label="Perícia do ataque">
          {(['Luta', 'Pontaria'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={pericia === p}
              className="carta-opcao"
              onClick={() => sangue.onChange((s) => ({ ...s, pericia: p }))}
            >
              {p}
            </button>
          ))}
        </div>
      </>
    );
  } else if (forma === 'ferramenta') {
    acao = (
      <Botao
        cheio={ferramentaPronta}
        aria-pressed={ferramentaPronta}
        onClick={() => sangue.onChange((s) => ({ ...s, ferramentaPronta: !s.ferramentaPronta }))}
      >
        {ferramentaPronta ? '+1 passo no próximo teste' : 'Usar no próximo teste'}
      </Botao>
    );
  } else {
    acao = (
      <div className="flex gap-1.5">
        <Botao disabled={semPv} onClick={() => moldarEm('arma')}>Arma</Botao>
        <Botao disabled={semPv} onClick={() => moldarEm('ferramenta')}>Ferramenta</Botao>
      </div>
    );
  }

  return (
    <FrenteCarta
      {...frente}
      dormente={!forma}
      tinta={<BocaSangue arte={frente.arte} tinta={forma ? 0.45 : 0} golpe={moldou} tranco={golpe} centro={[0.5, 0.36]} />}
      etiqueta={forma === 'arma' ? 'Arma moldada' : forma ? 'Ferramenta moldada' : semPv ? `Faltam PV (custa ${CUSTO_MOLDAR})` : `Moldar: ${CUSTO_MOLDAR} PV`}
      acao={acao}
    >
      {forma && (
        <div className="carta-formas" role="group" aria-label="Forma do sangue">
          {FORMAS.map(({ id, nome }) => (
            <button
              key={id}
              type="button"
              aria-pressed={forma === id}
              disabled={forma !== id && semPv}
              onClick={() => forma !== id && moldarEm(id)}
              title={forma === id ? `${nome} em uso` : `Remoldar em ${nome.toLowerCase()}: gasta ${CUSTO_MOLDAR} PV`}
            >
              {nome}
              {forma !== id && <small>{CUSTO_MOLDAR} PV</small>}
            </button>
          ))}
          <button type="button" onClick={() => sangue.onChange((s) => moldar(s, null))} aria-label="Desfazer o que foi moldado" title="Desfazer">
            <X size={14} />
          </button>
        </div>
      )}
      {golpe > 0 && (
        <svg key={golpe} className="carta-golpe" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden>
          <path d="M-6 112 Q46 78 108 14 Q56 92 -6 112 Z" />
        </svg>
      )}
    </FrenteCarta>
  );
}

// ---------- Sangue fervente ----------

/** O coração bate enquanto o sangue ferve. */
const BATIDA_MS = 2600;

function Fervente({ sangue, ...frente }: Props) {
  const { fervendo } = sangue;
  // a boca se abre na hora em que o sangue começa a ferver, não ao abrir a ficha
  const [ferveu, setFerveu] = useState(0);
  const antes = useRef(fervendo);
  useEffect(() => {
    if (fervendo && !antes.current) setFerveu((n) => n + 1);
    antes.current = fervendo;
  }, [fervendo]);
  const [batidas, setBatidas] = useState(0);
  const batendo = fervendo && !frente.oculta;
  useEffect(() => {
    if (!batendo) return;
    const t = window.setInterval(() => setBatidas((n) => n + 1), BATIDA_MS);
    return () => window.clearInterval(t);
  }, [batendo]);
  return (
    <FrenteCarta
      {...frente}
      dormente={!fervendo}
      tinta={<BocaSangue arte={frente.arte} tinta={fervendo ? 0.6 : 0} golpe={ferveu} tranco={batidas} centro={[0.5, 0.42]} />}
      etiqueta={sangue.fervendo ? 'Fervendo' : 'Em repouso'}
      acao={
        <p className="font-mono text-[11px] leading-snug text-white/80">
          {sangue.fervendo ? 'Dado no máximo: role de novo e some.' : `Ferve com menos de ${sangue.pv.max / 2} PV.`}
        </p>
      }
    />
  );
}

// ---------- Sangue vivo ----------

// lugar de cada dado (em % da carta) e o caminho até a boca, no meio da ilustração
const LUGARES = [
  { left: 4, top: 27, rotate: '-13deg' },
  { left: 34, top: 9, rotate: '9deg' },
  { left: 61, top: 30, rotate: '-4deg' },
].map(({ left, top, rotate }) => ({
  left: `${left}%`,
  top: `${top}%`,
  '--giro': rotate,
  '--dx': `${(34 - left) * 0.12}rem`,
  '--dy': `${(24 - top) * 0.17}rem`,
}) as CSSProperties);

/** Os dados caem na boca aberta, um a um, e o último entra antes da mordida. */
const VOO_MS = 420;
const ENTRE_MS = 110;

function Vivo({ sangue, ...frente }: Props) {
  const { derramado } = sangue.estado;
  const { mostrados, parados, rolar } = useRolagem();
  // absorvendo: o que já saiu em cada dado (mais de um número = ferveu) e qual está rolando agora
  const [saiu, setSaiu] = useState<number[][] | null>(null);
  const [ferve, setFerve] = useState(false);
  const [rolando, setRolando] = useState<number | 'todos' | null>(null);
  // quantos dados já entraram no corpo (null = ainda estão na carta)
  const [entraram, setEntraram] = useState<number | null>(null);
  const [mordidas, setMordidas] = useState(0);

  const pendente = (valores: number[]) => ferve && esperaFerver(SANGUE_VIVO_FACES, valores);
  const somas = saiu?.map((v) => v.reduce((a, b) => a + b, 0)) ?? [];
  const faltaFerver = rolando === null && !!saiu?.some(pendente);
  const terminou = rolando === null && !!saiu && !faltaFerver;
  const quantos = saiu?.length ?? 0;

  // a carne se abre, engole os dados um a um, morde, e a carta volta a ficar vazia
  useEffect(() => {
    if (!terminou) return;
    setMordidas((n) => n + 1);
    const timers = [window.setTimeout(() => setEntraram(0), BOCA_ABRIU_MS)];
    for (let i = 1; i <= quantos; i++) {
      timers.push(window.setTimeout(() => setEntraram(i), i === quantos ? BOCA_MORDEU_MS : BOCA_ABRIU_MS + VOO_MS + (i - 1) * ENTRE_MS));
    }
    timers.push(window.setTimeout(() => {
      setSaiu(null);
      setEntraram(null);
    }, BOCA_MORDEU_MS + 2000));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [terminou, quantos]);

  const absorver = () => {
    const faces = Array.from({ length: derramado }, () => SANGUE_VIVO_FACES);
    setFerve(sangue.fervendo);
    setSaiu(faces.map(() => []));
    setRolando('todos');
    sangue.onChange((s) => mudarDerramado(s, 0));
    rolar(faces, (valores) => {
      setSaiu(valores.map((v) => [v]));
      setRolando(null);
      sangue.onCurar(valores.reduce((a, b) => a + b, 0));
    });
  };
  const rolarFervura = (i: number) => {
    setRolando(i);
    rolar([SANGUE_VIVO_FACES], ([valor]) => {
      setSaiu((atual) => atual && atual.map((v, j) => (j === i ? [...v, valor] : v)));
      setRolando(null);
      sangue.onCurar(valor);
    });
  };

  const total = saiu ? saiu.length : derramado;
  const cura = somas.slice(0, entraram ?? 0).reduce((a, b) => a + b, 0);
  return (
    <FrenteCarta
      {...frente}
      dormente={total === 0}
      // as veias avançam a cada dado na carta
      tinta={<BocaSangue arte={frente.arte} tinta={total && entraram === null ? 0.2 + total * 0.13 : 0} golpe={mordidas} centro={[0.5, 0.35]} />}
      etiqueta={
        faltaFerver ? 'Ferveu: toque no dado' : saiu ? (cura ? 'Absorvido' : 'Absorvendo') : derramado ? `${derramado}d${SANGUE_VIVO_FACES} na carta` : 'Feriu? Ponha um d4'
      }
      acao={
        saiu ? (
          <div className="carta-cura" aria-live="polite">
            {cura ? <b key={entraram}>+{cura} PV</b> : <span>{saiu.flat().join(' + ')}</span>}
          </div>
        ) : (
          <div className="flex gap-1.5">
            <Botao disabled={derramado >= SANGUE_VIVO_MAX} onClick={() => sangue.onChange((s) => mudarDerramado(s, s.derramado + 1))} title="Algo feriu você: ponha um d4 na carta">
              + d{SANGUE_VIVO_FACES}
            </Botao>
            <Botao cheio={derramado > 0} disabled={!derramado} onClick={absorver} title="Gasta uma ação: role os dados e cure o total">
              Absorver
            </Botao>
          </div>
        )
      }
    >
      {!!entraram && <span key={entraram} className="carta-pulso" aria-hidden />}
      {Array.from({ length: total }, (_, i) => {
        const valores = saiu?.[i];
        const naRolagem = rolando === 'todos' || rolando === i;
        const girando = naRolagem && !(rolando === 'todos' && i < parados);
        const quente = !!valores?.length && !naRolagem && pendente(valores);
        const numero = naRolagem ? mostrados?.[rolando === 'todos' ? i : 0] ?? '' : valores?.length ? valores[valores.length - 1] : SANGUE_VIVO_FACES;
        const fase = entraram !== null ? 'absorvido' : girando ? 'rolando' : saiu ? 'assentou' : undefined;
        return (
          <button
            key={i}
            type="button"
            className="carta-dado"
            style={{ ...LUGARES[i], '--espera': `${i * (fase === 'absorvido' ? ENTRE_MS : 70)}ms` } as CSSProperties}
            data-fase={fase}
            data-quente={quente || undefined}
            disabled={saiu ? !quente || rolando !== null : false}
            onClick={() => (saiu ? rolarFervura(i) : sangue.onChange((s) => mudarDerramado(s, s.derramado - 1)))}
            aria-label={quente ? `Saiu ${numero} e ferveu: rolar de novo` : saiu ? `Dado: ${numero}` : 'Tirar um d4 da carta'}
            title={quente ? 'Ferveu: role de novo' : saiu ? undefined : 'Tirar da carta'}
          >
            <DadoCarta faces={SANGUE_VIVO_FACES} valor={numero} rolando={girando} />
          </button>
        );
      })}
    </FrenteCarta>
  );
}

// ---------- Espreitar a presa ----------

function PresaCarta({ sangue, ...frente }: Props) {
  const { presa } = sangue.estado;
  const { teste } = sangue;
  const { mostrados, rolar } = useRolagem();
  const [nome, setNome] = useState('');
  const [largando, setLargando] = useState(false);
  // a boca se abre ao escolher a presa e quando o dado dela morde o teste
  const [mordidas, setMordidas] = useState(0);
  const mordeu = useDepoisDoGolpe(mordidas, BOCA_MORDEU_MS + 200);
  const boca = (
    <BocaSangue arte={frente.arte} tinta={presa ? 0.25 + presa.pistas.length * 0.1 : 0} golpe={mordidas} centro={[0.5, 0.3]} />
  );
  // o dado rolado e para qual teste: cada teste aceita uma rolagem só
  const [rolado, setRolado] = useState<{ teste: number; valor: number | null; faces: number; fim: boolean } | null>(null);

  if (!presa) {
    return (
      <FrenteCarta
        {...frente}
        dormente
        tinta={boca}
        etiqueta="Sem presa"
        acao={
          <form
            className="flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!nome.trim()) return;
              sangue.onChange((s) => ({ ...s, presa: escolherPresa(nome) }));
              setMordidas((n) => n + 1);
              setNome('');
              setLargando(false);
              setRolado(null);
            }}
          >
            <input className="carta-campo" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Quem você caça?" aria-label="Nome da presa" maxLength={60} />
            <button type="submit" className="carta-botao !flex-none" disabled={!nome.trim()}>Caçar</button>
          </form>
        }
      />
    );
  }

  const faces = dadoDaPresa(presa);
  const custo = custoDaPresa(presa);
  const deste = teste && rolado?.teste === teste.id ? rolado : null;
  const escolhendo = !!deste && deste.valor !== null && !deste.fim;
  const podeRolar = !!teste && !deste && !mostrados;

  const rolarDado = () => {
    if (!teste) return;
    const id = teste.id;
    setRolado({ teste: id, valor: null, faces, fim: false });
    rolar([faces], ([valor]) => setRolado({ teste: id, valor, faces, fim: false }));
  };

  let etiqueta = custo ? 'Próximo uso: 1 PD' : 'Uso grátis na cena';
  let acao: ReactNode = (
    <div className="grid grid-cols-2 gap-1" role="group" aria-label="O que você já conseguiu">
      {PISTAS_PRESA.map(({ id, nome: pista, texto }) => (
        <button
          key={id}
          type="button"
          role="checkbox"
          aria-checked={presa.pistas.includes(id)}
          className="carta-opcao"
          title={`${pista}: ${texto}`}
          aria-label={`${pista}: ${texto}`}
          onClick={() => sangue.onChange((s) => (s.presa ? { ...s, presa: alternarPista(s.presa, id) } : s))}
        >
          {pista}
        </button>
      ))}
    </div>
  );
  if (largando) {
    etiqueta = 'As pistas se perdem';
    acao = (
      <div className="flex gap-1.5">
        <Botao cheio onClick={() => sangue.onChange((s) => ({ ...s, presa: null }))}>Largar presa</Botao>
        <Botao onClick={() => setLargando(false)}>Manter</Botao>
      </div>
    );
  } else if (escolhendo) {
    const semPd = sangue.pd < custo;
    etiqueta = semPd ? 'Falta 1 PD para trocar' : `Trocar por qual? ${custo ? '1 PD' : 'Grátis'}`;
    acao = (
      <div className="flex flex-wrap gap-1.5">
        <DadosDoTeste
          teste={teste!}
          disabled={semPd}
          rotulo={(d) => `Trocar o ${d.valor} do d${d.faces} pelo ${deste!.valor} da presa`}
          onEscolher={(d) => {
            sangue.onUsarPresa(d.alvo, deste!.valor!, deste!.faces);
            setMordidas((n) => n + 1);
            setRolado({ ...deste!, fim: true });
          }}
        />
        <Botao onClick={() => setRolado({ ...deste!, fim: true })}>Deixar</Botao>
      </div>
    );
  }

  return (
    <FrenteCarta
      {...frente}
      tinta={boca}
      etiqueta={etiqueta}
      acao={
        <>
          <div className="carta-nome" title={presa.nome}>{presa.nome}</div>
          {acao}
        </>
      }
    >
      {mordeu && <button
        type="button"
        className="carta-dado no-alto"
        data-fase={mostrados ? 'rolando' : deste ? 'assentou' : undefined}
        data-quente={podeRolar || undefined}
        disabled={!podeRolar}
        onClick={rolarDado}
        aria-label={podeRolar ? `Rolar o d${faces} da presa neste teste` : `Dado da presa: d${faces}`}
        title={podeRolar ? 'O teste é contra a presa: role o dado dela' : 'Depois de um teste contra a presa, toque para rolar'}
      >
        <DadoCarta faces={deste && !deste.fim ? deste.faces : faces} valor={mostrados?.[0] ?? (escolhendo ? deste!.valor! : faces)} rolando={!!mostrados} />
      </button>}
      {!largando && !escolhendo && (
        <button type="button" className="carta-fechar" onClick={() => setLargando(true)} aria-label="Trocar de presa" title="Trocar de presa">
          <X size={15} />
        </button>
      )}
    </FrenteCarta>
  );
}
