// Frente das cartas de Energia: o poder é jogado na própria carta, como nas dos outros elementos.
// Regra em utils/energia; o texto completo continua no verso.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RotateCcw, X } from 'lucide-react';
import FrenteCarta from '@/components/FrenteCarta';
import DueloEnergia, { DUELO, TOMOU_MS } from '@/components/DueloEnergia';
import DadoCarta from '@/components/DadoCarta';
import { useDepoisDoGolpe } from '@/components/EfeitoDaArte';
import RaioEnergia, { RAIO_CAIU_MS } from '@/components/RaioEnergia';
import { Botao, DadosDoTeste, type DadoAlvo, type Frente, type TesteNaMesa } from '@/components/PecasPoder';
import {
  CUSTO_DESAFIO, CUSTO_EMPILHAR, DADOS_DO_GOLPE, FORMATOS_DA_TORRE, NUMERO_INICIAL, aguentou, derrubar, desfazerDuelo, empilhar, podemSair,
  porBase, reerguer, terminarDuelo, type EnergiaState,
} from '@/utils/energia';
import './poderes.css';

/** Raio: a cor dos dados de Energia. */
export const COR_ENERGIA = '#c45cff';

export interface EnergiaNaFicha {
  estado: EnergiaState;
  pd: number;
  /** O teste parado na tela (null = nenhum). */
  teste: TesteNaMesa | null;
  onChange: (update: (e: EnergiaState) => EnergiaState) => void;
  /** Gasta PD; false se não houver o bastante. */
  onGastar: (pd: number) => boolean;
  onDevolver: (pd: number) => void;
  /** Troca um dado do teste pelo número da sorte. */
  onTrocarNumero: (alvo: DadoAlvo, valor: number, faces: number) => void;
}

type Props = Frente & { energia: EnergiaNaFicha };

export default function CartaEnergia({ poder, ...props }: Props & { poder: string }) {
  switch (poder) {
    case 'energia.afortunado':
      return <Afortunado {...props} />;
    case 'energia.sorte':
      return <GolpeDeSorte {...props} />;
    case 'energia.numero':
      return <NumeroDaSorte {...props} />;
    default:
      return <Causalidade {...props} />;
  }
}

// ---------- Afortunado ----------

/** As quedas do raio dão o ritmo; "Pô" cai junto com a última. */
const CONTAGEM = [{ em: 0, diz: 'Jo' }, { em: RAIO_CAIU_MS / 2, diz: 'Ken' }, { em: RAIO_CAIU_MS, diz: 'Pô' }];
/** Quanto dura a contagem, com a imagem já de volta do raio. */
const FIM_MS = RAIO_CAIU_MS + 750;

function Afortunado({ energia, ...frente }: Props) {
  const { duelo, azar } = energia.estado;
  const [vez, setVez] = useState(0);
  const [batida, setBatida] = useState(0);
  const acabou = useDepoisDoGolpe(vez, FIM_MS);
  const contando = vez > 0 && !acabou;

  useEffect(() => {
    if (!vez) return;
    const ts = CONTAGEM.map(({ em }, i) => window.setTimeout(() => {
      setBatida(i);
      navigator.vibrate?.(i === 2 ? 45 : 15);
    }, em));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [vez]);

  const contar = () => {
    setBatida(0);
    setVez((n) => n + 1);
  };
  const desafiar = () => {
    if (!energia.onGastar(CUSTO_DESAFIO)) return;
    energia.onChange((e) => ({ ...e, duelo: 'valendo' }));
    contar();
  };
  // quantas vezes alguém tomou a carta
  const [tomada, setTomada] = useState(0);
  const tomou = useDepoisDoGolpe(tomada, TOMOU_MS);
  const assentou = useDepoisDoGolpe(tomada, 5000);
  const terminar = (resultado: 'venceu' | 'perdeu') => {
    setTomada((n) => n + 1);
    navigator.vibrate?.([30, 60, 90]);
    energia.onChange((e) => terminarDuelo(e, resultado));
  };

  const semPd = energia.pd < CUSTO_DESAFIO;
  const cobrando = duelo === 'perdeu' && azar;
  const partida = duelo === 'valendo' && !contando;
  const metades = partida ? DUELO.partido : duelo === 'venceu' ? DUELO.eu : cobrando ? DUELO.ele : DUELO.fechado;
  const palavra = (tomou || !tomada) && (duelo === 'venceu' ? 'Venceu' : cobrando ? 'Azar' : null);

  return (
    <FrenteCarta
      {...frente}
      elemento="energia"
      dormente={!contando && duelo !== 'valendo' && !cobrando && !(duelo === 'venceu' && tomada > 0 && !assentou)}
      tinta={
        <>
          <RaioEnergia arte={frente.arte} tinta={0} golpe={vez} centro={[0.5, 0.4]} />
          <DueloEnergia arte={frente.arte} tinta={metades} golpe={tomada} centro={[0.5, 0.34]} />
        </>
      }
      etiqueta={contando ? 'Valendo' : duelo === 'valendo' ? 'Toque no resultado' : duelo === 'venceu' ? 'Você venceu' : duelo ? 'Você perdeu' : 'Uma vez por cena'}
      acao={
        contando ? (
          <div className="energia-conta" aria-live="assertive">
            {CONTAGEM.slice(0, batida + 1).map(({ diz }) => <span key={diz}>{diz}</span>)}
          </div>
        ) : duelo === 'valendo' ? (
          <div className="flex">
            <Botao onClick={contar} title="Joga de novo, sem gastar outro PD">Empate</Botao>
          </div>
        ) : duelo ? (
          <p className="font-mono text-[11px] leading-snug text-white/90">
            {duelo === 'venceu'
              ? 'O maior dado dele fica igual ao menor.'
              : azar
                ? 'No seu próximo teste, o maior dado cai para o menor.'
                : 'O azar já cobrou. Volta na próxima cena.'}
          </p>
        ) : (
          <div className="flex">
            <Botao onClick={desafiar} disabled={semPd} title={semPd ? 'Falta 1 PD' : 'Conta "Jo, ken, pô": joguem com as mãos'}>Desafiar: {CUSTO_DESAFIO} PD</Botao>
          </div>
        )
      }
    >
      {/* cada metade da carta é um botão: toque no resultado */}
      {partida && (
        <>
          <button type="button" className="duelo-lado" data-lado="venci" onClick={() => terminar('venceu')} aria-label="Venci"><span>Venci</span></button>
          <button type="button" className="duelo-lado" data-lado="perdi" onClick={() => terminar('perdeu')} aria-label="Perdi"><span>Perdi</span></button>
        </>
      )}
      {palavra && <div className="duelo-palavra" data-azar={cobrando || undefined} aria-hidden>{palavra}</div>}
      {!contando && (duelo === 'valendo' || duelo === 'venceu' || cobrando) && (
        <button
          type="button"
          className="carta-fechar"
          onClick={() => {
            energia.onDevolver(CUSTO_DESAFIO);
            energia.onChange(desfazerDuelo);
          }}
          aria-label="Desfazer: devolve o PD e o uso da cena"
          title="Desfazer: devolve o PD e o uso da cena"
        >
          <X size={15} />
        </button>
      )}
    </FrenteCarta>
  );
}

// ---------- Golpe de sorte ----------

function GolpeDeSorte({ energia, ...frente }: Props) {
  const { teste } = energia;
  const cheios = teste?.noMaximo ?? [];
  const bateu = cheios.length >= DADOS_DO_GOLPE;
  // o raio cai sozinho quando os dois dados param no máximo
  const [vez, setVez] = useState(0);
  const antes = useRef(bateu);
  useEffect(() => {
    if (bateu && !antes.current) setVez((n) => n + 1);
    antes.current = bateu;
  }, [bateu]);
  const caiu = useDepoisDoGolpe(vez, RAIO_CAIU_MS);
  const mostra = bateu && (caiu || !vez);
  // um dado no máximo já fica na carta, esperando o outro
  const dados = teste?.dados.filter((d) => cheios.includes(d.alvo)).slice(0, 2) ?? [];

  return (
    <FrenteCarta
      {...frente}
      elemento="energia"
      dormente={!cheios.length}
      tinta={<RaioEnergia arte={frente.arte} tinta={bateu ? 0.8 : cheios.length ? 0.35 : 0} golpe={vez} centro={[0.46, 0.4]} />}
      etiqueta={mostra ? 'Dois no máximo' : cheios.length === 1 ? 'Faltou um' : 'Dois dados no máximo'}
      acao={mostra ? <div className="energia-conta is-critico"><span>Crítico!</span></div> : <div className="h-1" />}
    >
      {(mostra || cheios.length === 1) && dados.map((d, i) => (
        <div key={d.alvo} className="carta-dado da-sorte" data-lado={i ? 'direita' : 'esquerda'} role="img" aria-label={`${d.valor} no d${d.faces}`}>
          <DadoCarta faces={d.faces} valor={d.valor} cor={COR_ENERGIA} />
        </div>
      ))}
    </FrenteCarta>
  );
}

// ---------- Número da sorte ----------

function NumeroDaSorte({ energia, ...frente }: Props) {
  const { estado, teste } = energia;
  const { numero } = estado;
  const trocou = !!teste && estado.trocouNoTeste === teste.id;
  const [vez, setVez] = useState(0);
  const caiu = useDepoisDoGolpe(vez, RAIO_CAIU_MS);
  const contando = vez > 0 && !caiu;

  return (
    <FrenteCarta
      {...frente}
      elemento="energia"
      dormente={!teste && !contando}
      tinta={<RaioEnergia arte={frente.arte} tinta={teste && !trocou ? 0.35 : 0} golpe={vez} centro={[0.415, 0.34]} />}
      etiqueta={trocou || contando ? 'Trocado neste teste' : teste ? `Trocar qual pelo ${numero}?` : 'Espera um teste'}
      acao={
        <div className={`flex items-center gap-1 ${teste && !trocou && !contando ? 'h-11' : 'h-1'}`}>
          {teste && !trocou && !contando && (
            <DadosDoTeste
              teste={teste}
              cor={COR_ENERGIA}
              rotulo={(d) => `Trocar o ${d.valor} do d${d.faces} pelo ${numero}; o seu número vira ${d.valor}`}
              onEscolher={(d) => {
                setVez((n) => n + 1);
                energia.onTrocarNumero(d.alvo, d.valor, d.faces);
              }}
            />
          )}
        </div>
      }
    >
      {/* o número mora na tela da TV */}
      {!contando && <div key={numero} className="energia-tv" role="img" aria-label={`Seu número da sorte: ${numero}`}>{numero}</div>}
      {numero !== NUMERO_INICIAL && !contando && (
        <button
          type="button"
          className="carta-fechar"
          onClick={() => energia.onChange((e) => ({ ...e, numero: NUMERO_INICIAL }))}
          aria-label={`Sessão nova: volta para o ${NUMERO_INICIAL}`}
          title={`Sessão nova: volta para o ${NUMERO_INICIAL}`}
        >
          <RotateCcw size={14} />
        </button>
      )}
    </FrenteCarta>
  );
}

// ---------- Causalidade fortuita ----------

/** A roleta corre por este tempo antes de o raio começar, e para junto com ele. */
const GIRO_ANTES_MS = 900;
const GIRO_MS = GIRO_ANTES_MS + RAIO_CAIU_MS;
const GIRO_PASSOS = 17;
/** Quando a roleta pula para o n-ésimo formato: rápida no começo, arrastada no fim. */
const quandoPula = (n: number) => GIRO_MS * (n / GIRO_PASSOS) ** 1.7;
/** Cada dado fica um pouco fora do lugar: a torre é precária. */
const TORTO = [0, 5, -4, 6, -6, 4];
const GIRADO = [0, -5, 6, -7, 8, -6];
/** Altura da carta reservada à torre, em rem. */
const ALTURA = 9.6;

function Causalidade({ energia, ...frente }: Props) {
  const { torre, empilhando, caiu, falhaCritica } = energia.estado;
  const [vez, setVez] = useState(0);
  // o formato aceso na roleta (null = parada)
  const [aceso, setAceso] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const girando = aceso !== null;
  const livres = podemSair(torre);
  const semPd = energia.pd < CUSTO_EMPILHAR;

  const girar = () => {
    if (girando || !livres.length || !energia.onGastar(CUSTO_EMPILHAR)) return;
    const saiu = livres[Math.floor(Math.random() * livres.length)];
    // o resultado já fica na ficha; a roleta só decide quando mostrar
    energia.onChange((e) => empilhar(e, saiu));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fim = FORMATOS_DA_TORRE.indexOf(saiu);
    const total = FORMATOS_DA_TORRE.length;
    const em = (n: number) => FORMATOS_DA_TORRE[(((fim - (GIRO_PASSOS - n)) % total) + total) % total];
    setAceso(em(0));
    timers.current = [
      ...Array.from({ length: GIRO_PASSOS }, (_, i) => window.setTimeout(() => {
        setAceso(em(i + 1));
        navigator.vibrate?.(i === GIRO_PASSOS - 1 ? 45 : 6);
      }, quandoPula(i + 1))),
      window.setTimeout(() => setVez((n) => n + 1), GIRO_ANTES_MS),
      window.setTimeout(() => setAceso(null), GIRO_MS + 350),
    ];
  };

  const novo = girando ? null : empilhando;
  const pilha = novo ? [...torre, novo] : torre;
  const passo = Math.min(2.7, ALTURA / Math.max(pilha.length, 1));
  const completa = !livres.length;

  return (
    <FrenteCarta
      {...frente}
      elemento="energia"
      dormente={!torre.length || !!caiu}
      tinta={<RaioEnergia arte={frente.arte} tinta={torre.length && !caiu ? 0.2 + torre.length * 0.1 : 0} golpe={vez} centro={[0.36, 0.3]} />}
      etiqueta={
        caiu ? 'A torre caiu' : girando ? 'O acaso escolhe' : novo ? `Empilhe o d${novo}` : completa ? 'Torre completa' : torre.length ? 'Falhou? Desafie a sorte' : 'Uma vez por cena'
      }
      acao={
        caiu ? (
          <p className="font-mono text-[11px] leading-snug text-white/90">
            {caiu === 'desafio' ? 'A falha é crítica, e você paga todos os custos.' : falhaCritica ? 'Seu próximo teste é uma falha crítica.' : 'A sorte já cobrou. Volta na próxima cena.'}
          </p>
        ) : girando ? (
          <div className="torre-roleta" aria-hidden>
            {FORMATOS_DA_TORRE.map((f) => <span key={f} data-aceso={aceso === f || undefined} data-usado={torre.includes(f) || undefined}>d{f}</span>)}
          </div>
        ) : !torre.length ? (
          <div className="flex">
            <Botao onClick={() => energia.onChange(porBase)} title="Ponha um d6 na mesa: é a base da torre">Pôr a base</Botao>
          </div>
        ) : (
          <div className="flex gap-1.5">
            {novo ? (
              <Botao cheio onClick={() => energia.onChange(aguentou)} title="A torre ficou de pé: você não paga pela falha">Aguentou</Botao>
            ) : !completa && (
              <Botao onClick={girar} disabled={semPd} title={semPd ? 'Falta 1 PD' : 'Gira o próximo dado da torre'}>Girar: {CUSTO_EMPILHAR} PD</Botao>
            )}
            <Botao
              onClick={() => {
                navigator.vibrate?.([20, 30, 20, 30, 70]);
                energia.onChange(derrubar);
              }}
              title={novo ? 'Caiu ao empilhar' : 'Derrubou sem querer'}
            >
              Caiu
            </Botao>
          </div>
        )
      }
    >
      {pilha.length > 0 && (
        <div
          className="torre"
          data-caiu={caiu ? '' : undefined}
          style={{ '--bambo': `${pilha.length * 0.45}deg` } as CSSProperties}
          role="img"
          aria-label={`Torre, da base ao topo: ${torre.map((f) => `d${f}`).join(', ')}`}
        >
          {pilha.map((f, i) => (
            <span
              key={f}
              className="torre-dado"
              data-novo={(novo === f && !caiu) || undefined}
              style={{
                '--y': `${-i * passo}rem`,
                '--x': `${TORTO[i]}px`,
                '--r': `${GIRADO[i]}deg`,
                '--chao-x': `${[-1.9, 4.6, 0.4, 6.4, 2.6, -0.6][i]}rem`,
                '--chao-y': `${[0, 0.2, -0.5, -0.3, 0.3, -1.3][i]}rem`,
                '--chao-r': `${[-24, 118, -80, 205, 64, -150][i]}deg`,
                '--espera': `${(pilha.length - 1 - i) * 45}ms`,
                '--tamanho': `${Math.min(3.8, passo * 1.95)}rem`,
                zIndex: i,
              } as CSSProperties}
            >
              <DadoCarta faces={f} valor={`d${f}`} cor={novo === f ? '#ff7be5' : COR_ENERGIA} />
            </span>
          ))}
        </div>
      )}
      {caiu && (caiu === 'desafio' || falhaCritica) && (
        <button type="button" className="carta-fechar" onClick={() => energia.onChange(reerguer)} aria-label="Desfazer: a torre volta como estava" title="Desfazer: a torre volta como estava">
          <X size={15} />
        </button>
      )}
    </FrenteCarta>
  );
}
