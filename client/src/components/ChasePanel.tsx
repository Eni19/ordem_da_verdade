import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Cena, ResultadoTeste } from '@/utils/cena';
import {
  FOLEGO_FACES,
  FOLEGO_RECUPERADO,
  custoDoEsforco,
  folegoAtual,
  ganharPa,
  recuperarFolego,
  rolagens,
  type Fuga,
} from '@/utils/perseguicao';
import SceneArt from './SceneArt';
import type { Jogada } from './useAvanco';
import {
  BotaoFechar,
  Carimbo,
  ConfirmarEncerrar,
  FORMAS,
  Folha,
  MenuDeAcoes,
  Resposta,
  dieFont,
  micro,
  useCarimbo,
  type OpcaoDeCena,
} from './scenePanelParts';

// Cena de perseguição, no mesmo lugar e no mesmo molde da furtividade (StealthPanel). No meio, o
// pulmão do autor, vivo em three.js (SceneArt); os dados de fôlego ficam dentro dele, metade em
// cada lado. Tocar no pulmão abre as ações. Avançar não tem tela própria: arma o avanço, o jogador
// marca os dados de fôlego, e a próxima perícia rolada na lista ao lado é o teste (useAvanco). A
// regra fica em utils/perseguicao.

/** Onde fica cada dado de fôlego, em % da imagem: alterna os lados, de cima para baixo. */
const LUGARES = [
  { left: 29, top: 40 },
  { left: 72, top: 38 },
  { left: 23, top: 60 },
  { left: 79, top: 58 },
  { left: 17, top: 80 },
  { left: 84, top: 78 },
  { left: 38, top: 67 }, // só com Físico d20
];

type Modo =
  | { tela: 'mesa' }
  | { tela: 'menu' }
  | { tela: 'encerrar' };

const MESA: Modo = { tela: 'mesa' };
const legendaMenor = 'font-mono text-[10px] uppercase tracking-[0.06em] leading-snug';

function DadoDeFolego({ className = '' }: { className?: string }) {
  return (
    <span className={`fur-dado ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <polygon points={FORMAS[FOLEGO_FACES]} />
      </svg>
      <span className="fur-dado-valor is-tipo" style={dieFont}>
        d{FOLEGO_FACES}
      </span>
    </span>
  );
}

/** Esforço extra: o d4 de PV se acende como os dados de fôlego, com o nome no molde do menu de ações. */
function EsforcoExtra({ ligado, custo, onClick }: { ligado: boolean; custo: number; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={ligado} onClick={onClick} className="per-esforco fur-dado-btn group">
      <span className={`fur-dado ${ligado ? 'is-marcado' : ''}`}>
        <svg viewBox="0 0 100 100" aria-hidden>
          <polygon points={FORMAS[4]} />
        </svg>
        <span className="fur-dado-valor is-tipo" style={dieFont}>
          {custo}d4
        </span>
      </span>
      <span className="heart-option text-left">
        <span
          className={`block font-display text-2xl uppercase leading-none transition-colors ${
            ligado ? 'text-(--rel-accent)' : 'text-white group-hover:text-(--rel-accent)'
          }`}
        >
          Esforço extra
        </span>
        <span className={`${legendaMenor} block text-(--rel-accent)`}>sobe um passo, custa {custo}d4 pv</span>
      </span>
    </button>
  );
}

interface ChasePanelProps {
  jogada: Jogada;
  ultimoTeste: ResultadoTeste | null;
  onChange: (update: (cena: Cena) => Cena) => void;
  onEncerrar: () => void;
}

export default function ChasePanel({ jogada, ultimoTeste, onChange, onEncerrar }: ChasePanelProps) {
  const { fuga, preparo, corrida, armar, alternarFolego, alternarEsforco, cancelar, concluir } = jogada;
  const [modo, setModo] = useState<Modo>(MESA);
  const [anterior, setAnterior] = useState<{ fuga: Fuga; aviso: string } | null>(null); // para desfazer a última mudança
  const { carimbo, mostrar, fechar } = useCarimbo();
  const rootRef = useRef<HTMLDivElement>(null);

  const folego = folegoAtual(fuga);
  const semFolego = folego === 0;
  const separados = preparo?.folego.length ?? 0;
  const teste = corrida && ultimoTeste?.id === corrida.rollId ? ultimoTeste : null;

  // no celular a rolagem leva a tela até os dados: com o resultado, volta para cá
  const testeId = teste?.id;
  useEffect(() => {
    if (!testeId || window.innerWidth >= 768) return;
    const t = window.setTimeout(() => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 1600);
    return () => window.clearTimeout(t);
  }, [testeId]);

  // rolou: o que havia para desfazer ficou para trás, e qualquer menu aberto dá lugar ao resultado
  const corridaId = corrida?.rollId;
  useEffect(() => {
    if (!corridaId) return;
    setAnterior(null);
    setModo(MESA);
    fechar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corridaId]);

  const mudar = (update: (f: Fuga) => Fuga, aviso: string) => {
    setAnterior({ fuga, aviso });
    onChange((c) => ({ ...c, fuga: update(c.fuga ?? fuga) }));
  };
  const pontuar = (pa: number, passou: boolean) => {
    mudar((f) => ganharPa(f, pa), `+${pa} pa`);
    concluir();
    mostrar(passou ? 'Corre!' : 'Tropeçou', `+${pa} de avanço`);
  };

  const cheio = folego >= fuga.reserva.length;
  const opcoes: OpcaoDeCena[] = [
    {
      id: 'avancar',
      titulo: 'Avançar',
      legenda: 'gaste fôlego e role uma perícia',
      usar: () => {
        setModo(MESA);
        armar();
      },
    },
    {
      id: 'recuperar',
      titulo: 'Recuperar fôlego',
      legenda: cheio ? 'fôlego cheio' : 'para de correr: +2 dados',
      fora: cheio,
      usar: () => {
        const ganhos = Math.min(FOLEGO_RECUPERADO, fuga.reserva.length - folego);
        mudar(recuperarFolego, `fôlego: +${ganhos}`);
        setModo(MESA);
        mostrar('Respira', ganhos > 1 ? `+${ganhos} dados de fôlego` : '+1 dado de fôlego');
      },
    },
    {
      id: 'sacrificio',
      titulo: 'Sacrifício',
      legenda: 'não avança: +1d6 para os aliados',
      usar: () => {
        setModo(MESA);
        mostrar('Vão na frente!', 'cada aliado ganha +1d6 para avançar');
      },
    },
  ];

  const naMesa = modo.tela === 'mesa' && !corrida;
  const titulo = preparo ? 'Avançar' : semFolego ? 'Sem fôlego' : 'Perseguição';

  const telaDoTeste = (dano: number) => {
    const esforco = dano > 0 && (
      <span className={`${micro} px-2 py-0.5 bg-(--rel-accent) text-black font-bold`}>esforço extra: −{dano} pv</span>
    );
    if (!teste)
      return (
        <>
          <div className="font-display text-3xl uppercase text-white heart-option animate-pulse">Correndo…</div>
          {esforco}
        </>
      );
    const pavor = teste.pavorAbracado ? [teste.pavorAbracado] : [];
    const { ra: maior, rb } = rolagens([...teste.dados.map((d) => d.valor), ...pavor]);
    const ra = maior + (teste.bonusRa ?? 0);
    const respostas = [
      { pa: ra, legenda: `maior dado: +${ra} pa`, passou: true },
      { pa: rb, legenda: `menor dado: +${rb} pa`, passou: false },
    ];
    return (
      <>
        <span className={`${micro} text-(--rel-accent)`}>resultado do teste</span>
        <div className="heart-option text-6xl font-bold leading-none text-white" style={dieFont}>
          {teste.total}
        </div>
        {esforco}
        <span className={`${micro} text-white/70 mt-1`}>e aí, deu certo?</span>
        {respostas.map((o) => (
          <Resposta key={String(o.passou)} passou={o.passou} legenda={o.legenda} onClick={() => pontuar(o.pa, o.passou)} />
        ))}
      </>
    );
  };

  return (
    <div ref={rootRef} className={`rel-scope fur-painel ${semFolego ? 'is-visto' : ''}`}>
      <div className="relative z-30 flex items-start justify-between pointer-events-none">
        <div
          className={`font-display text-2xl leading-[0.75] uppercase ${semFolego ? 'heart-glitch text-white' : 'text-(--rel-accent)'}`}
          data-text={titulo}
        >
          {titulo}
        </div>
        {(!naMesa || preparo) && !carimbo && (
          <BotaoFechar
            onClick={() => {
              cancelar();
              concluir();
              setModo(MESA);
            }}
          />
        )}
      </div>

      {/* Os brônquios se apagam das pontas para a traqueia e a respiração acelera conforme o fôlego acaba */}
      <motion.div
        className="fur-arte is-alta"
        initial={false}
        animate={{ opacity: naMesa && !carimbo ? 1 : 0.18 }}
        transition={{ duration: 0.3 }}
      >
        <SceneArt arte="perseguicao" dados={folego} cheio={fuga.reserva.length} limite={semFolego} />
      </motion.div>

      {naMesa && !carimbo && (
        <>
          {!preparo && (
            <button
              type="button"
              className="fur-toque is-larga"
              onClick={() => setModo({ tela: 'menu' })}
              aria-label="Ações de perseguição"
              title="Ações de perseguição"
            />
          )}
          <div className="per-caixa">
            <div className="per-pulmao">
              {LUGARES.slice(0, fuga.reserva.length).map((lugar, i) => {
                const separado = !!preparo?.folego.includes(i);
                return (
                  <div key={i} className="per-lugar" style={{ left: `${lugar.left}%`, top: `${lugar.top}%` }}>
                    <span className="per-vazio" aria-hidden />
                    <AnimatePresence>
                      {fuga.reserva[i] && (
                        <motion.button
                          type="button"
                          className="fur-dado-btn"
                          disabled={!preparo}
                          onClick={() => alternarFolego(i)}
                          aria-pressed={separado}
                          aria-label={separado ? 'Devolver um dado de fôlego' : 'Gastar um dado de fôlego'}
                          title={preparo ? (separado ? 'Devolver este dado' : 'Gastar este dado') : undefined}
                          initial={{ opacity: 0, scale: 0.4, filter: 'blur(6px)' }}
                          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                          exit={{ opacity: 0, scale: 1.7, filter: 'blur(8px)', transition: { duration: 0.3 } }}
                          transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.1 + i * 0.08 }}
                        >
                          <DadoDeFolego className={separado ? 'is-marcado' : preparo ? 'is-escolha' : ''} />
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
              {/* Pontos de avanço: no vão entre os pulmões */}
              <div className="per-pa" aria-label={`${fuga.pa} pontos de avanço`}>
                <motion.span
                  key={fuga.pa}
                  className="block font-bold text-white"
                  style={dieFont}
                  initial={{ scale: 1.6, filter: 'blur(6px)' }}
                  animate={{ scale: 1, filter: 'blur(0px)' }}
                  transition={{ duration: 0.4 }}
                >
                  {fuga.pa}
                </motion.span>
                <span className="per-pa-nome">avanço</span>
              </div>
            </div>
          </div>
          <div className={`fur-rodape ${micro}`}>
            {preparo ? (
              <>
                <span className="text-white text-[11px]">
                  role uma perícia <span className="xl:hidden">abaixo</span>
                  <span className="max-xl:hidden">ao lado</span>
                  {separados ? ` com +${separados}d6` : ''}
                </span>
                <EsforcoExtra
                  ligado={preparo.esforco}
                  custo={custoDoEsforco(fuga)}
                  onClick={alternarEsforco}
                />
              </>
            ) : (
              <>
                <span className="text-white/70">
                  {anterior?.aviso ?? 'toque no pulmão para agir'}
                </span>
                {anterior && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnterior(null);
                      onChange((c) => ({ ...c, fuga: anterior.fuga }));
                    }}
                    className="text-(--rel-accent) hover:text-white underline underline-offset-2"
                  >
                    desfazer
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}

      <AnimatePresence mode="wait">
        {carimbo && (
          <Folha key={`carimbo-${carimbo.key}`}>
            <Carimbo carimbo={carimbo} onFechar={fechar} />
          </Folha>
        )}

        {modo.tela === 'menu' && (
          <Folha key="menu" onFundo={() => setModo(MESA)}>
            <MenuDeAcoes opcoes={opcoes} onEncerrar={() => setModo({ tela: 'encerrar' })} />
          </Folha>
        )}

        {corrida && !carimbo && <Folha key={`teste-${corrida.rollId}`}>{telaDoTeste(corrida.dano)}</Folha>}

        {modo.tela === 'encerrar' && (
          <Folha key="encerrar">
            <ConfirmarEncerrar
              aviso="o fôlego e os pontos de avanço somem"
              onEncerrar={onEncerrar}
              onContinuar={() => setModo(MESA)}
            />
          </Folha>
        )}
      </AnimatePresence>
    </div>
  );
}
