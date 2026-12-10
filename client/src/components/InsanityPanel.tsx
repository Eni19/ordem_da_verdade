import { useEffect, useState } from 'react';
import { ChevronLeft, Trash2, Plus, Minus } from 'lucide-react';
import anime from 'animejs';
import TextMorph from './TextMorph';
import ReserveChest from './ReserveChest';
import HeartMenu, { type RecoverKind } from './HeartMenu';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { LAST_GRADE, canForceLimit, formatDice, gradeInfo, totalDice, type SanityDice, type SanityState } from '@/utils/sanity';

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
  sanity: SanityState; // Reserva de Sanidade e Grau de Insanidade
  onGradeChange: (steps: number) => void; // ajuste à mão (decisão do mestre)
  onOpenSanityTest: () => void; // janela do teste (reserva vazia ou sem WebGL)
  onRollBet: (bet: SanityDice) => void; // aposta escolhida nos dados do tórax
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
  sanity,
  onGradeChange,
  onOpenSanityTest,
  onRollBet,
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
  // Teste de sanidade: primeiro escolhe os dados tocando neles no tórax, depois rola
  const [selecting, setSelecting] = useState(false);
  const [bet, setBet] = useState<SanityDice>({});
  const [webgl, setWebgl] = useState(true);
  const [heartMenu, setHeartMenu] = useState(false);
  const betCount = totalDice(bet);
  const startTest = () => {
    if (!totalDice(sanity.dice) || !webgl) onOpenSanityTest();
    else {
      setHeartMenu(false);
      setSelecting(true);
    }
  };
  useEffect(() => {
    if (sanityTestRequest) startTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sanityTestRequest]);
  useEffect(() => {
    if (!isOpen) {
      setSelecting(false);
      setHeartMenu(false);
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
          className={`group fixed top-32 z-[60] h-16 w-6 hover:w-36 overflow-hidden bg-black border-2 border-[#ff2bd6] hover:bg-[#ff2bd6] hover:bg-opacity-10 flex items-center justify-start text-[#ff8be9] transition-all duration-300 pointer-events-auto ${isOpen ? 'right-[85vw] sm:right-[34rem]' : 'right-0'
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
        className={`h-full bg-black overflow-y-auto [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-black [&::-webkit-scrollbar-thumb]:bg-[#ff2bd6] [&::-webkit-scrollbar-thumb]:rounded-full [scrollbar-width:thin] [scrollbar-color:#ff2bd6_black] transition-all duration-300 pointer-events-auto ${isOpen ? 'w-[85vw] sm:w-[34rem] border-l-2 border-[#ff2bd6]' : 'w-0 border-l-0'
          }`}
      >
        <div className="p-4 space-y-6">
          {/* Insanities Section */}
          <div>
            <div className="flex items-center justify-between mb-3 border-b-2 border-[#ff2bd6] pb-2">
              <h3 className="font-display text-lg text-[#ff8be9] uppercase">Fobias e Manias</h3>
              <button
                onClick={() => setShowInsanityForm((prev) => !prev)}
                className="bg-[#ff2bd6] text-black font-bold px-2 py-1 hover:bg-[#ff5ce0] transition-colors flex items-center gap-1 text-xs uppercase"
              >
                <Plus size={14} />
                Adicionar
              </button>
            </div>

            <div className="space-y-3 mb-4">
              {insanities.map((insanity) => (
                <div key={insanity.id} className="bg-black border-2 border-[#ff2bd6] p-2 space-y-1">
                  <div className="flex justify-between items-start">
                    <input
                      type="text"
                      value={insanity.name}
                      onChange={(e) =>
                        onInsanityUpdate(insanity.id, { ...insanity, name: e.target.value })
                      }
                      className="bg-black text-[#ffc2f3] text-sm font-bold border-b border-[#ff2bd6] outline-none flex-1"
                      placeholder="Nome"
                    />
                    <div className="ml-2 text-[10px] px-2 py-0.5 uppercase font-bold text-[#ff8be9] border border-[#ff2bd6] rounded">
                      {insanity.type}
                    </div>
                    <button
                      onClick={() => onInsanityRemove(insanity.id)}
                      className="text-[#ff5ce0] hover:text-[#ff8be9] ml-2"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <textarea
                    value={insanity.description}
                    onChange={(e) =>
                      onInsanityUpdate(insanity.id, { ...insanity, description: e.target.value })
                    }
                    onInput={(e) => autoResizeTextarea(e.currentTarget)}
                    className="w-full bg-black text-[#ffc2f3] text-xs border border-[#ff2bd6] p-1 outline-none resize-none overflow-hidden"
                    rows={2}
                    placeholder="Descrição"
                  />
                  <div className="mt-2 space-y-1">
                    {insanity.type === 'fobia' && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'fobia-mestre')}
                          className="flex-1 bg-[#ff2bd6] text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-[#ff5ce0]"
                          title="Invocar pelo Mestre: sofre o efeito de medo"
                        >
                          Invocar (Mestre)
                        </button>
                        <button
                          onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'fobia-jogador')}
                          className="flex-1 bg-[#ff2bd6] text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-[#ff5ce0]"
                          title="Invocar pelo Jogador: sofre o efeito de medo"
                        >
                          Invocar (Jogador)
                        </button>
                      </div>
                    )}
                    {insanity.type === 'mania' && (
                      <>
                        <div className="flex justify-between items-center bg-[#2a0622]/30 px-2 py-1 border border-[#ff2bd6]/50 mb-1">
                          <span className="text-[10px] text-[#ff8be9] uppercase font-bold">Compulsões</span>
                          <div className="flex gap-1">
                            {[0, 1, 2].map((idx) => (
                              <div
                                key={idx}
                                className={`w-3 h-3 border border-[#ff2bd6] rounded-full transition-colors ${
                                  (insanity.compulsoes || 0) > idx ? 'bg-[#ff2bd6]' : 'bg-transparent'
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
                            className="flex-1 bg-[#ff2bd6] text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-[#ff5ce0]"
                            title="Gerou complicação (invocar): fecha o painel"
                          >
                            Invocar
                          </button>
                          <button
                            onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'mania-influencia')}
                            className="w-8 flex-shrink-0 bg-[#ff2bd6] text-black font-bold py-1 flex items-center justify-center hover:bg-[#ff5ce0]"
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
                        className="w-full bg-[#ff2bd6] text-black font-bold py-1 uppercase text-xs hover:bg-[#ff5ce0]"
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
              <div className="space-y-2 border border-[#ff2bd6] p-2 bg-[#2a0622]/10">
                <input
                  type="text"
                  value={newInsanityName}
                  onChange={(e) => setNewInsanityName(e.target.value)}
                  className="w-full bg-black text-[#ffc2f3] text-sm border border-[#ff2bd6] p-2 outline-none"
                  placeholder="Nova Insanidade"
                />
                <textarea
                  value={newInsanityDesc}
                  onChange={(e) => setNewInsanityDesc(e.target.value)}
                  onInput={(e) => autoResizeTextarea(e.currentTarget)}
                  className="w-full bg-black text-[#ffc2f3] text-sm border border-[#ff2bd6] p-2 outline-none resize-none overflow-hidden"
                  rows={2}
                  placeholder="Descrição"
                />
                <div className="flex items-center gap-2 text-xs uppercase font-bold">
                  <div className="text-[10px] text-[#ff5ce0]">Tipo:</div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('fobia')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'fobia' ? 'bg-[#ff2bd6] text-black border border-[#ff2bd6]' : 'bg-black text-[#ff8be9] border border-[#ff2bd6] hover:bg-[#ff2bd6]/20'}`}
                    >
                      Fobia
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('mania')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'mania' ? 'bg-[#ff2bd6] text-black border border-[#ff2bd6]' : 'bg-black text-[#ff8be9] border border-[#ff2bd6] hover:bg-[#ff2bd6]/20'}`}
                    >
                      Mania
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('surto')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'surto' ? 'bg-[#ff2bd6] text-black border border-[#ff2bd6]' : 'bg-black text-[#ff8be9] border border-[#ff2bd6] hover:bg-[#ff2bd6]/20'}`}
                    >
                      Surto
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={addInsanity}
                    className="flex-1 bg-[#ff2bd6] text-black font-bold py-1 hover:bg-[#ff5ce0] transition-colors flex items-center justify-center gap-1 text-xs uppercase"
                  >
                    <Plus size={14} />
                    Salvar
                  </button>
                  <button
                    onClick={() => setShowInsanityForm(false)}
                    className="flex-1 border border-[#ff2bd6] text-[#ff8be9] font-bold py-1 hover:bg-[#ff2bd6] hover:text-black transition-colors text-xs uppercase"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Insanidade: um bloco só — grau, tórax com a reserva em 3D e os comandos colados nele */}
          <div
            className={`border bg-black transition-colors duration-500 ${
              pavorDie ? 'border-[#6b6690] shadow-[0_0_30px_rgba(141,125,202,0.25)]' : 'border-[#ff2bd6]/45 shadow-[0_0_24px_rgba(255,43,214,0.12)]'
            }`}
          >
            {/* Cabeçalho: grau (− / +) e reserva */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 border-b border-[#ff2bd6]/30">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onGradeChange(-1)}
                  disabled={sanity.grade <= 0}
                  className="chest-icon-btn"
                  title="Baixar um grau (decisão do mestre: fim de arco ou campanha)"
                >
                  <Minus size={12} />
                </button>
                <span className="font-display text-lg uppercase leading-none text-white min-w-[6.5rem] text-center">
                  {sanity.ruptured ? 'Ruptura' : grade.name}
                  <span className="text-sm ml-1 text-[#ff2bd6]" style={{ fontFamily: INSANITY_DIE_FONT }}>
                    d{sanityDie}
                  </span>
                </span>
                <button
                  onClick={() => onGradeChange(1)}
                  disabled={sanity.grade >= LAST_GRADE}
                  className="chest-icon-btn"
                  title="Subir um grau à mão"
                >
                  <Plus size={12} />
                </button>
              </div>
              <span className="font-mono text-xs font-bold text-white" title="Reserva de sanidade">
                {reserveCount ? formatDice(sanity.dice) : <span className="text-yellow-300">vazia</span>}
                <span className="text-[#ff2bd6]/70 font-normal text-[10px]"> / {grade.count}d{grade.die}</span>
              </span>
            </div>

            {/* Tórax (só monta com o painel aberto) */}
            <div className="relative w-full aspect-square overflow-hidden">
              {isOpen && (
                <ReserveChest
                  sanity={sanity}
                  pavorActive={!!pavorDie}
                  className="absolute inset-0"
                  selecting={selecting}
                  onSelectionChange={setBet}
                  onWebglChange={setWebgl}
                  menuOpen={heartMenu}
                  onHeartClick={() => setHeartMenu(true)}
                />
              )}
              {selecting && (
                <div className="absolute top-0 inset-x-0 pt-2 text-center pointer-events-none">
                  <span className="font-display text-base uppercase text-white tracking-wide bg-black/70 px-2">Toque nos dados para apostar</span>
                </div>
              )}
              {!selecting && !heartMenu && webgl && (
                <div className="absolute bottom-1.5 inset-x-0 text-center pointer-events-none font-mono text-[9px] uppercase tracking-[0.25em] text-white/40">
                  toque no coração
                </div>
              )}
              <HeartMenu
                open={heartMenu}
                sanity={sanity}
                onClose={() => setHeartMenu(false)}
                onRecover={(kind) => {
                  onRecover(kind);
                  setHeartMenu(false);
                }}
              />
            </div>

            {/* Comandos colados no quadro */}
            {selecting ? (
              <div className="grid grid-cols-[auto_1fr] border-t border-[#ff2bd6]/40">
                <button onClick={() => setSelecting(false)} className="chest-btn px-4 text-white/70 border-r border-[#ff2bd6]/30">
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    onRollBet(bet);
                    setSelecting(false);
                  }}
                  disabled={betCount < 1}
                  className="chest-btn chest-btn-hot"
                >
                  {betCount < 1 ? 'Nenhum dado escolhido' : `Rolar ${formatDice(bet)}`}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 border-t border-[#ff2bd6]/40">
                <button
                  onClick={startTest}
                  disabled={sanity.ruptured || heartMenu}
                  className="chest-btn chest-btn-hot"
                  title="Teste de sanidade: escolha nos dados quantos apostar"
                >
                  <span>Teste</span>
                  <small>de sanidade</small>
                </button>
                <button
                  onClick={onForceLimit}
                  disabled={!canForceLimit(sanity) || heartMenu}
                  className="chest-btn border-x border-[#ff2bd6]/30"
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
                    disabled={!pavorAvailable || heartMenu}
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
              <p className="px-2 py-1.5 border-t border-[#ff2bd6]/30 text-[11px] font-mono text-yellow-300 leading-snug">
                Ruptura: a reserva acabou no último grau. O personagem sai do controle do jogador; o destino fica com a história.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
