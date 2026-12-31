import type { Visto } from '@/utils/conhecimento';
import { useState, useEffect, useRef } from 'react';
import anime from 'animejs';
import { AnimatePresence, motion } from 'framer-motion';
import { aplicarPassos, PERICIA_DICE, SEM_PASSOS, type PassosTeste } from '@/utils/dice';
import { dadosPermitidos } from '@/utils/nivel';
import type { PeritoEfeito } from '@/utils/vocacoes';
import { findPericiaDefinition, findPericiaField, type PericiaAttribute } from '@/data/pericias';
import RelationsSection from './RelationsSection';
import { ARTE_RELACOES, mascara } from './RelationsArt';
import type { Relacao } from '@/utils/relacoes';
import { faltaTeste, type Cena, type ResultadoTeste } from '@/utils/cena';
import StealthPanel from './StealthPanel';
import ChasePanel from './ChasePanel';
import { useAvanco, type RolarOpcoes } from './useAvanco';
import { periciaGasta } from '@/utils/perseguicao';
import { Minus, Plus } from 'lucide-react';
import type { PericiaNoLevel } from '@/components/levelup/useLevelUp';

type AttributeKey = PericiaAttribute;

interface Pericia {
  id: string;
  name: string;
  training: number; // faces do dado da perícia (4 = destreinado … 12)
  field?: string; // Aptidão / Ofício: campo escolhido
}

interface PericiasProps {
  /** Criação e level up: as linhas trocam o Rolar pelos pontos a distribuir. */
  nivel?: {
    info: (id: string) => PericiaNoLevel | null;
    tocar: (id: string, sentido: 1 | -1) => void;
    /** Escolha da perícia do Perito: sem dado, só a marca. */
    soMarcar: boolean;
  } | null;
  /** Já com o dado do Perito aplicado. */
  pericias: Pericia[];
  dadoMax: number; // limite do patamar
  perito: PeritoEfeito | null;
  onSetTraining: (id: string, training: number) => void;
  onSetField: (id: string, field: string | undefined) => void;
  onRollPericia: (id: string, attribute: AttributeKey, bonusDiceSides?: number[], passos?: PassosTeste) => void;
  relacoes: Relacao[];
  onRelacoesChange: (update: (relacoes: Relacao[]) => Relacao[]) => void;
  cena: Cena | null;
  /** Dados dos atributos com os aumentos da cena (o do Físico dá o fôlego da perseguição). */
  atributos: Record<AttributeKey, number>;
  /** Precognição: o dado de atributo já visto, que o próximo teste com ele usa. */
  visto?: Visto | null;
  ultimoTeste: ResultadoTeste | null;
  onCenaChange: (update: (cena: Cena) => Cena) => void;
  /** Rola a perícia com o atributo-base e devolve o id do teste. */
  onRolarTeste: (periciaId: string, opcoes?: RolarOpcoes) => number;
  onDano: (pv: number) => void;
  onEncerrarCena: () => void;
}

const ATTRIBUTE_OPTIONS: Array<{ value: AttributeKey; label: string; short: string }> = [
  { value: 'físico', label: 'Físico', short: 'FÍS' },
  { value: 'mental', label: 'Mente', short: 'MEN' },
  { value: 'emoção', label: 'Emoção', short: 'EMO' },
];

// Menu de rolagem aberto: atributo e dados extras escolhidos antes de rolar
interface TesteDaCena {
  usada: boolean;
  rolar: (atributo: AttributeKey, extras: number[], passos: PassosTeste) => void;
}

interface PendingPericiaRoll {
  periciaId: string;
  bonusDice: number[];
  passos: PassosTeste;
}

const BONUS_DICE = [4, 6, 8, 10, 12] as const;
const MAX_BONUS_DICE = 4;

/** Menos e mais de um passo; param quando nenhum dado teria para onde ir. */
function AjustePasso({
  nome,
  texto,
  passos,
  dados,
  aplicar,
  onMudar,
}: {
  nome: string;
  /** Entre os botões: o dado da perícia como fica, ou quantos passos no atributo. */
  texto: string;
  passos: number;
  dados: number[];
  aplicar: (die: number, passos: number) => number;
  onMudar: (passos: number) => void;
}) {
  const muda = (n: number) => dados.some((die) => aplicar(die, n) !== aplicar(die, passos));
  const botao = (sentido: 1 | -1) => (
    <button
      type="button"
      onClick={() => onMudar(passos + sentido)}
      disabled={!muda(passos + sentido)}
      aria-label={`${sentido > 0 ? 'Subir' : 'Descer'} um passo: ${nome}`}
      title={`${sentido > 0 ? 'Subir' : 'Descer'} um passo no dado de ${nome}, só neste teste`}
      className="flex h-full w-4.5 @max-[340px]:w-8 items-center justify-center text-primary transition-colors hover:bg-primary/20 disabled:opacity-30 disabled:pointer-events-none"
    >
      {sentido > 0 ? <Plus size={12} /> : <Minus size={12} />}
    </button>
  );
  return (
    <div className="flex h-6 items-center border border-primary/50 @max-[340px]:h-8 @max-[340px]:flex-1">
      {botao(-1)}
      <span
        className={`flex h-full w-12 @max-[340px]:flex-1 items-center justify-center whitespace-nowrap font-mono text-[11px] font-bold ${
          passos ? 'bg-primary text-black' : 'text-primary'
        }`}
      >
        {texto}
      </span>
      {botao(1)}
    </div>
  );
}

/** Linha durante a criação e o level up: tocar põe um ponto; o menos tira. */
function PericiaNivelRow({
  pericia,
  info,
  soMarcar,
  onTocar,
}: {
  pericia: Pericia;
  info: PericiaNoLevel;
  soMarcar: boolean;
  onTocar: (sentido: 1 | -1) => void;
}) {
  const nome = findPericiaDefinition(pericia.id)?.name ?? pericia.name;
  const marcada = info.pontos > 0;
  return (
    <div
      data-pericia-id={pericia.id}
      className={`flex h-8 items-center gap-2 px-1 transition-colors ${marcada ? 'lvl-mudou bg-primary/20' : ''} ${
        marcada || info.cabe ? '' : 'opacity-35'
      }`}
    >
      <button
        type="button"
        disabled={!info.cabe}
        onClick={() => onTocar(1)}
        aria-label={soMarcar ? `Escolher ${nome}` : `Aumentar ${nome}, d${pericia.training}`}
        className={`group flex h-full min-w-0 flex-1 items-center gap-2 px-1 text-left ${marcada ? 'text-white' : 'text-primary enabled:hover:text-white'}`}
      >
        <span className="min-w-0 flex-1 truncate font-display text-base uppercase">{nome}</span>
        <span className="shrink-0 font-mono text-sm font-bold">
          {soMarcar ? (
            marcada && 'perito'
          ) : marcada ? (
            <>
              <span className="opacity-60">d{info.antes}</span> → d{pericia.training}
            </>
          ) : (
            `d${pericia.training}`
          )}
        </span>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center border border-primary transition-colors ${
            info.cabe ? 'text-primary group-hover:bg-primary group-hover:text-black' : 'invisible'
          }`}
          aria-hidden
        >
          <Plus size={14} />
        </span>
      </button>
      <button
        type="button"
        onClick={() => onTocar(-1)}
        aria-label={`Tirar ponto de ${nome}`}
        className={`flex h-6 w-6 shrink-0 items-center justify-center bg-primary text-black hover:bg-white transition-colors ${marcada ? '' : 'invisible'}`}
      >
        <Minus size={14} />
      </button>
    </div>
  );
}

function PericiaRow({
  pericia,
  atributos,
  visto,
  dadoMax,
  perito,
  pendingRoll,
  setPendingRoll,
  isAffected,
  compacta,
  menuAcima,
  menuADireita,
  pedido,
  onSetTraining,
  onSetField,
  onRollPericia,
}: {
  pericia: Pericia;
  atributos: Record<AttributeKey, number>;
  visto?: Visto | null;
  dadoMax: number;
  /** Esta é a perícia do Perito: o dado vem da vocação e não se escolhe aqui. */
  perito: PeritoEfeito | null;
  pendingRoll: PendingPericiaRoll | null;
  setPendingRoll: React.Dispatch<React.SetStateAction<PendingPericiaRoll | null>>;
  isAffected: boolean;
  compacta: boolean; // com a cena ao lado, a coluna fica estreita também nas telas largas
  /** Com a cena ao lado, o menu de rolagem abre por cima da lista (para cima nas últimas), sem mudar a altura do quadro. */
  menuAcima: boolean;
  /** Ele é mais largo que a coluna: na segunda, cresce para a esquerda. */
  menuADireita: boolean;
  /** Teste pedido pela cena ao lado (esconder-se, distrair, avançar): a perícia rolada conta como ele. */
  pedido: TesteDaCena | null;
  onSetTraining: (id: string, training: number) => void;
  onSetField: (id: string, field: string | undefined) => void;
  onRollPericia: (id: string, attribute: AttributeKey, bonusDiceSides?: number[], passos?: PassosTeste) => void;
}) {
  const definition = findPericiaDefinition(pericia.id);
  const baseAttribute = definition?.attribute ?? 'físico';
  const baseOption = ATTRIBUTE_OPTIONS.find((o) => o.value === baseAttribute)!;
  const isRollMenuActive = pendingRoll?.periciaId === pericia.id;
  const untrained = pericia.training <= 4;
  const field = findPericiaField(definition, pericia.field);

  return (
    <div
      data-pericia-id={pericia.id}
      title={field ? `${definition?.description} ${field.name}: ${field.description}` : definition?.description}
      className={`group px-1 py-0.5 ${compacta ? '' : 'space-y-1'} flex-shrink-0 relative transition-colors ${
        isAffected
          ? `fear-affected-skill shadow-[0_0_10px_rgba(168,85,247,0.3)] ${
              isRollMenuActive ? 'bg-purple-500' : 'bg-purple-950/20 hover:bg-purple-900/40'
            }`
          : isRollMenuActive
            ? 'bg-primary'
            : 'hover:bg-primary'
      }`}
    >
      <div className="flex items-center gap-2 lg:gap-1.5 relative z-10">
        <div
          className={`flex-1 min-w-0 flex items-center gap-1.5 px-1 h-7 transition-colors duration-200 ${
            isRollMenuActive ? 'text-black' : 'text-primary group-hover:text-black'
          } ${untrained && !isRollMenuActive ? 'opacity-60 group-hover:opacity-100' : ''}`}
        >
          {definition?.fields ? (
            <>
              {/* Aptidão/Ofício: o personagem escolhe UM campo */}
              <span className={`font-display text-base uppercase flex-shrink-0 lg:text-sm ${compacta ? '' : 'xl:text-base'}`} title={definition.name}>
                {/* nas duas colunas estreitas (lg) o nome vira sigla para sobrar espaço ao campo */}
                <span className={`lg:hidden ${compacta ? '' : 'xl:inline'}`}>{definition.name}</span>
                <span className={`hidden lg:inline ${compacta ? '' : 'xl:hidden'}`}>{definition.name.slice(0, 3)}.</span>
              </span>
              <select
                value={pericia.field ?? ''}
                onChange={(e) => onSetField(pericia.id, e.target.value || undefined)}
                aria-label={`Campo de ${definition.name}`}
                className="min-w-0 flex-1 bg-transparent font-mono text-xs lg:text-[11px] xl:text-xs uppercase outline-none cursor-pointer"
              >
                <option value="" className="bg-black text-primary">— campo —</option>
                {definition.fields.map((f) => (
                  <option key={f.id} value={f.id} className="bg-black text-primary">
                    {f.name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className={`font-display text-base uppercase truncate lg:text-sm ${compacta ? '' : 'xl:text-base'}`} title={pericia.name}>
              {pericia.name}
            </span>
          )}
          <span
            className={`ml-auto text-[10px] font-mono font-bold tracking-wider flex-shrink-0 lg:hidden ${compacta ? '' : 'xl:inline'}`}
            title={`Atributo-base: ${baseOption.label}`}
          >
            {baseOption.short}
          </span>
        </div>

        <div
          className={`w-14 sm:w-16 lg:w-12 flex-shrink-0 text-sm sm:text-base lg:text-sm h-7 transition-colors duration-200 relative overflow-hidden ${
            isRollMenuActive ? 'text-black' : 'text-primary group-hover:text-black'
          }`}
        >
          <select
            value={pericia.training}
            onChange={(e) => onSetTraining(pericia.id, Number(e.target.value))}
            disabled={!!perito}
            title={perito ? 'Dado da vocação Perito, conforme o patamar' : undefined}
            aria-label={`Treino de ${pericia.name}`}
            className={`w-full bg-transparent h-full outline-none ${perito ? 'appearance-none font-bold' : ''}`}
          >
            {/* d4 = sem treino (o nome da perícia fica apagado) */}
            {dadosPermitidos(PERICIA_DICE, dadoMax, pericia.training).map((die) => (
              <option key={die} value={die} className="bg-black text-primary">
                {`1d${die}${perito?.bonus ? `+${perito.bonus}` : ''}`}
              </option>
            ))}
          </select>
        </div>

        <button
          disabled={pedido?.usada}
          title={pedido ? (pedido.usada ? 'Já usada para avançar nesta cena' : `Fazer o teste com ${pericia.name}`) : undefined}
          onClick={() =>
            setPendingRoll((prev) => (prev?.periciaId === pericia.id ? null : { periciaId: pericia.id, bonusDice: [], passos: SEM_PASSOS }))
          }
          className={`${pedido && !pedido.usada ? 'per-rola' : ''} disabled:opacity-25 disabled:pointer-events-none w-16 sm:w-20 lg:w-14 flex-shrink-0 h-7 font-bold uppercase text-sm sm:text-base lg:text-sm border-2 transition-all ${
            isRollMenuActive
              ? 'bg-black text-primary border-black hover:bg-black hover:text-primary'
              : 'bg-primary text-black border-primary group-hover:bg-black group-hover:text-primary group-hover:border-black hover:bg-black hover:text-primary'
          }`}
        >
          Rolar
        </button>
      </div>

      {isRollMenuActive && (
        <div
          className={
            compacta
              ? `absolute inset-x-0 lg:w-[380px] ${menuADireita ? 'lg:left-auto' : 'lg:right-auto'} z-40 m-0! p-2 space-y-2 bg-black border-2 border-primary shadow-[0_0_24px_#000] ${menuAcima ? 'bottom-full' : 'top-full'}`
              : 'p-2 space-y-2 bg-black/80'
          }
        >
          {/* Tudo em uma linha: os dados extras (cada clique soma um, marcado no próprio botão) e os passos.
              Apertando, somem o "+" e o rótulo "Passo"; só abaixo de 340px (celular) vira duas linhas cheias. */}
          <div className="@container">
            <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1.5">
              <div className="flex items-center gap-0.5 @max-[340px]:w-full">
                {pendingRoll.bonusDice.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setPendingRoll((prev) => prev && { ...prev, bonusDice: [] })}
                    title="Tirar os dados extras"
                    className="h-6 w-10 text-left text-[10px] font-mono uppercase text-primary underline underline-offset-2 hover:text-white"
                  >
                    Limpar
                  </button>
                ) : (
                  <span className="w-10 text-[10px] font-mono uppercase text-primary/70">Extra</span>
                )}
                {BONUS_DICE.map((sides) => {
                  const quantos = pendingRoll.bonusDice.filter((d) => d === sides).length;
                  const cheio = pendingRoll.bonusDice.length >= MAX_BONUS_DICE;
                  return (
                    <button
                      key={sides}
                      type="button"
                      onClick={() => setPendingRoll((prev) => prev && { ...prev, bonusDice: [...prev.bonusDice, sides] })}
                      disabled={cheio}
                      title={cheio ? `Limite de ${MAX_BONUS_DICE} dados extras` : `Somar 1d${sides} ao teste`}
                      className={`h-6 px-0.5 @max-[340px]:h-8 @max-[340px]:flex-1 @min-[430px]:px-1 text-[11px] font-mono font-bold border transition-colors disabled:cursor-not-allowed ${
                        quantos
                          ? 'border-primary bg-primary text-black'
                          : 'border-primary/50 text-primary hover:bg-primary/20 disabled:opacity-30'
                      }`}
                    >
                      <span className="@min-[340px]:@max-[430px]:hidden">+</span>
                      {quantos > 1 && quantos}d{sides}
                    </button>
                  );
                })}
              </div>
              {/* Passo só deste teste: o dado da perícia e o do atributo, sem mexer na ficha */}
              <div className="flex items-center gap-1 @max-[340px]:w-full" role="group" aria-label="Passos deste teste">
                <span className="w-10 text-[10px] font-mono uppercase text-primary/70 @min-[340px]:w-auto @min-[340px]:@max-[395px]:hidden">Passo</span>
                <AjustePasso
                  nome="perícia"
                  texto={`Per d${aplicarPassos(6, pericia.training, pendingRoll.passos).pericia}`}
                  passos={pendingRoll.passos.pericia}
                  dados={[pericia.training]}
                  aplicar={(die, n) => aplicarPassos(6, die, { atributo: 0, pericia: n }).pericia}
                  onMudar={(n) => setPendingRoll((prev) => prev && { ...prev, passos: { ...prev.passos, pericia: n } })}
                />
                <AjustePasso
                  nome="atributo"
                  texto={`Atr ${pendingRoll.passos.atributo > 0 ? '+' : ''}${pendingRoll.passos.atributo}`.replace('-', '−')}
                  passos={pendingRoll.passos.atributo}
                  dados={Object.values(atributos)}
                  aplicar={(die, n) => aplicarPassos(die, 6, { atributo: n, pericia: 0 }).atributo}
                  onMudar={(n) => setPendingRoll((prev) => prev && { ...prev, passos: { ...prev.passos, atributo: n } })}
                />
              </div>
            </div>
          </div>
          {/* Atributo-base primeiro e destacado; o mestre pode pedir outro */}
          <div className="grid grid-cols-3 gap-2">
            {[baseOption, ...ATTRIBUTE_OPTIONS.filter((o) => o.value !== baseAttribute)].map((option) => {
              const isBase = option.value === baseAttribute;
              return (
                <button
                  key={option.value}
                  onClick={() => {
                    if (pedido) pedido.rolar(option.value, pendingRoll.bonusDice, pendingRoll.passos);
                    else onRollPericia(pericia.id, option.value, pendingRoll.bonusDice, pendingRoll.passos);
                    setPendingRoll(null);
                  }}
                  title={isBase ? 'Atributo-base da perícia' : 'Outro atributo (se o mestre pedir)'}
                  className={`h-8 whitespace-nowrap uppercase font-bold border transition-all ${compacta ? 'px-1 text-xs tracking-tight' : 'px-2 text-sm'} ${
                    isBase
                      ? 'bg-primary text-black border-primary hover:bg-black hover:text-primary'
                      : 'bg-black text-primary/70 border-primary/50 hover:bg-primary hover:text-black'
                  }`}
                >
                  {option.label}{' '}
                  <span className="font-mono text-xs normal-case">
                    {visto?.atributo === option.value ? `= ${visto.valor}` : `d${aplicarPassos(atributos[option.value], pericia.training, pendingRoll.passos).atributo}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Pericias({
  nivel,
  pericias,
  dadoMax,
  perito,
  onSetTraining,
  onSetField,
  onRollPericia,
  relacoes,
  onRelacoesChange,
  cena,
  atributos,
  visto,
  ultimoTeste,
  onCenaChange,
  onRolarTeste,
  onDano,
  onEncerrarCena,
}: PericiasProps) {
  const [pendingRoll, setPendingRoll] = useState<PendingPericiaRoll | null>(null);
  // As relações abrem no mesmo quadro, como outra aba (só pelo botão no fim da lista e pelo voltar)
  const [vista, setVista] = useState<'pericias' | 'relacoes'>('pericias');
  const dadosGuardados = relacoes.filter((r) => r.dadoPendente).map((r) => `+d${r.dadoPendente}`);

  const abrirRelacoes = () => {
    setPendingRoll(null);
    setVista('relacoes');
    // no celular o botão fica no fim da lista: sobe até o topo do quadro, onde as relações aparecem
    const card = containerRef.current;
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  // distribuindo pontos: a lista precisa estar à vista, sem menu de rolagem aberto
  const distribuindo = !!nivel;
  useEffect(() => {
    if (!distribuindo) return;
    setPendingRoll(null);
    setVista('pericias');
  }, [distribuindo]);

  const half = Math.ceil(pericias.length / 2);
  const columns = [pericias.slice(0, half), pericias.slice(half)];
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (anime as any).speed = 0.38;

    const createParticle = (el: HTMLElement) => {
      const particle = document.createElement('div');
      particle.className = 'absolute w-1 h-1 rounded-full pointer-events-none z-10';

      const border = Math.floor(Math.random() * 4);
      let startX = 0;
      let startY = 0;
      let angle = 0;

      if (border === 0) {
        startX = Math.random() * 100;
        startY = 0;
        angle = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3);
      } else if (border === 1) {
        startX = 100;
        startY = Math.random() * 100;
        angle = (Math.random() - 0.5) * (Math.PI / 3);
      } else if (border === 2) {
        startX = Math.random() * 100;
        startY = 100;
        angle = Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3);
      } else {
        startX = 0;
        startY = Math.random() * 100;
        angle = Math.PI + (Math.random() - 0.5) * (Math.PI / 3);
      }

      particle.style.left = `calc(${startX}% - 2px)`;
      particle.style.top = `calc(${startY}% - 2px)`;

      const colors = ['#c084fc', '#a855f7', '#d946ef', '#e879f9', '#818cf8', '#a78bfa'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      particle.style.backgroundColor = randomColor;

      el.appendChild(particle);

      const distance = 15 + Math.random() * 25;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance;

      anime({
        targets: particle,
        translateX: tx,
        translateY: ty,
        opacity: [0.95, 0],
        scale: [Math.random() * 0.6 + 0.6, Math.random() * 2.0 + 1.0],
        duration: 700 + Math.random() * 800,
        easing: 'easeOutQuad',
        complete: () => {
          if (particle.parentNode) {
            particle.parentNode.removeChild(particle);
          }
        },
      });
    };

    const interval = setInterval(() => {
      if (!containerRef.current) return;
      const elements = containerRef.current.querySelectorAll('.fear-affected-skill');
      elements.forEach((el) => {
        createParticle(el as HTMLElement);
      });
    }, 150);

    return () => clearInterval(interval);
  }, []);

  const verRelacoes = vista === 'relacoes';
  // furtividade e perseguição têm painel; as outras cenas só marcam o tipo
  const cenaAberta = cena?.tipo === 'furtividade' || cena?.tipo === 'perseguicao' ? cena : null;

  // perseguição: com o avanço armado, a próxima perícia rolada na lista é o teste
  const jogada = useAvanco({ cena, fisico: atributos['físico'], onChange: onCenaChange, onRolar: onRolarTeste, onDano });
  const avancando = !!jogada.preparo;
  // furtividade: o mesmo para esconder-se e distrair
  const [espera, setEspera] = useState<{ cenaId: number; onRolou: (rollId: number) => void } | null>(null);
  const esperando = !!espera && espera.cenaId === cenaAberta?.id;
  const armado = avancando || esperando;
  const pedidoDaCena = (id: string): TesteDaCena | null => {
    if (avancando)
      return { usada: periciaGasta(jogada.fuga, id), rolar: (atributo, extras, passos) => jogada.correr(id, atributo, extras, passos) };
    if (esperando)
      return {
        usada: false,
        rolar: (atributo, extras, passos) => {
          espera.onRolou(onRolarTeste(id, { atributo, bonus: extras, passos }));
          setEspera(null);
        },
      };
    // o teste inicial de esconderijo: o primeiro que sair já conta
    if (cenaAberta?.tipo === 'furtividade' && faltaTeste(cenaAberta))
      return { usada: false, rolar: (atributo, extras, passos) => onRollPericia(id, atributo, extras, passos) };
    return null;
  };
  useEffect(() => {
    if (!armado) return;
    setPendingRoll(null);
    setVista('pericias');
  }, [armado]);

  // o botão da cena fica no topo da ficha: quando ela começa, traz o quadro para a tela
  const cenaId = cenaAberta?.id;
  const cenaVista = useRef(cenaId);
  useEffect(() => {
    if (cenaId && cenaId !== cenaVista.current) containerRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    cenaVista.current = cenaId;
  }, [cenaId]);

  return (
    <div className="card-occult fur-quadro" ref={containerRef}>
      {/* Cena com painel: empurra as perícias e fica com um terço do quadro */}
      <div className="fur-vaga" data-aberta={!!cenaAberta}>
        {cenaAberta?.tipo === 'furtividade' && (
          <StealthPanel
            key={cenaAberta.id}
            cena={cenaAberta}
            ultimoTeste={ultimoTeste}
            onChange={onCenaChange}
            onEsperarTeste={(onRolou) => setEspera(onRolou && { cenaId: cenaAberta.id, onRolou })}
            onEncerrar={onEncerrarCena}
          />
        )}
        {cenaAberta?.tipo === 'perseguicao' && (
          <ChasePanel
            key={cenaAberta.id}
            jogada={jogada}
            ultimoTeste={ultimoTeste}
            onChange={onCenaChange}
            onEncerrar={onEncerrarCena}
          />
        )}
      </div>
      <div className={`relative flex-1 min-w-0 ${cenaAberta ? 'rel-compacta' : ''}`}>
        {/* Perícias: ficam no lugar (só invisíveis) enquanto as relações estão abertas, para o quadro não mudar de altura */}
        <div className={`flex flex-col gap-2 transition-[opacity,visibility] duration-200 ${verRelacoes ? 'opacity-0 invisible' : ''}`}>
          <div className="flex items-center justify-between flex-shrink-0">
            <h3 className="font-display text-2xl leading-[0.75] text-primary uppercase">Pericias</h3>
          </div>

          {/* Duas colunas a partir de lg (ordem alfabética desce a 1ª coluna e continua na 2ª); uma no celular */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-0.5 items-start">
            {columns.map((column, index) => (
              <div key={index} className="space-y-0.5 min-w-0">
                {column.map((pericia, linha) => {
                  const info = nivel?.info(pericia.id);
                  if (nivel && info)
                    return (
                      <PericiaNivelRow
                        key={pericia.id}
                        pericia={pericia}
                        info={info}
                        soMarcar={nivel.soMarcar}
                        onTocar={(sentido) => nivel.tocar(pericia.id, sentido)}
                      />
                    );
                  return (
                  <PericiaRow
                    key={pericia.id}
                    pericia={pericia}
                    atributos={atributos}
                    visto={visto}
                    dadoMax={dadoMax}
                    perito={perito?.periciaId === pericia.id ? perito : null}
                    pendingRoll={pendingRoll}
                    setPendingRoll={setPendingRoll}
                    isAffected={false}
                    compacta={!!cenaAberta}
                    pedido={pedidoDaCena(pericia.id)}
                    menuAcima={linha >= column.length / 2}
                    menuADireita={index > 0}
                    onSetTraining={onSetTraining}
                    onSetField={onSetField}
                    onRollPericia={onRollPericia}
                  />
                  );
                })}
                {/* A 2ª coluna tem uma perícia a menos: o espaço que sobra leva às relações */}
                {index === columns.length - 1 && !nivel && (
                  <div className="px-1 py-0.5">
                    {/* Entrada das relações: a faixa das mãos se apontando (a mesma arte do menu do laço) */}
                    <button
                      type="button"
                      onClick={abrirRelacoes}
                      className="rel-entrada group"
                      title={dadosGuardados.length ? `Relações · ${dadosGuardados.join(' ')} no próximo teste` : 'Relações'}
                    >
                      <span className="rel-entrada-arte" aria-hidden>
                        <span className="rel-arte rel-arte-maos" style={mascara(ARTE_RELACOES.horizontal.maos)} />
                        <span className="rel-arte-brilho">
                          <span className="rel-arte rel-arte-fio" style={mascara(ARTE_RELACOES.horizontal.fio)} />
                        </span>
                      </span>
                      <span className="rel-entrada-texto font-display text-base uppercase tracking-wide leading-none">Relações</span>
                      {dadosGuardados.length > 0 && (
                        <span className="rel-entrada-texto ml-auto px-1 bg-primary text-black font-mono text-[10px] font-bold">
                          {dadosGuardados.join(' ')}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Relações: ocupam o mesmo espaço das perícias (com o limite de 12 laços cabem sem rolar; a rolagem só cobre telas estranhas) */}
        <AnimatePresence>
          {verRelacoes && (
            <motion.div
              key="relacoes"
              className="absolute inset-0 overflow-hidden"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <RelationsSection relacoes={relacoes} onChange={onRelacoesChange} onVoltar={() => setVista('pericias')} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
