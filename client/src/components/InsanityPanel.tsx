import { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, Trash2, Plus, Minus, Skull } from 'lucide-react';
import anime from 'animejs';
import TextMorph from './TextMorph';
import HoloDie from './HoloDie';
import { ATTRIBUTE_DICE, INSANITY_DIE_FONT } from '@/utils/dice';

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
  sanityDie: number; // faces do dado de Sanidade (4-20)
  onSanityDieChange: (steps: number) => void;
  pavorDie: number | null; // Dado de Pavor ativo (null = sem pavor)
  onActivatePavor: () => void;
  onEndPavor: () => void;
  pavorSource: 'fobia' | 'insanidade';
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
  sanityDie,
  onSanityDieChange,
  pavorDie,
  onActivatePavor,
  onEndPavor,
  pavorSource,
}: InsanityPanelProps) {
  const [showInsanityForm, setShowInsanityForm] = useState(false);
  const [newInsanityName, setNewInsanityName] = useState('');
  const [newInsanityDesc, setNewInsanityDesc] = useState('');
  const [newInsanityType, setNewInsanityType] = useState<Insanity['type']>('fobia');
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (videoRef.current) {
      // Deixando o novo vídeo mais devagar sem causar travamento extremo
      videoRef.current.playbackRate = 0.7;
    }
  }, [isOpen]);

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
          className={`group fixed top-32 z-[60] h-16 w-6 hover:w-36 overflow-hidden bg-black border-2 border-orange-500 hover:bg-orange-500 hover:bg-opacity-10 flex items-center justify-start text-orange-300 transition-all duration-300 pointer-events-auto ${isOpen ? 'right-[85vw] sm:right-[34rem]' : 'right-0'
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
        className={`h-full bg-black overflow-y-auto [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-black [&::-webkit-scrollbar-thumb]:bg-orange-500 [&::-webkit-scrollbar-thumb]:rounded-full [scrollbar-width:thin] [scrollbar-color:#f97316_black] transition-all duration-300 pointer-events-auto ${isOpen ? 'w-[85vw] sm:w-[34rem] border-l-2 border-orange-500' : 'w-0 border-l-0'
          }`}
      >
        <div className="p-4 space-y-6">
          {/* Insanities Section */}
          <div>
            <div className="flex items-center justify-between mb-3 border-b-2 border-orange-500 pb-2">
              <h3 className="font-display text-lg text-orange-300 uppercase">Fobias e Manias</h3>
              <button
                onClick={() => setShowInsanityForm((prev) => !prev)}
                className="bg-orange-500 text-black font-bold px-2 py-1 hover:bg-orange-400 transition-colors flex items-center gap-1 text-xs uppercase"
              >
                <Plus size={14} />
                Adicionar
              </button>
            </div>

            <div className="space-y-3 mb-4">
              {insanities.map((insanity) => (
                <div key={insanity.id} className="bg-black border-2 border-orange-500 p-2 space-y-1">
                  <div className="flex justify-between items-start">
                    <input
                      type="text"
                      value={insanity.name}
                      onChange={(e) =>
                        onInsanityUpdate(insanity.id, { ...insanity, name: e.target.value })
                      }
                      className="bg-black text-orange-200 text-sm font-bold border-b border-orange-500 outline-none flex-1"
                      placeholder="Nome"
                    />
                    <div className="ml-2 text-[10px] px-2 py-0.5 uppercase font-bold text-orange-300 border border-orange-500 rounded">
                      {insanity.type}
                    </div>
                    <button
                      onClick={() => onInsanityRemove(insanity.id)}
                      className="text-orange-400 hover:text-orange-300 ml-2"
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
                    className="w-full bg-black text-orange-200 text-xs border border-orange-500 p-1 outline-none resize-none overflow-hidden"
                    rows={2}
                    placeholder="Descrição"
                  />
                  <div className="mt-2 space-y-1">
                    {insanity.type === 'fobia' && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'fobia-mestre')}
                          className="flex-1 bg-orange-500 text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-orange-400"
                          title="Invocar pelo Mestre: Ganha 1 Esperança e sofre Efeito de Medo"
                        >
                          Invocar (Mestre)
                        </button>
                        <button
                          onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'fobia-jogador')}
                          className="flex-1 bg-orange-500 text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-orange-400"
                          title="Invocar pelo Jogador: Ganha 2 Esperança e sofre Efeito de Medo"
                        >
                          Invocar (Jogador)
                        </button>
                      </div>
                    )}
                    {insanity.type === 'mania' && (
                      <>
                        <div className="flex justify-between items-center bg-orange-950/30 px-2 py-1 border border-orange-500/50 mb-1">
                          <span className="text-[10px] text-orange-300 uppercase font-bold">Compulsões</span>
                          <div className="flex gap-1">
                            {[0, 1, 2].map((idx) => (
                              <div
                                key={idx}
                                className={`w-3 h-3 border border-orange-500 rounded-full transition-colors ${
                                  (insanity.compulsoes || 0) > idx ? 'bg-orange-500' : 'bg-transparent'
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
                            className="flex-1 bg-orange-500 text-black font-bold py-1 uppercase text-[10px] leading-tight hover:bg-orange-400"
                            title="Gerou Complicação (Invocar): Ganha 1 Esperança e fecha painel"
                          >
                            Invocar
                          </button>
                          <button
                            onClick={() => onInsanityInvoke && onInsanityInvoke(insanity, 'mania-influencia')}
                            className="w-8 flex-shrink-0 bg-orange-500 text-black font-bold py-1 flex items-center justify-center hover:bg-orange-400"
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
                        className="w-full bg-orange-500 text-black font-bold py-1 uppercase text-xs hover:bg-orange-400"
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
              <div className="space-y-2 border border-orange-500 p-2 bg-orange-950/10">
                <input
                  type="text"
                  value={newInsanityName}
                  onChange={(e) => setNewInsanityName(e.target.value)}
                  className="w-full bg-black text-orange-200 text-sm border border-orange-500 p-2 outline-none"
                  placeholder="Nova Insanidade"
                />
                <textarea
                  value={newInsanityDesc}
                  onChange={(e) => setNewInsanityDesc(e.target.value)}
                  onInput={(e) => autoResizeTextarea(e.currentTarget)}
                  className="w-full bg-black text-orange-200 text-sm border border-orange-500 p-2 outline-none resize-none overflow-hidden"
                  rows={2}
                  placeholder="Descrição"
                />
                <div className="flex items-center gap-2 text-xs uppercase font-bold">
                  <div className="text-[10px] text-orange-400">Tipo:</div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('fobia')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'fobia' ? 'bg-orange-500 text-black border border-orange-500' : 'bg-black text-orange-300 border border-orange-500 hover:bg-orange-500/20'}`}
                    >
                      Fobia
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('mania')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'mania' ? 'bg-orange-500 text-black border border-orange-500' : 'bg-black text-orange-300 border border-orange-500 hover:bg-orange-500/20'}`}
                    >
                      Mania
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewInsanityType('surto')}
                      className={`px-2 py-1 text-xs rounded cursor-pointer ${newInsanityType === 'surto' ? 'bg-orange-500 text-black border border-orange-500' : 'bg-black text-orange-300 border border-orange-500 hover:bg-orange-500/20'}`}
                    >
                      Surto
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={addInsanity}
                    className="flex-1 bg-orange-500 text-black font-bold py-1 hover:bg-orange-400 transition-colors flex items-center justify-center gap-1 text-xs uppercase"
                  >
                    <Plus size={14} />
                    Salvar
                  </button>
                  <button
                    onClick={() => setShowInsanityForm(false)}
                    className="flex-1 border border-orange-500 text-orange-300 font-bold py-1 hover:bg-orange-500 hover:text-black transition-colors text-xs uppercase"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sanity Section */}
          <div>
            <div className="flex items-center justify-between mb-3 border-b-2 border-orange-500 pb-2">
              <h3 className="font-display text-lg text-orange-300 uppercase">Insanidade</h3>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onSanityDieChange(-1)}
                  disabled={sanityDie <= ATTRIBUTE_DICE[0]}
                  className="bg-orange-500 text-black font-bold p-1 hover:bg-orange-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-orange-500"
                  title="Diminuir o dado de Sanidade"
                >
                  <Minus size={14} />
                </button>
                <span className="font-mono font-bold text-orange-300 text-sm w-9 text-center">d{sanityDie}</span>
                <button
                  onClick={() => onSanityDieChange(1)}
                  disabled={sanityDie >= ATTRIBUTE_DICE[ATTRIBUTE_DICE.length - 1]}
                  className="bg-orange-500 text-black font-bold p-1 hover:bg-orange-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-orange-500"
                  title="Aumentar o dado de Sanidade"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div
              className={`relative w-full min-h-[400px] bg-orange-950/5 border overflow-hidden transition-colors duration-500 ${
                pavorDie ? 'border-red-900 shadow-[inset_0_0_60px_rgba(127,29,29,0.6)]' : 'border-dashed border-orange-500/30'
              }`}
            >
              {/* Rorschach Video Background */}
              <div className="absolute inset-0 z-0 pointer-events-none opacity-50 overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  src="/rorschach_2.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="min-w-full min-h-full object-cover mix-blend-screen"
                />
              </div>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_40%,_rgba(0,0,0,0.8)_100%)] pointer-events-none z-0"></div>

              {/* Dado de Sanidade no centro do quadro (só renderiza com o painel aberto) */}
              {isOpen && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[5]">
                  <HoloDie
                    sides={sanityDie}
                    color={pavorDie ? '#9a9ab4' : '#f97316'}
                    opacity={2.2}
                    interactive
                    labelFontFamily={INSANITY_DIE_FONT}
                    className="w-72 h-72"
                  />
                </div>
              )}

            </div>

            {/* Pavor: faixa logo abaixo do quadro de Insanidade */}
            {pavorDie ? (
              <div className="mt-2 relative overflow-hidden border border-red-900 bg-gradient-to-r from-red-950 via-black to-red-950">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_left,_rgba(220,38,38,0.25),_transparent_60%)] animate-pulse pointer-events-none" />
                <div className="relative flex items-center gap-3 px-3 py-2">
                  <span className="text-4xl leading-none text-red-300 drop-shadow-[0_0_8px_rgba(220,38,38,0.8)] w-12 text-center" style={{ fontFamily: INSANITY_DIE_FONT }}>
                    d{pavorDie}
                  </span>
                  <div className="flex-1 min-w-0 leading-tight">
                    <div className="font-display text-lg uppercase text-red-300 leading-none">Pavor</div>
                    <div className="text-[10px] font-mono text-red-200/60 mt-1">
                      {pavorSource === 'fobia' ? 'Fobia · d6 até o pavor passar' : 'Dado de Insanidade'} · anula dados menores nos testes
                    </div>
                  </div>
                  <button
                    onClick={onEndPavor}
                    className="shrink-0 h-8 px-3 text-[10px] font-bold uppercase tracking-widest border border-red-800 text-red-300 hover:bg-red-900/60 hover:text-red-100 transition-colors"
                    title="O pavor passou"
                  >
                    Encerrar
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={onActivatePavor}
                className="group mt-2 w-full flex items-center justify-center gap-2 h-10 border border-dashed border-red-900/80 text-red-400/70 hover:border-red-700 hover:text-red-300 hover:bg-red-950/40 transition-colors"
                title={`Ativa o Dado de Pavor com o dado de Insanidade atual (d${sanityDie})`}
              >
                <Skull size={15} className="transition-transform group-hover:scale-110" />
                <span className="font-display text-base uppercase tracking-wider leading-none">Ativar pavor</span>
                <span className="text-sm leading-none" style={{ fontFamily: INSANITY_DIE_FONT }}>d{sanityDie}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
