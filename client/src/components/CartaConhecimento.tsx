// Frente das cartas de Conhecimento: o poder é jogado na própria carta, como nas de Sangue e Morte.
// Regra em utils/conhecimento; o texto completo continua no verso.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import FrenteCarta from '@/components/FrenteCarta';
import DadoCarta, { useRolagem } from '@/components/DadoCarta';
import { useDepoisDoGolpe } from '@/components/EfeitoDaArte';
import EscritaConhecimento, { OLHO_FECHOU_MS } from '@/components/EscritaConhecimento';
import OlhoResponde, { OLHO_SE_FECHA_MS, RespostaNaPupila } from '@/components/OlhoResponde';
import { Botao, type Frente, type TesteNaMesa } from '@/components/PecasPoder';
import {
  CUSTO_PREVER, CUSTO_SENSITIVO, DADO_DA_VISAO, DADOS_DA_PERGUNTA, outroLadoPergunta, prever, respostas,
  type ConhecimentoState, type Visto,
} from '@/utils/conhecimento';
import './poderes.css';

/** Ouro: a cor dos dados de Conhecimento. */
export const COR_CONHECIMENTO = '#f5c542';

export interface ConhecimentoNaFicha {
  estado: ConhecimentoState;
  pd: number;
  /** Os dados de atributo como vão rolar agora. */
  atributos: Record<Visto['atributo'], number>;
  /** O teste parado na tela (null = nenhum). */
  teste: TesteNaMesa | null;
  onChange: (update: (c: ConhecimentoState) => ConhecimentoState) => void;
  onPassarRodada: () => void;
  /** Gasta PD; false se não houver o bastante. */
  onGastar: (pd: number) => boolean;
  /** Rola Emoção com o dado de Emoção da pessoa e devolve o id do teste (null = faltou PD). */
  onSensitivo: (facesDaPessoa: number) => number | null;
  /** Escurece a tela inteira para jogar de olhos fechados. */
  onNoEscuro: () => void;
}

type Props = Frente & { conhecimento: ConhecimentoNaFicha };

export default function CartaConhecimento({ poder, ...props }: Props & { poder: string }) {
  switch (poder) {
    case 'conhecimento.precognicao':
      return <Precognicao {...props} />;
    case 'conhecimento.visao':
      return <Visao {...props} />;
    case 'conhecimento.sensitivo':
      return <Sensitivo {...props} />;
    default:
      return <Expansao {...props} />;
  }
}

/**
 * O golpe da carta: o olho se abre, encara e se fecha, e só então `aoFechar` acontece (rolar os dados).
 * `aberto` vale do toque até o olho fechar.
 */
function useOlho() {
  const [vez, setVez] = useState(0);
  const fechou = useDepoisDoGolpe(vez, OLHO_FECHOU_MS);
  const depois = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!vez || !fechou) return;
    depois.current?.();
    depois.current = null;
  }, [vez, fechou]);
  const abrir = (aoFechar: () => void) => {
    depois.current = aoFechar;
    setVez((n) => n + 1);
  };
  return { vez, aberto: !fechou, abrir };
}

// ---------- Precognição ----------

const ATRIBUTOS: Array<{ id: Visto['atributo']; nome: string }> = [
  { id: 'físico', nome: 'Físico' },
  { id: 'mental', nome: 'Mental' },
  { id: 'emoção', nome: 'Emoção' },
];

function Precognicao({ conhecimento, ...frente }: Props) {
  const { estado, pd, atributos } = conhecimento;
  const { visto, previu } = estado;
  const { mostrados, rolar } = useRolagem();
  // o dado só rola quando o olho se fecha
  const { vez, aberto, abrir } = useOlho();
  // o atributo que está sendo previsto agora
  const [vendo, setVendo] = useState<Visto['atributo'] | null>(null);
  const ocupado = aberto || !!mostrados;
  const semPd = pd < CUSTO_PREVER;
  const nome = ATRIBUTOS.find((a) => a.id === (visto?.atributo ?? vendo))?.nome;
  const naMesa = mostrados && vendo ? { faces: atributos[vendo], valor: mostrados[0] } : visto;

  const verDado = (atributo: Visto['atributo']) => {
    const faces = atributos[atributo];
    setVendo(atributo);
    abrir(() =>
      rolar([faces], ([valor]) => {
        if (conhecimento.onGastar(CUSTO_PREVER)) conhecimento.onChange((c) => prever(c, { atributo, faces, valor }));
      }, { duracao: 1000 }),
    );
  };

  return (
    <FrenteCarta
      {...frente}
      elemento="conhecimento"
      dormente={previu && !visto && !ocupado}
      tinta={<EscritaConhecimento arte={frente.arte} tinta={visto || ocupado ? 0.42 : 0} golpe={vez} centro={[0.5, 0.22]} />}
      etiqueta={ocupado ? 'Você vê' : visto ? `Próximo teste de ${nome}` : previu ? 'Usado nesta rodada' : `Prever: ${CUSTO_PREVER} PD`}
      acao={
        previu ? (
          <div className="flex">
            <Botao onClick={conhecimento.onPassarRodada} title="A rodada virou: vale para todas as cartas">Passar rodada</Botao>
          </div>
        ) : (
          <div className="flex gap-1" role="group" aria-label="Atributo para prever">
            {ATRIBUTOS.map(({ id, nome: rotulo }) => (
              <button
                key={id}
                type="button"
                className="carta-opcao carta-atributo"
                disabled={semPd || ocupado}
                onClick={() => verDado(id)}
                title={semPd ? 'Falta 1 PD' : `Gasta 1 PD e rola agora o d${atributos[id]} do seu próximo teste de ${rotulo}`}
              >
                {rotulo}
                <small>d{atributos[id]}</small>
              </button>
            ))}
          </div>
        )
      }
    >
      {naMesa && (
        <div className="carta-dado no-alto" data-fase={mostrados ? undefined : 'travou'} role="img" aria-label={mostrados ? 'Rolando' : `Visto: ${naMesa.valor} no d${naMesa.faces} de ${nome}`}>
          <DadoCarta faces={naMesa.faces} valor={naMesa.valor} rolando={!!mostrados} cor={COR_CONHECIMENTO} />
        </div>
      )}
    </FrenteCarta>
  );
}

// ---------- Visão do oculto ----------

function Visao({ conhecimento, ...frente }: Props) {
  const { olhosFechados } = conhecimento.estado;
  return (
    <FrenteCarta
      {...frente}
      elemento="conhecimento"
      dormente={!olhosFechados}
      tinta={<EscritaConhecimento arte={frente.arte} tinta={olhosFechados ? 0.42 : 0} golpe={0} noEscuro centro={[0.28, 0.16]} />}
      etiqueta={olhosFechados ? `Percepção +d${DADO_DA_VISAO}` : 'De olhos fechados'}
      acao={
        olhosFechados ? (
          <div className="flex gap-1.5">
            <Botao onClick={conhecimento.onNoEscuro} title="Escurece a tela: toque em qualquer lugar para rolar Percepção">No escuro</Botao>
            <Botao cheio onClick={() => conhecimento.onChange((c) => ({ ...c, olhosFechados: false }))}>Abrir</Botao>
          </div>
        ) : (
          <div className="flex">
            <Botao
              onClick={() => {
                conhecimento.onChange((c) => ({ ...c, olhosFechados: true }));
                conhecimento.onNoEscuro();
              }}
              title={`Feche os olhos de verdade: +d${DADO_DA_VISAO} em Percepção, e outra pessoa lê os dados`}
            >
              Fechar os olhos
            </Botao>
          </div>
        )
      }
    />
  );
}

// ---------- Sensitivo ----------

const DADOS_DA_PESSOA = [4, 6, 8, 10, 12];

function Sensitivo({ conhecimento, ...frente }: Props) {
  const { pd, atributos, teste } = conhecimento;
  const [faces, setFaces] = useState<number | null>(null);
  // o teste rolado por aqui e a Emoção que entrou nele
  const [rolado, setRolado] = useState<{ id: number; pronto: boolean } | null>(null);
  const deste = rolado && teste?.id === rolado.id ? teste : null;
  const rolando = !!rolado && !rolado.pronto;
  const semPd = pd < CUSTO_SENSITIVO;
  const olhoFechou = useDepoisDoGolpe(rolado?.id ?? 0, OLHO_FECHOU_MS);

  useEffect(() => {
    if (!rolando) return;
    const pronto = () => setRolado((r) => r && { ...r, pronto: true });
    if (deste) {
      pronto();
      return;
    }
    // outro teste passou na frente: não deixa a carta presa
    const t = window.setTimeout(pronto, 15000);
    return () => window.clearTimeout(t);
  }, [rolando, deste]);

  const dado = (quem: 'voce' | 'pessoa') => {
    const doTeste = deste?.dados.find((d) => d.alvo === (quem === 'voce' ? 'attribute' : 'training'));
    const lados = doTeste?.faces ?? (quem === 'voce' ? atributos['emoção'] : faces ?? 6);
    return (
      <div
        className="carta-dado de-par"
        data-lado={quem}
        data-apagado={(quem === 'pessoa' && !faces) || undefined}
        role="img"
        aria-label={`${quem === 'voce' ? 'Sua Emoção' : 'Emoção da pessoa'}: ${doTeste ? `${doTeste.valor} no ` : ''}d${lados}`}
      >
        <DadoCarta faces={lados} valor={doTeste?.valor ?? '?'} cor={quem === 'voce' ? COR_CONHECIMENTO : '#fff1cf'} rolando={rolando} />
        <span>{quem === 'voce' ? 'Você' : 'A pessoa'}</span>
      </div>
    );
  };

  return (
    <FrenteCarta
      {...frente}
      elemento="conhecimento"
      dormente={!faces && !deste}
      tinta={<EscritaConhecimento arte={frente.arte} tinta={rolando || deste ? 0.3 : 0} golpe={rolado?.id ?? 0} centro={[0.5, 0.25]} />}
      etiqueta={deste ? `Total ${deste.total}` : faces ? 'Emoção contra Emoção' : 'Qual a Emoção da pessoa?'}
      acao={
        <>
          <div className="flex gap-1 mb-1.5" role="radiogroup" aria-label="Dado de Emoção da pessoa">
            {DADOS_DA_PESSOA.map((d) => (
              <button key={d} type="button" role="radio" aria-checked={faces === d} className="carta-opcao" disabled={rolando} onClick={() => { setFaces(d); setRolado(null); }}>
                d{d}
              </button>
            ))}
          </div>
          <div className="flex">
            <Botao
              cheio={!!faces && !semPd && !rolando}
              disabled={!faces || semPd || rolando}
              title={semPd ? `Faltam PD: custa ${CUSTO_SENSITIVO}` : 'Rola a sua Emoção com a Emoção da pessoa, no lugar de atributo e perícia'}
              onClick={() => {
                const id = conhecimento.onSensitivo(faces!);
                if (id !== null) setRolado({ id, pronto: false });
              }}
            >
              Sentir: {CUSTO_SENSITIVO} PD
            </Botao>
          </div>
        </>
      }
    >
      {olhoFechou && dado('voce')}
      {olhoFechou && dado('pessoa')}
    </FrenteCarta>
  );
}

// ---------- Expansão de conhecimento ----------

/** Os dados rolam devagar e param um a um. */
const SUSPENSE = { duracao: 1000, passo: 750 };
/** Com todos parados, um respiro antes de o olho responder. */
const RESPIRO_MS = 750;

function Expansao({ conhecimento, ...frente }: Props) {
  const { resposta } = conhecimento.estado;
  const { mostrados, parados, rolar } = useRolagem();
  const { vez, aberto, abrir } = useOlho();
  const dados = mostrados ?? (aberto ? null : resposta);
  const assentados = mostrados ? parados : DADOS_DA_PERGUNTA;
  // cada par acende assim que se forma
  const lista = dados ? respostas(dados.slice(0, assentados)) : [];
  const pronto = !!dados && !mostrados;
  // quantas vezes o olho se abriu para responder
  const [revelacoes, setRevelacoes] = useState(0);
  const [respirando, setRespirando] = useState(false);
  useEffect(() => {
    if (!respirando) return;
    const t = window.setTimeout(() => {
      setRespirando(false);
      setRevelacoes((n) => n + 1);
    }, RESPIRO_MS);
    return () => window.clearTimeout(t);
  }, [respirando]);
  const [fechando, setFechando] = useState(false);
  useEffect(() => {
    if (!fechando) return;
    const t = window.setTimeout(() => {
      setFechando(false);
      onChange.current((c) => ({ ...c, resposta: null }));
    }, OLHO_SE_FECHA_MS);
    return () => window.clearTimeout(t);
  }, [fechando]);
  const onChange = useRef(conhecimento.onChange);
  onChange.current = conhecimento.onChange;
  const revelado = pronto && !respirando;

  // com o olho aberto, os dados já não estão na carta
  const engolidos = useDepoisDoGolpe(revelacoes, 480);
  const olhou = useDepoisDoGolpe(revelacoes, 1500);

  const perguntar = () =>
    abrir(() =>
      rolar(Array.from({ length: DADOS_DA_PERGUNTA }, () => 6), (saiu) => {
        setRespirando(true);
        conhecimento.onChange((c) => ({ ...c, resposta: saiu }));
      }, SUSPENSE),
    );

  return (
    <FrenteCarta
      {...frente}
      elemento="conhecimento"
      dormente={!dados && !aberto}
      // sem resposta, a escrita se apaga
      tinta={
        <>
          <EscritaConhecimento arte={frente.arte} tinta={aberto || mostrados || lista.length ? 0.6 : 0} golpe={vez} centro={[0.5, 0.25]} />
          {pronto && <OlhoResponde arte={frente.arte} dados={dados} aberto={revelado && !fechando} golpe={revelacoes} />}
        </>
      }
      etiqueta={!dados && !aberto ? 'Ação de interlúdio' : !revelado || !olhou ? 'O Outro Lado escuta' : lista.length ? 'O Outro Lado responde' : 'Sem resposta'}
      acao={
        revelado ? (
          <>
            {outroLadoPergunta(dados) && <p className="carta-cobranca">Ele pergunta. Diga a verdade.</p>}
            <div className="flex">
              <Botao disabled={fechando} onClick={() => setFechando(true)} title="Encerra a pergunta: a carta fica pronta para outra">Fechar o olho</Botao>
            </div>
          </>
        ) : dados || aberto ? (
          <div className="h-9" />
        ) : (
          <div className="flex">
            <Botao onClick={perguntar} title="Faça a pergunta em voz alta e role 4d6">Perguntar</Botao>
          </div>
        )
      }
    >
      {pronto && <RespostaNaPupila dados={dados} aberto={revelado && !fechando} golpe={revelacoes} />}
      {!(revelado && engolidos) && dados?.map((valor, i) => {
        const parou = i < assentados;
        const par = parou && lista.some((r) => r.numero === valor);
        return (
          <div
            key={i}
            className="carta-dado de-fila"
            // na revelação, os pares são engolidos pelo olho e os outros somem
            style={{ '--i': i } as CSSProperties}
            data-revelado={revelado || undefined}
            data-fase={parou ? 'travou' : undefined}
            data-par={par || undefined}
            data-apagado={(revelado && !par) || undefined}
            role="img"
            aria-label={parou ? `${valor} no d6` : 'Rolando'}
          >
            <DadoCarta faces={6} valor={valor} rolando={!parou} cor={COR_CONHECIMENTO} />
          </div>
        );
      })}
    </FrenteCarta>
  );
}
