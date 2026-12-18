import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import SceneArt from './SceneArt';
import {
  BotaoFechar,
  Carimbo,
  ConfirmarEncerrar,
  Dado,
  ESCOLHA,
  FORMAS,
  Folha,
  LinkEncerrar,
  MenuDeAcoes,
  Resposta,
  SUAVE,
  dieFont,
  micro,
  useCarimbo,
  type OpcaoDeCena,
} from './scenePanelParts';

// Cena de furtividade: divide o quadro das perícias (um terço). No meio, a imagem de referência
// do autor (o rato em volta da figura, dentro da boca), viva em three.js (SceneArt); dos dois lados, os dados de esconderijo. Tocar num dado marca todos os de
// mesmo valor (os perseguidores acertaram) e pede confirmação; tocar na imagem abre as ações, no
// molde do menu dos laços. O X só fecha o que está aberto: encerrar a cena fica no fim do menu,
// com confirmação. A regra fica em utils/cena.
const ROLAGEM_MS = 900;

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
    <motion.div
      initial={{ rotate: -200, scale: 0.6 }}
      animate={{ rotate: 0, scale: 1.3 }}
      transition={{ duration: ROLAGEM_MS / 1000, ease: SUAVE }}
    >
      <Dado dado={{ ...dado, valor }} className="is-grande" />
    </motion.div>
  );
}

/** O teste sai da lista de perícias; `comum` é a que a regra pede. */
const RoleUmaPericia = ({ comum }: { comum: string }) => (
  <>
    <span className={`${micro} text-white text-[11px]`}>
      role uma perícia <span className="xl:hidden">abaixo</span>
      <span className="max-xl:hidden">ao lado</span>
    </span>
    <span className={`${micro} text-(--rel-accent)`}>{comum}, ou outra que couber</span>
  </>
);

type Modo =
  | { tela: 'mesa' }
  | { tela: 'menu' }
  | { tela: 'confirmar'; valor: number }
  | { tela: 'pericia'; acao: AcaoTestada } // à espera da perícia rolada na lista ao lado
  | { tela: 'teste'; acao: AcaoTestada; rollId: number; passou?: boolean; escolhido?: DadoRolado }
  | { tela: 'perder'; motivo: 'dar' | 'chamativa' }
  | { tela: 'perder'; motivo: 'descartar'; dado: DadoRolado }
  | { tela: 'receber'; rolando?: DadoRolado }
  | { tela: 'encerrar' };

const MESA: Modo = { tela: 'mesa' };
const TITULO: Record<AcaoTestada, string> = { esconder: 'Esconder-se', distrair: 'Distrair' };
const PERGUNTA = {
  dar: 'qual dado vai para o aliado?',
  descartar: 'e qual você descarta?',
  chamativa: 'qual dado você perde?',
};

interface StealthPanelProps {
  cena: Cena;
  ultimoTeste: ResultadoTeste | null;
  onChange: (update: (cena: Cena) => Cena) => void;
  /** A próxima perícia rolada na lista é um teste da cena: avisa com o id dele. `null` desiste. */
  onEsperarTeste: (onRolou: ((rollId: number) => void) | null) => void;
  onEncerrar: () => void;
}

export default function StealthPanel({ cena, ultimoTeste, onChange, onEsperarTeste, onEncerrar }: StealthPanelProps) {
  const [modo, setModo] = useState<Modo>(MESA);
  const { carimbo, mostrar, fechar } = useCarimbo();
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

  const carimbar = (titulo: string, sub: string) => {
    setModo(MESA);
    mostrar(titulo, sub);
  };
  const mudar = (update: (c: Cena) => Cena, aviso: string) => {
    setAnterior({ cena, aviso });
    onChange(update);
  };

  const testar = (acao: AcaoTestada) => {
    setAnterior(null);
    setModo({ tela: 'pericia', acao });
    onEsperarTeste((rollId) => setModo({ tela: 'teste', acao, rollId }));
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
  const opcoes: OpcaoDeCena[] = [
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
  const esperando = modo.tela === 'pericia';
  const naMesa = esperando || modo.tela === 'mesa' || modo.tela === 'confirmar' || modo.tela === 'perder';
  const titulo = esperando ? TITULO[modo.acao] : falta ? 'Esconda-se' : visto ? 'Descoberto' : 'Furtividade';

  const voltar = (
    <button
      type="button"
      onClick={() => setModo(MESA)}
      className={`${micro} text-white/60 hover:text-white underline underline-offset-2`}
    >
      voltar
    </button>
  );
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
          <Resposta
            passou
            legenda={m.acao === 'distrair' ? 'um dado, seu ou do aliado' : 'ganho um dado'}
            onClick={() => setModo({ ...m, passou: true })}
          />
          <Resposta passou={false} legenda="nenhum dado novo" onClick={() => carimbar('Não deu', 'nenhum dado novo')} />
        </>
      );
    if (escolhido)
      return (
        <>
          <Dado dado={escolhido} className="is-grande" />
          <button type="button" onClick={() => guardar(escolhido)} className={ESCOLHA}>
            Fica comigo
          </button>
          <button type="button" onClick={() => carimbar('Pelo aliado', `ele recebe um d${escolhido.faces}`)} className={ESCOLHA}>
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
        {(!naMesa || esperando) && !carimbo && !(modo.tela === 'receber' && modo.rolando) && (
          <BotaoFechar
            onClick={() => {
              setModo(MESA);
              onEsperarTeste(null);
            }}
          />
        )}
      </div>

      {/* O rato se apaga do rabo ao focinho e a boca se fecha conforme os dados somem */}
      <motion.div
        className="fur-arte"
        initial={false}
        animate={{ opacity: naMesa && !carimbo ? 1 : 0.18 }}
        transition={{ duration: 0.3 }}
      >
        <SceneArt arte="furtividade" dados={cena.dados.length} falta={falta} limite={visto} />
      </motion.div>

      {/* Mesa: os dados dos dois lados e a imagem no meio, que abre as ações */}
      {naMesa && !carimbo && !falta && (
        <>
          {modo.tela !== 'perder' && !esperando && (
            <button
              type="button"
              className="fur-toque"
              onClick={() => setModo(modo.tela === 'confirmar' ? MESA : { tela: 'menu' })}
              aria-label={modo.tela === 'confirmar' ? 'Cancelar' : 'Ações de furtividade'}
              title={modo.tela === 'confirmar' ? 'Cancelar' : 'Ações de furtividade'}
            />
          )}
          {lados.map((dados, lado) => (
            <div
              key={lado}
              className={`fur-lado ${lado ? 'right-0 max-md:right-5' : 'left-0'} ${dados.length > 4 ? 'is-cheio' : ''}`}
            >
              <AnimatePresence>
                {dados.map((d, i) => (
                  <motion.button
                    key={d.id}
                    type="button"
                    disabled={esperando}
                    onClick={() => tocarDado(d)}
                    className="fur-dado-btn"
                    title={modo.tela === 'perder' ? 'Escolher este dado' : `Acharam o ${d.valor}?`}
                    aria-label={
                      modo.tela === 'perder'
                        ? `Escolher o dado ${d.valor} de d${d.faces}`
                        : `Marcar os dados com valor ${d.valor}`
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
          <div className={`fur-rodape ${micro} ${modo.tela === 'confirmar' || esperando ? 'is-teste' : ''}`}>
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
            ) : esperando ? (
              <RoleUmaPericia comum={modo.acao === 'esconder' ? 'furtividade' : 'enganação'} />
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
          <RoleUmaPericia comum="furtividade" />
          <LinkEncerrar onClick={() => setModo({ tela: 'encerrar' })} />
        </motion.div>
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

        {modo.tela === 'encerrar' && (
          <Folha key="encerrar">
            <ConfirmarEncerrar
              aviso="a cena acaba e os dados de esconderijo somem"
              onEncerrar={onEncerrar}
              onContinuar={() => setModo(MESA)}
            />
          </Folha>
        )}

        {modo.tela === 'teste' && <Folha key={`teste-${modo.rollId}`}>{telaDoTeste(modo)}</Folha>}

        {modo.tela === 'receber' && (
          <Folha key="receber">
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
                      onClick={() =>
                        setModo({ tela: 'receber', rolando: { faces: f, valor: Math.floor(Math.random() * f) + 1 } })
                      }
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
          </Folha>
        )}
      </AnimatePresence>
    </div>
  );
}
