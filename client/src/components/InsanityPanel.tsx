import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, Trash2, Plus } from 'lucide-react';
import anime from 'animejs';
import TextMorph from './TextMorph';
import ReserveChest from './ReserveChest';
import HeartMenu, { type RecoverKind } from './HeartMenu';
import { AnimatePresence, motion } from 'framer-motion';
import { INSANITY_BACKGROUND, type ThoraxEffect } from './thoraxScene';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { FORCE_LIMIT_MAX_DICE, LAST_GRADE, formatDice, gradeInfo, rollBet, totalDice, type SanityDice, type SanityState } from '@/utils/sanity';
import SanityReels from './SanityReels';
import RelationsSection from './RelationsSection';
import type { Relacao } from '@/utils/relacoes';

// Fobias e manias ficam escondidas por enquanto (pedido do autor, 2026-12-14): as relações
// ocupam o lugar delas. Os dados continuam na ficha; `true` mostra a seção de volta.
const MOSTRAR_FOBIAS_E_MANIAS = false;

interface Insanity {
  id: string;
  name: string;
  description: string;
  type: 'fobia' | 'mania' | 'surto';
  compulsoes?: number;
}

interface InsanityPanelProps {
  isOpen: boolean;
  showToggle: boolean;
  onToggle: () => void;
  insanities: Insanity[];
  onInsanityAdd: (insanity: Insanity) => void;
  onInsanityRemove: (id: string) => void;
  onInsanityUpdate: (id: string, insanity: Insanity) => void;
  onInsanityInvoke?: (insanity: Insanity, action?: 'fobia-mestre' | 'fobia-jogador' | 'mania-complicacao' | 'mania-influencia') => void;
  relacoes: Relacao[];
  onRelacoesChange: (update: (relacoes: Relacao[]) => Relacao[]) => void;
  sanity: SanityState; // Reserva de Sanidade e Grau de Insanidade
  onGradeChange: (steps: number) => void; // ajuste à mão (decisão do mestre)
  onOpenSanityTest: () => void; // janela do teste (sem WebGL)
  onAutoFail: () => void; // teste com a reserva vazia: falha direto e sobe 1 grau
  onSpendBet: (bet: SanityDice) => void; // tira da reserva a aposta escolhida nos dados do tórax
  sanityTestRequest: number; // muda quando o botão da ficha pede um teste
  onForceLimit: () => void;
  onRecover: (kind: RecoverKind) => void; // menu do coração
  pavorDie: number | null; // Dado de Pavor ativo (null = sem pavor)
  pavorAvailable: boolean; // a cena ainda não deu um Dado de Pavor
  onActivatePavor: () => void;
  onEndPavor: () => void;
  pavorSource: 'fobia' | 'insanidade' | 'sanidade';
}

export default function InsanityPanel({
  isOpen,
  showToggle,
  onToggle,
  insanities,
  onInsanityAdd,
  onInsanityRemove,
  onInsanityUpdate,
  onInsanityInvoke,
  relacoes,
  onRelacoesChange,
  sanity,
  onGradeChange,
  onOpenSanityTest,
  onAutoFail,
  onSpendBet,
  sanityTestRequest,
  onForceLimit,
  pavorDie,
  pavorAvailable,
  onActivatePavor,
  onRecover,
  onEndPavor,
  pavorSource,
}: InsanityPanelProps) {
  const grade = gradeInfo(sanity.grade);
  // a cor tema da aba (--insanity) segue o fundo do quadro (em teste: vermelho da íris com o olho)
  useLayoutEffect(() => {
    document.documentElement.dataset.fundoInsanidade = INSANITY_BACKGROUND;
  }, []);
  // Teste de sanidade: primeiro escolhe os dados tocando neles no tórax, depois rola
  const [selecting, setSelecting] = useState(false);
  const [bet, setBet] = useState<SanityDice>({});
  const [webgl, setWebgl] = useState(true);
  const [heartMenu, setHeartMenu] = useState(false);
  const betCount = totalDice(bet);
  // Animações de peso no tórax: o painel trava enquanto tocam e mostra um título grande
  const [effect, setEffect] = useState<{ id: number; kind: ThoraxEffect; title: string; sub: string } | null>(null);
  const [effectText, setEffectText] = useState<{ title: string; sub: string } | null>(null);
  const pendingRoll = useRef<SanityDice | null>(null);
  // a rolagem acontece dentro do quadro: os dados que sobraram voam para fora e os rolos aparecem
  const [reading, setReading] = useState<{ id: number; rolls: Array<{ sides: number; value: number }> } | null>(null);
  const [readingDone, setReadingDone] = useState(false);
  const pendingEmpty = useRef(false); // a animação de forçar está tocando por um teste sem reserva
  const busy = !!effect || !!reading;
  const play = (kind: ThoraxEffect, title: string, sub: string) => {
    setEffect({ id: Date.now(), kind, title, sub });
    setEffectText({ title, sub });
  };
  const forceBlockReason = sanity.ruptured
    ? 'O personagem já rompeu'
    : sanity.grade >= LAST_GRADE
      ? 'Não há grau acima deste'
      : sanity.forcedLimitThisScene
        ? 'Já forçou o limite nesta cena'
        : totalDice(sanity.dice) > FORCE_LIMIT_MAX_DICE
          ? `Só com ${FORCE_LIMIT_MAX_DICE} dados ou menos na reserva`
          : null;
  const startTest = () => {
    if (busy) return;
    setHeartMenu(false);
    if (!totalDice(sanity.dice)) {
      // teste sem reserva: falha sozinho. Mesma animação de forçar o limite (o grau sobe e a
      // reserva nova explode do coração); a falha entra no auge, sem janela
      if (!webgl) {
        onAutoFail();
        return;
      }
      pendingEmpty.current = true;
      const last = sanity.grade >= LAST_GRADE;
      const next = gradeInfo(sanity.grade + 1);
      play('force', last ? 'Ruptura' : 'Reserva vazia', last ? 'o último grau se esgotou' : `falhou · ${next.name} · +${next.count}d${next.die}`);
    } else if (!webgl) onOpenSanityTest();
    else setSelecting(true);
  };
  const rollChosen = () => {
    pendingRoll.current = bet;
    setSelecting(false);
    play('test', formatDice(bet), 'apostados no coração');
  };
  const pressForce = () => {
    if (busy) return;
    setHeartMenu(false);
    if (forceBlockReason) {
      play('denied', 'Não dá', forceBlockReason);
      return;
    }
    const next = gradeInfo(sanity.grade + 1);
    play('force', 'Forçar o limite', `${next.name} · +${next.count}d${next.die}`);
  };
  const onEffectPeak = (kind: ThoraxEffect) => {
    if (kind !== 'force') return;
    if (pendingEmpty.current) {
      pendingEmpty.current = false;
      onAutoFail();
    } else onForceLimit();
  };
  const onEffectEnd = (kind: ThoraxEffect) => {
    setEffect(null);
    // o título fica um instante a mais, para ler
    window.setTimeout(() => setEffectText(null), kind === 'denied' ? 1400 : kind === 'force' ? 900 : 200);
    if (kind === 'test' && pendingRoll.current) {
      const chosen = pendingRoll.current;
      pendingRoll.current = null;
      setReadingDone(false);
      setReading({ id: Date.now(), rolls: rollBet(chosen) });
      onSpendBet(chosen);
    }
  };
  useEffect(() => {
    if (sanityTestRequest) startTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sanityTestRequest]);
  // O tórax (WebGL, shaders, textura) só monta depois que o painel termina de deslizar;
  // montado junto, ele travava a animação de abrir e o painel aparecia já aberto.
  // Enquanto isso (e enquanto os shaders compilam), a prévia (.chest-loading: o fluido escuro de onde a
  // formação começa) ocupa o quadro; ela sai depois que o canvas apareceu por cima.
  const [chestMounted, setChestMounted] = useState(false);
  const [chestPreview, setChestPreview] = useState(true);
  useEffect(() => {
    if (!isOpen) {
      setChestMounted(false);
      setChestPreview(true);
      return;
    }
    const mount = window.setTimeout(() => setChestMounted(true), 320);
    return () => window.clearTimeout(mount);
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) {
      setSelecting(false);
      setHeartMenu(false);
      setReading(null);
    }
  }, [isOpen]);
  const sanityDie = grade.die;
  const reserveCount = totalDice(sanity.dice);
  const [showInsanityForm, setShowInsanityForm] = useState(false);
  const [newInsanityName, setNewInsanityName] = useState('');
  const [newInsanityDesc, setNewInsanityDesc] = useState('');
  const [newInsanityType, setNewInsanityType] = useState<Insanity['type']>('fobia');

  const autoResizeTextarea = (target: HTMLTextAreaElement) => {
    target.style.height = 'auto';
    target.style.height = `${target.scrollHeight}px`;
  };

  const addInsanity = () => {
    if (newInsanityName.trim()) {
      const newInsanity: Insanity = {
        id: Date.now().toString(),
        name: newInsanityName,
        description: newInsanityDesc,
        type: newInsanityType,
        compulsoes: newInsanityType === 'mania' ? 0 : undefined,
      };
      onInsanityAdd(newInsanity);
      setNewInsanityName('');
      setNewInsanityDesc('');
      setNewInsanityType('fobia');
      setShowInsanityForm(false);
    }
  };

  return (
    <div className="insanity-panel fixed right-0 top-0 h-screen z-50 pointer-events-none">
      {/* Toggle Button */}
      {showToggle && (
        <button
          onClick={onToggle}
          className={`group fixed top-32 z-[60] h-16 w-6 hover:w-36 overflow-hidden bg-black border-2 border-(--insanity) hover:bg-(--insanity) hover:bg-opacity-10 flex items-center justify-start text-(--insanity) transition-all duration-300 pointer-events-auto ${
            isOpen ? 'right-[85vw] sm:right-[34rem]' : 'right-0'
          }`}
        >
          <span className="flex h-full w-5 flex-shrink-0 items-center justify-center">
            <ChevronLeft size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </span>
          <span className="pr-4 text-sm font-display uppercase tracking-wide whitespace-nowrap opacity-0 -translate-x-2 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
            Insanidades
          </span>
        </button>
      )}

      {/* Panel */}
      <div
        className={`h-full bg-black overflow-y-auto [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-black [&::-webkit-scrollbar-thumb]:bg-(--insanity) [&::-webkit-scrollbar-thumb]:rounded-full [scrollbar-width:thin] [scrollbar-color:var(--insanity)_black] w-[85vw] sm:w-[34rem] border-l-2 border-(--insanity) transition-[translate,visibility] duration-300 pointer-events-auto ${
          isOpen ? 'translate-x-0 visible' : 'translate-x-full invisible'
        }`}
      >
        {/* desliza com translate (só composição, sem refazer o layout a cada quadro) */}
        <div className="p-4 space-y-6">
          {/* Insanidade: um bloco só — grau, tórax com a reserva em 3D e os comandos colados nele */}
          <div
            className={`border bg-black transition-colors duration-500 ${
              pavorDie
                ? 'border-[#6b6690] shadow-[0_0_30px_rgba(141,125,202,0.25)]'
                : 'border-(--insanity)/45 shadow-[0_0_24px_color-mix(in_srgb,var(--insanity)_12%,transparent)]'
            }`}
          >
            {/* Cabeçalho tipográfico: grau e reserva (o ajuste − / + do grau fica no menu do coração) */}
            <div className="flex items-end justify-between gap-3 px-3 pt-2 pb-2 border-b border-(--insanity)/30">
              <div className="min-w-0">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-(--insanity)">Insanidade</div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="heart-glitch font-display text-4xl leading-[0.8] uppercase text-white" data-text={sanity.ruptured ? 'Ruptura' : grade.name}>
                    {sanity.ruptured ? 'Ruptura' : grade.name}
                  </span>
                  <span className="text-xl leading-none text-(--insanity)" style={{ fontFamily: INSANITY_DIE_FONT }}>
                    d{sanityDie}
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0" title="Reserva de sanidade">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-(--insanity)">Reserva</div>
                <div className="font-mono text-lg font-bold leading-none text-white mt-1">
                  {reserveCount ? formatDice(sanity.dice) : <span className="text-yellow-300">vazia</span>}
                  <span className="text-(--insanity) font-normal text-[10px]">
                    {' '}
                    / {grade.count}d{grade.die}
                  </span>
                </div>
              </div>
            </div>

            {/* Tórax (só monta com o painel aberto e parado) */}
            <div className="relative w-full aspect-square overflow-hidden bg-[#060506]">
              {(chestPreview || !webgl) && isOpen && <div className="chest-loading absolute inset-0" aria-hidden />}
              {chestMounted && (
                <ReserveChest
                  sanity={sanity}
                  pavorActive={!!pavorDie}
                  className="absolute inset-0"
                  selecting={selecting}
                  onSelectionChange={setBet}
                  onWebglChange={setWebgl}
                  onReady={() => window.setTimeout(() => setChestPreview(false), 700)}
                  menuOpen={heartMenu || !!reading}
                  onHeartClick={() => !busy && setHeartMenu(true)}
                  effect={effect}
                  onEffectPeak={onEffectPeak}
                  onEffectEnd={onEffectEnd}
                />
              )}
              {selecting && (
                <div className="absolute top-0 inset-x-0 pt-2 text-center pointer-events-none">
                  <span className="font-display text-base uppercase text-white tracking-wide bg-black/70 px-2">Toque nos dados para apostar</span>
                </div>
              )}
              {/* Título grande das animações de peso */}
              <AnimatePresence>
                {effectText && (
                  <motion.div
                    key={effectText.title + effectText.sub}
                    className="absolute inset-x-0 top-[12%] z-10 text-center pointer-events-none"
                    initial={{ opacity: 0, scale: 1.25, filter: 'blur(8px)' }}
                    animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -10, filter: 'blur(6px)', transition: { duration: 0.3 } }}
                    transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
                  >
                    <div className="heart-glitch font-display text-4xl sm:text-5xl uppercase leading-none text-white" data-text={effectText.title}>
                      {effectText.title}
                    </div>
                    <div className="inline-block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white bg-black/85 border-l-2 border-(--insanity) px-2 py-0.5 mt-2">
                      {effectText.sub}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              {/* Rolagem do teste, no lugar dos dados */}
              {reading && (
                <div
                  className={`absolute inset-0 z-10 ${readingDone ? 'cursor-pointer' : ''}`}
                  onClick={() => readingDone && setReading(null)}
                  role={readingDone ? 'button' : undefined}
                  aria-label={readingDone ? 'Voltar aos dados' : undefined}
                >
                  <SanityReels key={reading.id} rolls={reading.rolls} onFinish={() => setReadingDone(true)} className="h-full" />
                  {readingDone && (
                    <motion.div
                      className="absolute bottom-2 inset-x-0 text-center pointer-events-none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.5 }}
                    >
                      <div className="font-mono text-[10px] text-white/75">Igual ou maior que o Dado de Horror: resistiu.</div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/40 mt-1">toque para voltar</div>
                    </motion.div>
                  )}
                </div>
              )}
              {!selecting && !heartMenu && !effectText && !reading && webgl && (
                <div className="absolute bottom-1.5 inset-x-0 text-center pointer-events-none font-mono text-[9px] uppercase tracking-[0.25em] text-white/40">
                  toque no coração
                </div>
              )}
              <HeartMenu
                open={heartMenu}
                sanity={sanity}
                onClose={() => setHeartMenu(false)}
                onGradeChange={onGradeChange}
                onRecover={(kind) => {
                  onRecover(kind);
                  setHeartMenu(false);
                }}
              />
            </div>

            {/* Comandos colados no quadro */}
            {selecting ? (
              <div className="grid grid-cols-[auto_1fr] border-t border-(--insanity)/40">
                <button onClick={() => setSelecting(false)} className="chest-btn px-4 text-white/70 border-r border-(--insanity)/30">
                  Cancelar
                </button>
                <button onClick={rollChosen} disabled={betCount < 1} className="chest-btn chest-btn-hot">
                  {betCount < 1 ? 'Nenhum dado escolhido' : `Rolar ${formatDice(bet)}`}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 border-t border-(--insanity)/40">
                <button
                  onClick={startTest}
                  disabled={sanity.ruptured || busy}
                  className="chest-btn chest-btn-hot"
                  title="Teste de sanidade: escolha nos dados quantos apostar"
                >
                  <span>Teste</span>
                  <small>de sanidade</small>
                </button>
                <button
                  onClick={pressForce}
                  disabled={busy}
                  className={`chest-btn border-x border-(--insanity)/30 ${forceBlockReason ? 'chest-btn-blocked' : ''}`}
                  title={
                    sanity.grade >= LAST_GRADE
                      ? 'Não dá para forçar no último grau'
                      : sanity.forcedLimitThisScene
                        ? 'Já forçou o limite nesta cena'
                        : reserveCount > 2
                          ? 'Só com 2 dados ou menos na reserva'
                          : `Gasta 1 ação: sobe para ${gradeInfo(sanity.grade + 1).name} e soma ${gradeInfo(sanity.grade + 1).count}d${gradeInfo(sanity.grade + 1).die} à reserva`
                  }
                >
                  <span>Forçar</span>
                  <small>o limite</small>
                </button>
                {pavorDie ? (
                  <button
                    onClick={onEndPavor}
                    className="chest-btn chest-btn-pavor"
                    title={`Pavor d${pavorDie} (${pavorSource === 'fobia' ? 'fobia' : pavorSource === 'sanidade' ? 'teste de sanidade' : 'ativado à mão'}) · até o fim da cena · anula dados menores. Tocar encerra e libera outro pavor nesta cena.`}
                  >
                    <span>
                      Pavor <i style={{ fontFamily: INSANITY_DIE_FONT }}>d{pavorDie}</i>
                    </span>
                    <small>encerrar</small>
                  </button>
                ) : (
                  <button
                    onClick={onActivatePavor}
                    disabled={!pavorAvailable || busy}
                    className="chest-btn"
                    title={pavorAvailable ? 'Ativa o Dado de Pavor da cena (d6)' : 'Esta cena já deu um Dado de Pavor: só a nova cena libera outro'}
                  >
                    <span>
                      Pavor <i style={{ fontFamily: INSANITY_DIE_FONT }}>d6</i>
                    </span>
                    <small>{pavorAvailable ? 'ativar' : 'já usado na cena'}</small>
                  </button>
                )}
              </div>
            )}
            {sanity.ruptured && (
              <p className="px-2 py-1.5 border-t border-(--insanity)/30 text-[11px] font-mono text-yellow-300 leading-snug">
                Ruptura: a reserva acabou no último grau. O personagem sai do controle do jogador; o destino fica com a história.
              </p>
            )}
          </div>

          <RelationsSection relacoes={relacoes} onChange={onRelacoesChange} />

          {/* Insanities Section */}
          {MOSTRAR_FOBIAS_E_MANIAS && (
          <div>
            <div className="flex items-center justify-between mb-3 border-b-2 border-(--insanity) pb-2">
              <h3 className="font-display text-lg text-(--insanity) uppercase">Fobias e Manias</h3>
              <button
                onClick={() => setShowInsanityForm((prev) => !prev)}
                className="bg-(--insanity) text-black font-bold px-2 py-1 hover:bg-(--insanity) transition-colors flex items-center gap-1 text-xs uppercase"
              >
                <Plus size={14} />
                Adicionar
              </button>
            </div>

            <div className="space-y-3 mb-4">
              {insanities.map((insanity) => (
                <div key={insanity.id} className="bg-black border-2 border-(--insanity) p-2 space-y-1">
                  <div className="flex justify-between items-start">
                    <input
                      type="text"
                      value={insanity.name}
                      onChange={(e) => onInsanityUpdate(insanity.id, { ...insanity, name: e.target.value })}
                      className="bg-black text-(--insanity) text-sm font-bold border-b border-(--insanity) outline-none flex-1"
                      placeholder="Nome"
                    />
                    <div className="ml-2 text-[10px] px-2 py-0.5 uppercase font-bold text-(--insanity) border border-(--insanity) rounded">{insanity.type}</div>
                    <button onClick={() => onInsanityRemove(insanity.id)} className="text-(--insanity) hover:text-(--insanity) ml-2">
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <textarea
                    value={insanity.description}
                    onChange={(e) => onInsanityUpdate(insanity.id, { ...insanity, description: e.target.value })}
                    onInput={(e) => autoResizeTextarea(e.currentTarget)}
                    className="w-full bg-black text-(--insanity) text-xs border border-(--insanity) p-1 outline-none resize-none overflow-hidden"
                    rows={2}
                    placeholder="Descrição"
                  />
                  <div className="mt-2 space-y-1">
                    {insanity.type === 'fobia' && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'fobia-mestre')}
                          className="flex-1 bg-(--insanity) text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-(--insanity)"
                          title="Invocar pelo Mestre: sofre o efeito de medo"
                        >
                          Invocar (Mestre)
                        </button>
                        <button
                          onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'fobia-jogador')}
                          className="flex-1 bg-(--insanity) text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-(--insanity)"
                          title="Invocar pelo Jogador: sofre o efeito de medo"
                        >
                          Invocar (Jogador)
                        </button>
                      </div>
                    )}
                    {insanity.type === 'mania' && (
                      <>
                        <div className="flex justify-between items-center bg-[#2a0622]/30 px-2 py-1 border border-(--insanity)/50 mb-1">
                          <span className="text-[10px] text-(--insanity) uppercase font-bold">Compulsões</span>
                          <div className="flex gap-1">
                            {[0, 1, 2].map((idx) => (
                              <div
                                key={idx}
                                className={`w-3 h-3 border border-(--insanity) rounded-full transition-colors ${
                                  (insanity.compulsoes || 0) > idx ? 'bg-(--insanity)' : 'bg-transparent'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => {
                              if (onInsanityInvoke) onInsanityInvoke(insanity, 'mania-complicacao');
                              onToggle();
                            }}
                            className="flex-1 bg-(--insanity) text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-(--insanity)"
                            title="Gerou complicação (invocar): fecha o painel"
                          >
                            Invocar
                          </button>
                          <button
                            onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'mania-influencia')}
                            className="w-8 flex-shrink-0 bg-(--insanity) text-black font-bold py-1 flex items-center justify-center hover:bg-(--insanity)"
                            title="Influenciou Ações: Ganha 1 Ponto de Compulsão"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </>
                    )}
                    {insanity.type === 'surto' && (
                      <button
                        onClick={() => onInsanityInvoke && onInsanityInvoke(insanity)}
                        className="w-full bg-(--insanity) text-black font-bold py-1 uppercase text-xs hover:bg-(--insanity)"
                      >
                        Invocar Surto
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Add Insanity */}
            {showInsanityForm && (
              <div className="space-y-2 border border-(--insanity) p-2 bg-[#2a0622]/10">
                <input
                  type="text"
                  value={newInsanityName}
                  onChange={(e) => setNewInsanityName(e.target.value)}
                  className="w-full bg-black text-(--insanity) text-sm border border-(--insanity) p-2 outline-none"
                  placeholder="Nova Insanidade"
                />
                <textarea
                  value={newInsanityDesc}
                  onChange={(e) => setNewInsanityDesc(e.target.value)}
                  onInput={(e) => autoResizeTextarea(e.currentTarget)}
                  className="w-full bg-black text-(--insanity) text-sm border border-(--insanity) p-2 outline-none resize-none overflow-hidden"
                  rows={2}
                  placeholder="Descrição"
                />
                <div className="flex items-center gap-2 text-xs uppercase font-bold">
                  <div className="text-[10px] text-(--insanity)">Tipo:</div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('fobia')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'fobia' ? 'bg-(--insanity) text-black border border-(--insanity)' : 'bg-black text-(--insanity) border border-(--insanity) hover:bg-(--insanity)/20'}`}
                    >
                      Fobia
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('mania')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'mania' ? 'bg-(--insanity) text-black border border-(--insanity)' : 'bg-black text-(--insanity) border border-(--insanity) hover:bg-(--insanity)/20'}`}
                    >
                      Mania
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('surto')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'surto' ? 'bg-(--insanity) text-black border border-(--insanity)' : 'bg-black text-(--insanity) border border-(--insanity) hover:bg-(--insanity)/20'}`}
                    >
                      Surto
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={addInsanity}
                    className="flex-1 bg-(--insanity) text-black font-bold py-1 hover:bg-(--insanity) transition-colors flex items-center justify-center gap-1 text-xs uppercase"
                  >
                    <Plus size={14} />
                    Salvar
                  </button>
                  <button
                    onClick={() => setShowInsanityForm(false)}
                    className="flex-1 border border-(--insanity) text-(--insanity) font-bold py-1 hover:bg-(--insanity) hover:text-black transition-colors text-xs uppercase"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
