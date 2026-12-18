import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import {
  DADOS_ESCONDERIJO_MAX,
  dadosValidos,
  descartarDado,
  descoberto,
  facesDoCritico,
  faltaTeste,
  ganharDado,
  limparValor,
  podeChamarAtencao,
  receberTesteInicial,
  type AcaoTestada,
  type Cena,
  type DadoEsconderijo,
  type DadoRolado,
  type ResultadoTeste,
} from '@/utils/cena';
import StealthArt from './StealthArt';

// Cena de furtividade: divide o quadro das perícias (um terço). No meio, a imagem de referência
// do autor (o rato em volta da figura, dentro da boca), viva em three.js (StealthArt +
// stealthScene.ts); dos dois lados, os dados de esconderijo. Tocar num dado marca todos os de
// mesmo valor (os perseguidores acertaram) e pede confirmação; tocar na imagem abre as ações, no
// molde do menu dos laços. O X só fecha o que está aberto: encerrar a cena fica no fim do menu,
// com confirmação. A regra fica em utils/cena.
const SUAVE = [0.2, 0.8, 0.2, 1] as const;
const CARIMBO_MS = 2400;
const ROLAGEM_MS = 900;
const TILTS = [-2, 1.5, -1, 2, -1.5];
const dieFont = { fontFamily: INSANITY_DIE_FONT };
const micro = 'font-mono text-[9px] uppercase tracking-[0.16em] leading-snug';

/** Silhueta de cada tipo de dado, para reconhecer sem ler. */
const FORMAS: Record<number, string> = {
  4: '50,8 94,88 6,88',
  6: '12,12 88,12 88,88 12,88',
  8: '50,3 95,50 50,97 5,50',
  10: '50,3 96,40 80,86 50,97 20,86 4,40',
  12: '50,3 95,36 78,92 22,92 5,36',
  20: '50,3 93,27 93,73 50,97 7,73 7,27',
};

function Dado({ dado, className = '' }: { dado: DadoRolado; className?: string }) {
  return (
    <span className={`fur-dado ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <polygon points={FORMAS[dado.faces] ?? FORMAS[6]} />
      </svg>
      <span className={`fur-dado-valor ${dado.faces === 4 ? 'pt-2' : ''}`} style={dieFont}>
        {dado.valor}
      </span>
      <span className="fur-dado-tipo">d{dado.faces}</span>
    </span>
  );
}

/** O dado recebido do aliado, rolando até parar no valor. */
function DadoRolando({ dado, onFim }: { dado: DadoRolado; onFim: () => void }) {
  const [valor, setValor] = useState(1);
  const fimRef = useRef(onFim);
  fimRef.current = onFim;
  useEffect(() => {
    const troca = window.setInterval(() => setValor(Math.floor(Math.random() * dado.faces) + 1), 70);
    const para = window.setTimeout(() => {
      window.clearInterval(troca);
      setValor(dado.valor);
    }, ROLAGEM_MS - 250);
    const fim = window.setTimeout(() => fimRef.current(), ROLAGEM_MS + 250);
    return () => {
      window.clearInterval(troca);
      window.clearTimeout(para);
      window.clearTimeout(fim);
    };
  }, [dado]);
  return (
    <motion.div initial={{ rotate: -200, scale: 0.6 }} animate={{ rotate: 0, scale: 1.3 }} transition={{ duration: ROLAGEM_MS / 1000, ease: SUAVE }}>
      <Dado dado={{ ...dado, valor }} className="is-grande" />
    </motion.div>
  );
}

type Modo =
  | { tela: 'mesa' }
  | { tela: 'menu' }
  | { tela: 'confirmar'; valor: number }
  | { tela: 'teste'; acao: AcaoTestada; rollId: number; passou?: boolean; escolhido?: DadoRolado }
  | { tela: 'perder'; motivo: 'dar' | 'chamativa' }
  | { tela: 'perder'; motivo: 'descartar'; dado: DadoRolado }
  | { tela: 'receber'; rolando?: DadoRolado }
  | { tela: 'encerrar' };

const MESA: Modo = { tela: 'mesa' };
const PERGUNTA = {
  dar: 'qual dado vai para o aliado?',
  descartar: 'e qual você descarta?',
  chamativa: 'qual dado você perde?',
};

interface StealthPanelProps {
  cena: Cena;
  ultimoTeste: ResultadoTeste | null;
  onChange: (update: (cena: Cena) => Cena) => void;
  /** Rola a perícia com o atributo-base e devolve o id do teste. */
  onRolar: (periciaId: string) => number;
  onEncerrar: () => void;
}

export default function StealthPanel({ cena, ultimoTeste, onChange, onRolar, onEncerrar }: StealthPanelProps) {
  const [modo, setModo] = useState<Modo>(MESA);
  const [carimbo, setCarimbo] = useState<{ key: number; titulo: string; sub: string } | null>(null);
  const [anterior, setAnterior] = useState<{ cena: Cena; aviso: string } | null>(null); // para desfazer a última mudança
  const rootRef = useRef<HTMLDivElement>(null);

  const falta = faltaTeste(cena);
  const visto = descoberto(cena);
  const teste = modo.tela === 'teste' && ultimoTeste?.id === modo.rollId ? ultimoTeste : null;

  // o primeiro teste de perícia depois que a cena começa vira os dados de esconderijo
  useEffect(() => {
    if (!ultimoTeste) return;
    const extra = ultimoTeste.critico ? Math.floor(Math.random() * facesDoCritico(ultimoTeste)) + 1 : 0;
    onChange((c) => receberTesteInicial(c, ultimoTeste, extra));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimoTeste]);

  // no celular a rolagem leva a tela até os dados: quando o resultado é da cena, volta para cá
  const testeDaCena = ultimoTeste && (cena.testeId === ultimoTeste.id || teste) ? ultimoTeste.id : null;
  useEffect(() => {
    if (!testeDaCena || window.innerWidth >= 768) return;
    const t = window.setTimeout(() => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 1600);
    return () => window.clearTimeout(t);
  }, [testeDaCena]);

  useEffect(() => {
    if (!carimbo) return;
    const t = window.setTimeout(() => setCarimbo(null), CARIMBO_MS);
    return () => window.clearTimeout(t);
  }, [carimbo]);

  const carimbar = (titulo: string, sub: string) => {
    setModo(MESA);
    setCarimbo({ key: Date.now(), titulo, sub });
  };
  const mudar = (update: (c: Cena) => Cena, aviso: string) => {
    setAnterior({ cena, aviso });
    onChange(update);
  };

  const testar = (acao: AcaoTestada) => {
    setAnterior(null);
    setModo({ tela: 'teste', acao, rollId: onRolar(acao === 'esconder' ? 'furtividade' : 'enganacao') });
  };

  const guardar = (dado: DadoRolado) => {
    const id = `${Date.now()}`;
    mudar((c) => ganharDado(c, dado, id), 'entrou um dado');
    carimbar('Nas sombras', `+1 dado · ${dado.valor} no d${dado.faces}`);
  };

  const tocarDado = (dado: DadoEsconderijo) => {
    // na mesa, o toque só marca: quem tira é o botão de confirmar
    if (modo.tela !== 'perder')
      return setModo(modo.tela === 'confirmar' && modo.valor === dado.valor ? MESA : { tela: 'confirmar', valor: dado.valor });
    if (modo.motivo === 'descartar') {
      // segundo dado do chamar atenção: "desfazer" volta para antes do primeiro
      onChange((c) => descartarDado(c, dado.id));
      return carimbar('Olha aqui!', `o aliado recebe um d${modo.dado.faces}`);
    }
    mudar((c) => descartarDado(c, dado.id), modo.motivo === 'dar' ? 'saíram dois dados' : 'saiu um dado');
    if (modo.motivo === 'dar') setModo({ tela: 'perder', motivo: 'descartar', dado });
    else carimbar('Barulho', 'um dado a menos');
  };

  const marcados = modo.tela === 'confirmar' ? cena.dados.filter((d) => d.valor === modo.valor).length : 0;
  const perderValor = (valor: number) => {
    mudar((c) => limparValor(c, valor), `o ${valor} foi achado: ${marcados > 1 ? `saíram ${marcados} dados` : 'saiu um dado'}`);
    setModo(MESA);
  };

  const cheio = cena.dados.length >= DADOS_ESCONDERIJO_MAX;
  const opcoes: Array<{ id: string; titulo: string; legenda: string; fora?: boolean; usar: () => void }> = [
    {
      id: 'esconder',
      titulo: 'Esconder-se',
      legenda: 'teste para ganhar um dado',
      usar: () => testar('esconder'),
    },
    {
      id: 'distrair',
      titulo: 'Distrair',
      legenda: 'um dado para você ou um aliado',
      usar: () => testar('distrair'),
    },
    {
      id: 'atencao',
      titulo: 'Chamar atenção',
      legenda: podeChamarAtencao(cena) ? 'perde dois, um aliado ganha um' : 'precisa de dois dados',
      fora: !podeChamarAtencao(cena),
      usar: () => setModo({ tela: 'perder', motivo: 'dar' }),
    },
    {
      id: 'chamativa',
      titulo: 'Ação chamativa',
      legenda: 'fez barulho: perde um dado',
      fora: cena.dados.length === 0,
      usar: () => setModo({ tela: 'perder', motivo: 'chamativa' }),
    },
    {
      id: 'receber',
      titulo: 'Receber um dado',
      legenda: cheio ? 'esconderijo cheio' : 'um aliado chamou atenção',
      fora: cheio,
      usar: () => setModo({ tela: 'receber' }),
    },
  ];

  const lados = [0, 1].map((lado) => cena.dados.filter((_, i) => i % 2 === lado));
  const naMesa = modo.tela === 'mesa' || modo.tela === 'confirmar' || modo.tela === 'perder';
  const titulo = falta ? 'Esconda-se' : visto ? 'Descoberto' : 'Furtividade';

  const voltar = (
    <button type="button" onClick={() => setModo(MESA)} className={`${micro} text-white/60 hover:text-white underline underline-offset-2`}>
      voltar
    </button>
  );
  const encerrar = (
    <button
      type="button"
      onClick={() => setModo({ tela: 'encerrar' })}
      className={`${micro} p-1 text-white/60 hover:text-white underline underline-offset-2`}
    >
      encerrar a cena
    </button>
  );
  const folha = (key: string, filhos: ReactNode) => (
    <motion.div
      key={key}
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 px-1 pt-6 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      onClick={() => modo.tela === 'menu' && setModo(MESA)}
    >
      {filhos}
    </motion.div>
  );
  const grande = (texto: string) => (
    <div className="heart-glitch heart-option font-display text-4xl uppercase leading-none text-white" data-text={texto}>
      {texto}
    </div>
  );
  const escolha = 'heart-option font-display text-2xl uppercase leading-none text-white hover:text-(--rel-accent)';

  const telaDoTeste = (m: Extract<Modo, { tela: 'teste' }>) => {
    if (!teste) return <div className="font-display text-3xl uppercase text-white heart-option animate-pulse">Silêncio…</div>;
    const { escolhido } = m;
    if (!m.passou)
      return (
        <>
          <span className={`${micro} text-(--rel-accent)`}>resultado do teste</span>
          <div className="heart-option text-6xl font-bold leading-none text-white" style={dieFont}>
            {teste.total}
          </div>
          <span className={`${micro} text-white/70 mt-1`}>e aí, deu certo?</span>
          <button type="button" onClick={() => setModo({ ...m, passou: true })} className={escolha}>
            Deu certo
          </button>
          <button type="button" onClick={() => carimbar('Não deu', 'nenhum dado novo')} className={escolha}>
            Não deu
          </button>
        </>
      );
    if (escolhido)
      return (
        <>
          <Dado dado={escolhido} className="is-grande" />
          <button type="button" onClick={() => guardar(escolhido)} className={escolha}>
            Fica comigo
          </button>
          <button
            type="button"
            onClick={() => carimbar('Pelo aliado', `ele recebe um d${escolhido.faces}`)}
            className={escolha}
          >
            Vai para um aliado
          </button>
        </>
      );
    return (
      <>
        <span className={`${micro} text-(--rel-accent)`}>qual dado vira esconderijo?</span>
        <div className="flex flex-wrap justify-center gap-4 my-2">
          {dadosValidos(teste).map((d, i) => (
            <button
              key={i}
              type="button"
              onClick={() => (m.acao === 'distrair' ? setModo({ ...m, escolhido: d }) : guardar(d))}
              className="fur-dado-btn"
              aria-label={`Guardar ${d.valor} no d${d.faces}`}
            >
              <Dado dado={d} className="is-escolha is-grande" />
            </button>
          ))}
        </div>
      </>
    );
  };

  return (
    <div ref={rootRef} className={`rel-scope fur-painel ${visto ? 'is-visto' : ''}`}>
      <div className="relative z-30 flex items-start justify-between pointer-events-none">
        <div
          className={`font-display text-2xl leading-[0.75] uppercase ${visto ? 'heart-glitch text-white' : 'text-(--rel-accent)'}`}
          data-text={titulo}
        >
          {titulo}
        </div>
        {!naMesa && !carimbo && !(modo.tela === 'receber' && modo.rolando) && (
          <button
            type="button"
            onClick={() => setModo(MESA)}
            className="pointer-events-auto -mt-2 -mr-1 max-md:mr-4 p-2 text-white/70 hover:text-(--rel-accent)"
            title="Fechar"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* O rato se apaga do rabo ao focinho e a boca se fecha conforme os dados somem */}
      <motion.div
        className="fur-arte"
        initial={false}
        animate={{ opacity: naMesa && !carimbo ? 1 : 0.18 }}
        transition={{ duration: 0.3 }}
      >
        <StealthArt dados={cena.dados.length} falta={falta} visto={visto} />
      </motion.div>

      {/* Mesa: os dados dos dois lados e a imagem no meio, que abre as ações */}
      {naMesa && !carimbo && !falta && (
        <>
          {modo.tela !== 'perder' && (
            <button
              type="button"
              className="fur-toque"
              onClick={() => setModo(modo.tela === 'confirmar' ? MESA : { tela: 'menu' })}
              aria-label={modo.tela === 'confirmar' ? 'Cancelar' : 'Ações de furtividade'}
              title={modo.tela === 'confirmar' ? 'Cancelar' : 'Ações de furtividade'}
            />
          )}
          {lados.map((dados, lado) => (
            <div key={lado} className={`fur-lado ${lado ? 'right-0 max-md:right-5' : 'left-0'} ${dados.length > 4 ? 'is-cheio' : ''}`}>
              <AnimatePresence>
                {dados.map((d, i) => (
                  <motion.button
                    key={d.id}
                    type="button"
                    onClick={() => tocarDado(d)}
                    className="fur-dado-btn"
                    title={modo.tela === 'perder' ? 'Escolher este dado' : `Acharam o ${d.valor}?`}
                    aria-label={
                      modo.tela === 'perder' ? `Escolher o dado ${d.valor} de d${d.faces}` : `Marcar os dados com valor ${d.valor}`
                    }
                    initial={{ opacity: 0, x: lado ? -40 : 40, scale: 0.4, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, scale: 1.7, filter: 'blur(8px)', transition: { duration: 0.3 } }}
                    transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.1 + i * 0.08 }}
                  >
                    <Dado
                      dado={d}
                      className={
                        modo.tela === 'perder'
                          ? 'is-escolha'
                          : modo.tela === 'confirmar'
                            ? d.valor === modo.valor
                              ? 'is-marcado'
                              : 'is-apagado'
                            : ''
                      }
                    />
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          ))}
          <div className={`fur-rodape ${micro} ${modo.tela === 'confirmar' ? 'is-teste' : ''}`}>
            {modo.tela === 'confirmar' ? (
              <>
                <span className="text-white text-[11px]">acharam o {modo.valor}?</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => perderValor(modo.valor)}
                    className="h-9 px-3 bg-(--rel-accent) text-black font-bold uppercase text-[11px] hover:bg-white transition-colors"
                  >
                    {marcados > 1 ? `Perder ${marcados} dados` : 'Perder o dado'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModo(MESA)}
                    className="h-9 px-3 bg-black text-white border border-white/40 uppercase text-[11px] hover:border-white transition-colors"
                  >
                    Não
                  </button>
                </div>
              </>
            ) : modo.tela === 'perder' ? (
              <>
                <span className="text-white">{PERGUNTA[modo.motivo]}</span>
                {modo.motivo !== 'descartar' && voltar}
              </>
            ) : (
              <>
                <span className={visto ? 'text-white' : 'text-white/70'}>
                  {visto ? 'toque na boca para agir' : (anterior?.aviso ?? 'boca: ações · dado: se acharem o valor')}
                </span>
                {anterior && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnterior(null);
                      onChange(() => anterior.cena);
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

      {/* Antes de tudo: o teste de esconderijo */}
      {falta && modo.tela !== 'encerrar' && (
        <motion.div
          className="fur-rodape is-teste"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.4 }}
        >
          <button type="button" onClick={() => onRolar('furtividade')} className={escolha}>
            Rolar furtividade
          </button>
          <span className={`${micro} text-(--rel-accent)`}>ou role outra perícia da lista, se o mestre pedir</span>
          {encerrar}
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {carimbo &&
          folha(
            `carimbo-${carimbo.key}`,
            <button type="button" onClick={() => setCarimbo(null)} aria-label="Fechar">
              <motion.div
                initial={{ scale: 1.35, filter: 'blur(10px)' }}
                animate={{ scale: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.5, ease: SUAVE }}
              >
                {grande(carimbo.titulo)}
              </motion.div>
              <span className={`${micro} inline-block mt-2 px-2 py-0.5 bg-(--rel-accent) text-black font-bold`}>{carimbo.sub}</span>
            </button>,
          )}

        {modo.tela === 'menu' &&
          folha(
            'menu',
            opcoes.map((o, i) => (
              <motion.div
                key={o.id}
                className="max-w-full"
                style={{ rotate: `${TILTS[i]}deg` }}
                initial={{ y: 24, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: o.fora ? 0.38 : 1, scale: 1 }}
                transition={{ delay: 0.05 + i * 0.07, type: 'spring', stiffness: 260, damping: 18 }}
                onClick={(e) => e.stopPropagation()}
              >
                <button type="button" disabled={o.fora} onClick={o.usar} className="heart-option group px-1 disabled:cursor-not-allowed">
                  <span className="font-display text-2xl uppercase leading-none text-white group-enabled:group-hover:text-(--rel-accent) transition-colors">
                    {o.titulo}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] leading-snug block text-(--rel-accent)">{o.legenda}</span>
                </button>
              </motion.div>
            )).concat(
              <div key="encerrar" className="mt-2" onClick={(e) => e.stopPropagation()}>
                {encerrar}
              </div>,
            ),
          )}

        {modo.tela === 'encerrar' &&
          folha(
            'encerrar',
            <>
              {grande('Encerrar?')}
              <span className={`${micro} text-(--rel-accent)`}>a cena acaba e os dados de esconderijo somem</span>
              <button type="button" onClick={onEncerrar} className={`${escolha} mt-2`}>
                Encerrar a cena
              </button>
              <button type="button" onClick={() => setModo(MESA)} className={escolha}>
                Continuar
              </button>
            </>,
          )}

        {modo.tela === 'teste' && folha(`teste-${modo.rollId}`, telaDoTeste(modo))}

        {modo.tela === 'receber' &&
          folha(
            'receber',
            <>
              <div className="heart-option font-display text-2xl uppercase leading-none text-white">Dado do aliado</div>
              {modo.rolando ? (
                <div className="h-28 flex items-center justify-center">
                  <DadoRolando dado={modo.rolando} onFim={() => guardar(modo.rolando!)} />
                </div>
              ) : (
                <>
                  <span className={`${micro} text-(--rel-accent)`}>qual dado você recebeu? ele rola agora</span>
                  <div className="flex flex-wrap justify-center gap-x-4 gap-y-3 mt-2 max-w-[13rem]">
                    {[4, 6, 8, 10, 12].map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setModo({ tela: 'receber', rolando: { faces: f, valor: Math.floor(Math.random() * f) + 1 } })}
                        className="fur-dado-btn"
                        aria-label={`Rolar um d${f}`}
                      >
                        <span className="fur-dado">
                          <svg viewBox="0 0 100 100" aria-hidden>
                            <polygon points={FORMAS[f]} />
                          </svg>
                          <span className={`fur-dado-valor is-tipo ${f === 4 ? 'pt-3' : ''}`} style={dieFont}>
                            d{f}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>,
          )}
      </AnimatePresence>
    </div>
  );
}
