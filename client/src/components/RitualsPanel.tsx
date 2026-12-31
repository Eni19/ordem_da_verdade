import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Zap, X, Lock } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import CirculoNex from '@/components/nex/CirculoNex';
import RitualPoderes, { cartasDoRitual } from '@/components/nex/RitualPoderes';
import { prepararRitual } from '@/components/nex/ritualCena';
import { cobrirFundo } from '@/components/fundo';
import { MARCOS_NEX, daPoder, poderDoMarco, proximoMarco, type FichaNex, type PoderAprendido } from '@/utils/nex';
import { findPoder } from '@/data/elementos';

type RitualType = 'dano' | 'aflicao' | 'suporte';
interface RitualVersion {
  name: string;
  circle: string;
  cost: string;
  duration: string;
  resistance: number;
  type: RitualType;
  description: string;
  retained: boolean;
}

interface Ritual {
  id: string;
  versions: RitualVersion[];
  activeVersion: number;
}

interface PokerConjureState {
  ritualId: string;
  turn: number;
}

interface RitualsPanelProps {
  isOpen: boolean;
  showToggle: boolean;
  onToggle: () => void;
  rituals: Ritual[];
  onAddRitual: (ritual: Ritual) => void;
  onUpdateRitual: (id: string, ritual: Ritual) => void;
  onSetRitualVersion: (id: string, activeVersion: number) => void;
  onRemoveRitual: (id: string) => void;
  onConjureRitual: (ritual: Ritual) => void;
  activeConjuration?: PokerConjureState | null;
  onResumeConjuration?: (ritualId?: string) => void;
  onForceShowdown?: () => void;
  onCancelConjuration?: () => void;
  lastConjuredEffect?: { ritualId: string; effect: string; type: string } | null;
  suspendedConjurations?: Record<string, PokerConjureState>;
  onReleaseRitual?: (ritualId: string) => void;
  onClearLastEffect?: () => void;
  /** A ficha, para o NEX desenhado no círculo (utils/nex). */
  fichaNex: FichaNex;
  onSubirNex: () => void;
  onRecuarNex: () => void;
  onAprenderPoder: (poder: PoderAprendido) => void;
}

/** O anel acende e mostra os ganhos antes de o ritual do poder começar. */
const ESPERA_RITUAL = 1700;

const RITUAL_TYPES: Array<{ value: RitualType; label: string }> = [
  { value: 'dano', label: 'Dano' },
  { value: 'aflicao', label: 'Aflição' },
  { value: 'suporte', label: 'Suporte' },
];

export default function RitualsPanel({
  isOpen,
  showToggle,
  onToggle,
  rituals,
  onAddRitual,
  onUpdateRitual,
  onSetRitualVersion,
  onRemoveRitual,
  onConjureRitual,
  activeConjuration,
  onResumeConjuration,
  onForceShowdown,
  onCancelConjuration,
  lastConjuredEffect,
  suspendedConjurations = {},
  onReleaseRitual,
  onClearLastEffect,
  fichaNex,
  onSubirNex,
  onRecuarNex,
  onAprenderPoder,
}: RitualsPanelProps) {
  const [showRitualForm, setShowRitualForm] = useState(false);
  const [selectedRitualId, setSelectedRitualId] = useState<string | null>(null);
  const [newRitual, setNewRitual] = useState<Omit<RitualVersion, 'id'>>({
    name: '',
    circle: '',
    cost: '',
    duration: '',
    resistance: 0,
    type: 'suporte',
    description: '',
    retained: false,
  });

  const [pendingRemoveRitual, setPendingRemoveRitual] = useState<Ritual | null>(null);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  // o círculo continua desenhado enquanto o painel desliza para fora
  const [montado, setMontado] = useState(isOpen);
  const [entrou, setEntrou] = useState(isOpen);
  useEffect(() => {
    if (!isOpen) {
      setEntrou(false);
      const t = window.setTimeout(() => setMontado(false), 500);
      return () => window.clearTimeout(t);
    }
    setMontado(true);
    // só desliza depois de o círculo ser desenhado uma vez: o engasgo fica antes do movimento
    let quadro = requestAnimationFrame(() => {
      quadro = requestAnimationFrame(() => setEntrou(true));
    });
    return () => cancelAnimationFrame(quadro);
  }, [isOpen]);

  // ---------- NEX ----------
  const { nex } = fichaNex;
  // há um poder a escolher: desenha as cartas numa folga, antes do clique
  const marcoVazio = MARCOS_NEX.find((m) => m <= nex.valor && daPoder(m) && !poderDoMarco(nex, m));
  useEffect(() => {
    if (!entrou || !marcoVazio) return;
    const t = window.setTimeout(() => prepararRitual(cartasDoRitual(fichaNex, marcoVazio)), 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrou, marcoVazio]);
  const [marcoAberto, setMarcoAberto] = useState<number | null>(null);
  const [confirmarRecuo, setConfirmarRecuo] = useState(false);
  const esperaRitual = useRef<number | undefined>(undefined);
  const poderPerdido = findPoder(poderDoMarco(nex, nex.valor)?.id);

  /** Marco cujo poder está sendo escolhido na cena 3D (nex/RitualPoderes). */
  const [marcoDoRitual, setMarcoDoRitual] = useState<number | null>(null);
  const [circuloVisivel, setCirculoVisivel] = useState(true);
  const formularioDepois = useRef(false);

  const abrirMarco = (marco: number | null) => {
    window.clearTimeout(esperaRitual.current);
    if (marco && daPoder(marco)) setMarcoDoRitual(marco);
    else setMarcoAberto(marco);
    setSelectedRitualId(null);
    setShowRitualForm(false);
  };
  const subirNex = () => {
    const marco = proximoMarco(nex.valor);
    if (!marco) return;
    abrirMarco(null);
    onSubirNex();
    if (!daPoder(marco)) return;
    prepararRitual(cartasDoRitual(fichaNex, marco));
    esperaRitual.current = window.setTimeout(() => abrirMarco(marco), ESPERA_RITUAL);
  };
  const recuarNex = () => {
    abrirMarco(null);
    setConfirmarRecuo(false);
    onRecuarNex();
  };
  const aprenderPoder = (poder: PoderAprendido) => {
    onAprenderPoder(poder);
    // o ritual aprendido já vai para a primeira lua vazia
    const vazia = slots.find((s) => !s.ritual);
    if (poder.id === 'geral.ritual' && vazia) {
      setSelectedSlotIndex(vazia.index);
      formularioDepois.current = true;
    }
  };
  const aoFimDoRitual = () => {
    setMarcoDoRitual(null);
    setCirculoVisivel(true);
    if (formularioDepois.current) setShowRitualForm(true);
    formularioDepois.current = false;
  };
  // fechar o painel ou trocar de ficha não deixa o ritual esperando
  useEffect(() => {
    if (!isOpen) {
      setMarcoAberto(null);
      setMarcoDoRitual(null);
      setCirculoVisivel(true);
    }
    return () => window.clearTimeout(esperaRitual.current);
  }, [isOpen]);
  useEffect(() => {
    const existe = (marco: number | null) => (marco && marco > nex.valor ? null : marco);
    setMarcoAberto(existe);
    setMarcoDoRitual(existe);
  }, [nex.valor]);

  const getSafeVersions = (ritual: Ritual): RitualVersion[] => {
    if (ritual && ritual.versions && ritual.versions.length > 0) return ritual.versions;
    return [{
      name: (ritual as any)?.name || '', 
      circle: (ritual as any)?.circle || '', 
      cost: (ritual as any)?.cost || '', 
      duration: (ritual as any)?.duration || '', 
      resistance: Number((ritual as any)?.resistance) || 0, 
      type: (ritual as any)?.type || 'suporte', 
      description: (ritual as any)?.description || '', 
      retained: (ritual as any)?.retained || false 
    }];
  };

  const pendingRemoveRitualName = pendingRemoveRitual
    ? getSafeVersions(pendingRemoveRitual)[pendingRemoveRitual.activeVersion || 0]?.name || 'selecionado'
    : 'selecionado';

  const updateActiveVersion = (ritual: Ritual, updates: Partial<RitualVersion>): Ritual => ({
    ...ritual,
    versions: getSafeVersions(ritual).map((version, index) =>
      index === (ritual.activeVersion || 0) ? { ...version, ...updates } : version
    ),
    activeVersion: ritual.activeVersion || 0,
  });

  const getActiveVersion = (ritual: Ritual): RitualVersion => {
    if (!ritual) return {} as RitualVersion;
    const safeVersions = getSafeVersions(ritual);
    return safeVersions[ritual.activeVersion || 0] ?? safeVersions[0] ?? ({} as RitualVersion);
  };

  const autoResizeTextarea = (target: HTMLTextAreaElement) => {
    target.style.height = 'auto';
    target.style.height = `${target.scrollHeight}px`;
  };

  useEffect(() => {
    const textareas = document.querySelectorAll<HTMLTextAreaElement>('[data-ritual-effect-textarea="true"]');
    textareas.forEach((textarea) => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    });
  }, [selectedRitualId, showRitualForm, rituals]);

  const addRitual = () => {
    if (!newRitual.name.trim()) return;

    const newId = Date.now().toString();
    onAddRitual({
      id: newId,
      versions: [
        {
          ...newRitual,
          resistance: Number(newRitual.resistance) || 0,
        },
      ],
      activeVersion: 0,
      slotIndex: selectedSlotIndex !== null ? selectedSlotIndex : undefined,
    });

    setNewRitual({
      name: '',
      circle: '',
      cost: '',
      duration: '',
      resistance: 0,
      type: 'suporte',
      description: '',
      retained: false,
    });
    setShowRitualForm(false);
    setSelectedRitualId(newId);
    setSelectedSlotIndex(null);
  };

  const handleSelectVersion = (ritual: Ritual, targetIndex: number) => {
    if (ritual.activeVersion === targetIndex) return;
    
    const safeVersions = getSafeVersions(ritual);

    if (targetIndex < safeVersions.length) {
      onSetRitualVersion(ritual.id, targetIndex);
    } else {
      // Create missing versions up to targetIndex
      const newVersions = [...safeVersions];
      while (newVersions.length <= targetIndex) {
        newVersions.push({ ...newVersions[newVersions.length - 1] });
      }
      onUpdateRitual(ritual.id, {
        ...ritual,
        versions: newVersions,
        activeVersion: targetIndex,
      });
    }
  };

  const coords = [
    { x: 502, y: 98 },
    { x: 730, y: 166 },
    { x: 881, y: 347 },
    { x: 881, y: 689 },
    { x: 729, y: 870 },
    { x: 501, y: 937 },
    { x: 272, y: 867 },
    { x: 118, y: 689 },
    { x: 116, y: 350 },
    { x: 270, y: 168 }
  ];

  const totalSlots = 10;
  
  // Mapeia os rituais garantindo que rituais antigos assumam as posições vazias disponíveis
  const ritualsWithSlots = rituals.map((r, i) => ({ ...r, slotIndex: r.slotIndex ?? i }));

  const slots = Array.from({ length: totalSlots }).map((_, index) => {
    const coord = coords[index];
    const left = `${(coord.x / 1000) * 100}%`;
    const top = `${(coord.y / 1034) * 100}%`;
    const ritual = ritualsWithSlots.find(r => r.slotIndex === index) || null;
    return { index, left, top, ritual };
  });

  const selectedRitual = rituals.find((r) => r.id === selectedRitualId) || null;
  const isSelectedRitualActive = selectedRitual && (activeConjuration?.ritualId === selectedRitual.id || suspendedConjurations?.[selectedRitual.id]);

  return (
    <>
      {showToggle && marcoDoRitual === null && (
        <button
          onClick={onToggle}
          className={`group fixed top-48 z-[60] h-16 w-6 hover:w-36 overflow-hidden bg-black border-2 border-purple-500 hover:bg-purple-500 hover:bg-opacity-10 flex items-center justify-start text-purple-300 transition-all duration-300 pointer-events-auto ${
            isOpen ? 'right-[85vw] sm:right-[650px] md:right-[750px]' : 'right-0'
          }`}
        >
          <span className="flex h-full w-5 flex-shrink-0 items-center justify-center">
            <ChevronLeft size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </span>
          <span className="pr-4 text-sm font-display uppercase tracking-wide whitespace-nowrap opacity-0 -translate-x-2 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
            Rituais
          </span>
        </button>
      )}
    {/* o painel desliza inteiro: mudar a largura refazia o círculo a cada quadro. Sem desfoque no fundo:
        com os dados girando atrás, ele era recalculado sem parar e custava um quarto dos quadros */}
    <div
      ref={isOpen && entrou ? cobrirFundo : undefined}
      className={`fixed right-0 top-0 h-screen z-50 flex items-center w-[100vw] sm:w-[650px] md:w-[750px] bg-black/95 border-l-2 border-purple-500 transition-[translate,visibility] duration-500 ease-in-out ${
        isOpen && entrou ? 'translate-x-0' : 'translate-x-full invisible pointer-events-none'
      }`}
    >
      {/* Exibição do último efeito conjurado */}
      {isOpen && !activeConjuration && lastConjuredEffect && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-black/80 border border-purple-500/50 px-6 py-3 rounded flex items-center gap-4 shadow-[0_0_20px_rgba(168,85,247,0.4)] backdrop-blur-md z-[70] max-w-xl text-center">
          <span className="text-purple-300 text-xs">
            Último Transe:{' '}
            {lastConjuredEffect.effect === 'Ruptura' && (
              <strong className="text-red-400">Ruptura - O feitiço falha catastroficamente.</strong>
            )}
            {lastConjuredEffect.effect === 'Padrão' && (
              <strong className="text-white">Padrão - O feitiço funciona na versão básica.</strong>
            )}
            {lastConjuredEffect.effect === 'Discente' && (
              <strong className="text-white">Discente - O feitiço funciona na versão aprimorada.</strong>
            )}
            {lastConjuredEffect.effect === 'Discente Maximizado' && lastConjuredEffect.type === 'dano' && (
              <strong className="text-amber-400">Discente Maximizado (Sobrecarga Bruta) - Aleatoriedade obliterada, valor máximo.</strong>
            )}
            {lastConjuredEffect.effect === 'Discente Maximizado' && lastConjuredEffect.type === 'aflicao' && (
              <strong className="text-amber-400">Discente Maximizado (Decreto Inevitável) - Sem teste de resistência.</strong>
            )}
            {lastConjuredEffect.effect === 'Discente Maximizado' && lastConjuredEffect.type === 'suporte' && (
              <strong className="text-amber-400">Discente Maximizado (Expansão de Domínio) - Escolha: Multiplicação, Projeção ou Propagação.</strong>
            )}
            {lastConjuredEffect.effect === 'Anomalia Narrativa' && (
              <strong className="text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)] animate-pulse">Anomalia Narrativa - O Ritual atinge um patamar além das métricas.</strong>
            )}
          </span>
          {onClearLastEffect && (
            <button
              onClick={onClearLastEffect}
              className="text-purple-400 hover:text-white transition-colors"
              title="Fechar"
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {montado && (
        <div style={{ aspectRatio: '1000 / 1034' }} className="relative w-[95vw] sm:w-[600px] md:w-[700px] max-w-[87vh] max-h-[90vh] mx-auto flex items-center justify-center">
          
          <div ref={wrapperRef} className="absolute inset-0 w-full h-full transition-opacity duration-500" style={{ opacity: circuloVisivel ? 1 : 0 }} inert={marcoDoRitual !== null}>
            {/* Arte do círculo, com o NEX desenhado nela */}
            <CirculoNex
              nex={nex}
              marcoAberto={marcoAberto}
              onSubir={subirNex}
              onRecuar={() => (poderPerdido ? setConfirmarRecuo(true) : recuarNex())}
              onAbrirMarco={abrirMarco}
            />

            {/* Slots de rituais nas 10 posições */}
          {slots.map((slot) => {
            const isSelected = selectedRitualId === slot.ritual?.id;
            const isRetained = slot.ritual ? getActiveVersion(slot.ritual).retained : false;
            const isActiveConjuration = slot.ritual && (activeConjuration?.ritualId === slot.ritual.id || suspendedConjurations[slot.ritual.id]);
            
            return (
              <div
                key={slot.index}
                className="absolute pointer-events-none"
                style={{ left: slot.left, top: slot.top, transform: 'translate(-50%, -50%)' }}
              >
                <div
                  className="relative w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 flex items-center justify-center pointer-events-auto"
                >
                  {slot.ritual ? (
                    <>
                      {isActiveConjuration && (
                        <>
                          <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-amber-400 via-transparent to-yellow-200 animate-[spin_1s_linear_infinite] opacity-90 blur-[2px] pointer-events-none" />
                          <div className="absolute -inset-2 rounded-full bg-gradient-to-bl from-transparent via-orange-400 to-transparent animate-[spin_1.5s_linear_infinite_reverse] opacity-70 blur-[4px] pointer-events-none" />
                        </>
                      )}
                      <button
                        onClick={() => {
                          abrirMarco(null);
                          setSelectedRitualId(slot.ritual!.id);
                        }}
                        className={`relative z-10 w-full h-full rounded-full border-2 flex flex-col items-center justify-center transition-all shadow-[0_0_15px_rgba(0,0,0,0.8)] ${
                          isActiveConjuration ? 'bg-black border-transparent' : 'bg-black/80 hover:bg-purple-900/50'
                        } ${
                          isSelected
                            ? isRetained
                              ? 'border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.8)] scale-110'
                              : isActiveConjuration
                                ? 'shadow-[0_0_25px_rgba(251,191,36,0.6)] scale-110 text-white'
                                : 'border-purple-300 shadow-[0_0_25px_rgba(168,85,247,0.8)] scale-110'
                            : isRetained
                              ? 'border-amber-600/80 hover:border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                              : isActiveConjuration
                                ? 'shadow-[0_0_15px_rgba(251,191,36,0.4)]'
                                : 'border-purple-500/50 hover:border-purple-400'
                        }`}
                      >
                        <span className={`text-[10px] sm:text-xs md:text-sm uppercase font-bold truncate w-full px-2 text-center ${isRetained ? 'text-amber-200' : isActiveConjuration ? 'text-white drop-shadow-[0_0_2px_rgba(251,191,36,0.8)]' : 'text-purple-200'}`}>
                          {(getActiveVersion(slot.ritual).name || '').substring(0, 10)}
                        </span>
                        <span className={`text-[8px] sm:text-[10px] ${isRetained ? 'text-amber-400' : isActiveConjuration ? 'text-amber-300' : 'text-purple-400'}`}>
                          {getActiveVersion(slot.ritual).circle ? `${String(getActiveVersion(slot.ritual).circle).replace('º', '')}º` : '1º'}
                        </span>
                      </button>
                      {isRetained && (
                        <div className="absolute top-0 right-0 bg-amber-500 text-black p-1 rounded-full border border-black shadow-[0_0_8px_rgba(245,158,11,0.8)] animate-pulse pointer-events-none" title="Ritual Retido">
                          <Lock size={10} className="stroke-[3]" />
                        </div>
                      )}
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        abrirMarco(null);
                        setSelectedSlotIndex(slot.index);
                        setShowRitualForm(true);
                      }}
                      className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border border-dashed border-purple-500/30 flex items-center justify-center text-purple-500/50 hover:text-purple-300 hover:border-purple-300 hover:bg-purple-900/20 transition-all"
                    >
                      <Plus size={20} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          </div>

          {marcoAberto !== null && (
            <div className="absolute z-10 w-[280px] bg-black border-2 border-purple-500 rounded-xl p-4 font-mono text-[13px] text-white/85">
              <button onClick={() => abrirMarco(null)} className="absolute top-2 right-2 p-2 text-purple-300 hover:text-white" aria-label="Fechar">
                <X size={16} />
              </button>
              <h3 className="font-display text-2xl leading-none text-white">NEX {marcoAberto}%</h3>
              <p className="mt-2">Este é o marco da afinidade, que ainda não está na ficha.</p>
            </div>
          )}

          {/* Cartão Central (Detalhes do Ritual ou Formulário) */}
          {(selectedRitual || showRitualForm) && (
            <div className={`absolute max-h-[85%] overflow-y-auto z-10 transition-all ${
              isSelectedRitualActive 
                ? 'w-[300px] sm:w-[380px] bg-black/90 backdrop-blur-md border border-amber-500/60 shadow-[0_0_50px_rgba(245,158,11,0.25)] p-5 rounded-2xl'
                : 'w-[280px] sm:w-[340px] bg-black border-2 border-purple-500 shadow-[0_0_40px_rgba(168,85,247,0.5)] p-4 rounded-xl'
            } [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-purple-500/50 [&::-webkit-scrollbar-thumb]:rounded-full [scrollbar-width:thin]`}>

              {/* Formulário Novo Ritual */}
              {showRitualForm && (
                <div className="space-y-3 relative">
                  <button onClick={() => setShowRitualForm(false)} className="absolute -top-2 -right-2 text-purple-400 hover:text-white">
                    <X size={16} />
                  </button>
                  <h3 className="text-purple-300 uppercase font-bold text-sm text-center border-b border-purple-500/50 pb-2">Novo Ritual</h3>
                  <div>
                    <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Nome</label>
                    <input
                      type="text"
                      value={newRitual.name}
                      onChange={(e) => setNewRitual((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full bg-black text-purple-200 text-xs border border-purple-500 p-1.5 outline-none"
                      placeholder="Nome do Ritual"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Círculo</label>
                      <input
                        type="text"
                        value={newRitual.circle}
                        onChange={(e) => setNewRitual((prev) => ({ ...prev, circle: e.target.value }))}
                        className="w-full bg-black text-purple-200 text-[10px] border border-purple-500 p-1 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Custo</label>
                      <input
                        type="text"
                        value={newRitual.cost}
                        onChange={(e) => setNewRitual((prev) => ({ ...prev, cost: e.target.value }))}
                        className="w-full bg-black text-purple-200 text-[10px] border border-purple-500 p-1 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Resistência</label>
                      <input
                        type="number"
                        value={newRitual.resistance}
                        onChange={(e) => setNewRitual((prev) => ({ ...prev, resistance: parseInt(e.target.value) || 0 }))}
                        className="w-full bg-black text-purple-200 text-[10px] border border-purple-500 p-1 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Duração</label>
                      <input
                        type="text"
                        value={newRitual.duration}
                        onChange={(e) => setNewRitual((prev) => ({ ...prev, duration: e.target.value }))}
                        className="w-full bg-black text-purple-200 text-[10px] border border-purple-500 p-1 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Tipo</label>
                    <div className="flex gap-1">
                      {RITUAL_TYPES.map((option) => (
                        <button
                          key={option.value}
                          onClick={() => setNewRitual((prev) => ({ ...prev, type: option.value }))}
                          className={`flex-1 h-6 text-[9px] font-bold uppercase border transition-colors ${
                            newRitual.type === option.value
                              ? 'bg-purple-500 text-black border-purple-500'
                              : 'bg-black text-purple-300 border-purple-500 hover:bg-purple-500/20'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] text-purple-400 uppercase font-bold block mb-0.5">Efeito</label>
                    <textarea
                      value={newRitual.description}
                      onChange={(e) => setNewRitual((prev) => ({ ...prev, description: e.target.value }))}
                      onInput={(e) => autoResizeTextarea(e.currentTarget)}
                      data-ritual-effect-textarea="true"
                      className="w-full bg-black text-purple-200 text-[10px] border border-purple-500 p-1.5 outline-none resize-none overflow-hidden"
                      rows={2}
                    />
                  </div>

                  <button
                    onClick={addRitual}
                    className="w-full bg-purple-500 text-black font-bold py-1.5 hover:bg-purple-400 transition-colors flex items-center justify-center gap-1 text-[10px] uppercase"
                  >
                    <Plus size={12} /> Salvar Ritual
                  </button>
                </div>
              )}

              {/* Detalhes do Ritual Selecionado */}
              {selectedRitual && !showRitualForm && (
                <div className="space-y-3 relative">
                  <button onClick={() => setSelectedRitualId(null)} className={`absolute -top-2 -right-2 hover:text-white transition-colors ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>
                    <X size={16} />
                  </button>
                  
                  {/* Cabeçalho do Ritual (Nome) */}
                  <div className="pr-4">
                    <input
                      type="text"
                      value={getActiveVersion(selectedRitual).name}
                      onChange={(e) =>
                        onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { name: e.target.value }))
                      }
                      className={`w-full bg-transparent font-bold uppercase border-b border-transparent outline-none text-center transition-colors ${isSelectedRitualActive ? 'text-xl text-white drop-shadow-[0_0_3px_rgba(251,191,36,0.8)] focus:border-amber-400' : 'text-sm text-purple-300 focus:border-purple-500'}`}
                    />
                  </div>

                  {/* Controle de Versões (Tabs) */}
                  <div className="flex items-center gap-1 my-3">
                    {['Padrão', 'Discente', 'Verdadeiro'].map((label, idx) => (
                      <button
                        key={label}
                        onClick={() => handleSelectVersion(selectedRitual, idx)}
                        className={`flex-1 py-1.5 text-[9px] font-bold uppercase transition-colors border ${
                          selectedRitual.activeVersion === idx
                            ? isSelectedRitualActive ? 'bg-amber-400 text-black border-amber-200' : 'bg-purple-500 text-black border-purple-500'
                            : isSelectedRitualActive ? 'bg-black/50 text-amber-300 border-amber-500/30 hover:bg-amber-500/20' : 'bg-black text-purple-300 border-purple-500/30 hover:bg-purple-500/20'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Ações do Ritual */}
                  <div className="flex justify-end mb-4">
                    <button
                      onClick={() =>
                        onUpdateRitual(
                          selectedRitual.id,
                          updateActiveVersion(selectedRitual, { retained: !getActiveVersion(selectedRitual).retained })
                        )
                      }
                      className={`h-6 px-3 border font-bold uppercase text-[9px] transition-colors ${
                        getActiveVersion(selectedRitual).retained
                          ? isSelectedRitualActive ? 'bg-amber-500 text-black border-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]' : 'bg-purple-500 text-black border-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]'
                          : isSelectedRitualActive ? 'bg-black/40 text-fuchsia-200 border-fuchsia-500/40 hover:bg-fuchsia-500/20' : 'bg-black text-purple-200 border-purple-500/50 hover:bg-purple-500/20'
                      }`}
                    >
                      {getActiveVersion(selectedRitual).retained ? 'Retido' : 'Reter Ritual'}
                    </button>
                    
                    <button
                      onClick={() => setPendingRemoveRitual(selectedRitual)}
                      className="text-purple-400 hover:text-red-400 transition-colors ml-2 flex items-center justify-center h-6 w-6 border border-transparent hover:border-red-500/50 rounded"
                      title="Excluir Ritual"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* Grid de Informações */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={`text-[9px] uppercase font-bold block mb-0.5 ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>Círculo</label>
                        <input
                          type="text"
                          value={getActiveVersion(selectedRitual).circle}
                          onChange={(e) =>
                            onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { circle: e.target.value }))
                          }
                          className={`w-full bg-black/40 border p-1.5 outline-none transition-colors ${isSelectedRitualActive ? 'text-white border-amber-500/30 focus:border-amber-400 text-xs' : 'text-purple-200 border-purple-500/50 focus:border-purple-400 text-[10px]'}`}
                        />
                      </div>
                      <div>
                        <label className={`text-[9px] uppercase font-bold block mb-0.5 ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>Custo</label>
                        <input
                          type="text"
                          value={getActiveVersion(selectedRitual).cost || ''}
                          onChange={(e) =>
                            onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { cost: e.target.value }))
                          }
                          className={`w-full bg-black/40 p-1.5 outline-none transition-colors border ${
                            isSelectedRitualActive ? 'border-amber-500/30 text-amber-100 focus:border-amber-400 text-xs' : 'border-purple-500/50 text-purple-200 focus:border-purple-400 text-[10px]'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={`text-[9px] uppercase font-bold block mb-0.5 ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>Duração</label>
                        <input
                          type="text"
                          value={getActiveVersion(selectedRitual).duration}
                          onChange={(e) =>
                            onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { duration: e.target.value }))
                          }
                          className={`w-full bg-black/40 border p-1.5 outline-none transition-colors ${isSelectedRitualActive ? 'text-white border-amber-500/30 focus:border-amber-400 text-xs' : 'text-purple-200 border-purple-500/50 focus:border-purple-400 text-[10px]'}`}
                        />
                      </div>
                      <div>
                        <label className={`text-[9px] uppercase font-bold block mb-0.5 ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>Resistência</label>
                        <input
                          type="number"
                          value={getActiveVersion(selectedRitual).resistance}
                          onChange={(e) =>
                            onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { resistance: parseInt(e.target.value) || 0 }))
                          }
                          className={`w-full bg-black/40 border p-1.5 outline-none transition-colors ${isSelectedRitualActive ? 'text-amber-100 border-amber-500/30 focus:border-amber-400 text-xs' : 'text-purple-200 border-purple-500/50 focus:border-purple-400 text-[10px]'}`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={`text-[9px] uppercase font-bold block mb-0.5 ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>Tipo</label>
                      <div className="flex gap-1">
                        {RITUAL_TYPES.map((option) => (
                          <button
                            key={option.value}
                            onClick={() =>
                              onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { type: option.value }))
                            }
                            className={`flex-1 h-6 text-[8px] font-bold uppercase border transition-colors ${
                              getActiveVersion(selectedRitual).type === option.value
                                ? isSelectedRitualActive ? 'bg-amber-400 text-black border-amber-500' : 'bg-purple-500 text-black border-purple-500'
                                : isSelectedRitualActive ? 'bg-black/50 text-amber-300 border-amber-500/30 hover:bg-amber-500/20' : 'bg-black text-purple-300 border-purple-500/30 hover:bg-purple-500/20'
                            }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                  <div>
                    <label className={`text-[9px] uppercase font-bold block mb-0.5 ${isSelectedRitualActive ? 'text-amber-400' : 'text-purple-400'}`}>Efeito</label>
                    <textarea
                      value={getActiveVersion(selectedRitual).description}
                      onChange={(e) =>
                        onUpdateRitual(selectedRitual.id, updateActiveVersion(selectedRitual, { description: e.target.value }))
                      }
                      onInput={(e) => autoResizeTextarea(e.currentTarget)}
                      data-ritual-effect-textarea="true"
                      className={`w-full bg-black/40 border p-2 outline-none resize-none overflow-hidden leading-relaxed transition-colors ${isSelectedRitualActive ? 'text-amber-50 border-amber-500/30 focus:border-amber-400 text-xs' : 'text-purple-200 border-purple-500/50 focus:border-purple-400 text-[10px]'}`}
                      rows={3}
                    />
                  </div>
                </div>

                  {getActiveVersion(selectedRitual).retained && suspendedConjurations[selectedRitual.id] ? (
                    <button
                      onClick={() => {
                        if (onReleaseRitual) onReleaseRitual(selectedRitual.id);
                        setSelectedRitualId(null);
                      }}
                      className="w-full py-1.5 mt-2 font-bold uppercase border transition-colors text-[10px] flex items-center justify-center gap-1 bg-amber-500 text-black border-amber-400 hover:bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                    >
                      <Zap size={12} />
                      Liberar Ritual
                    </button>
                  ) : (
                    <div className="flex gap-2 mt-2 w-full">
                      <button
                        onClick={() => {
                          if (activeConjuration?.ritualId === selectedRitual.id || suspendedConjurations[selectedRitual.id]) {
                            onResumeConjuration?.(selectedRitual.id);
                            setSelectedRitualId(null);
                          } else {
                            onConjureRitual(selectedRitual);
                            setSelectedRitualId(null);
                          }
                        }}
                        className={`flex-1 py-1.5 font-bold uppercase border transition-colors text-[10px] flex items-center justify-center gap-1 ${
                          activeConjuration?.ritualId === selectedRitual.id || suspendedConjurations[selectedRitual.id]
                            ? 'bg-amber-400 text-black border-yellow-200 hover:bg-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.8)]'
                            : activeConjuration && activeConjuration.ritualId !== selectedRitual.id
                              ? 'bg-gray-800 text-gray-500 border-gray-700 cursor-not-allowed'
                              : 'bg-purple-500 text-black border-purple-400 hover:bg-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.5)]'
                        }`}
                        disabled={!!activeConjuration && activeConjuration.ritualId !== selectedRitual.id}
                      >
                        <Zap size={12} />
                        {activeConjuration?.ritualId === selectedRitual.id || suspendedConjurations[selectedRitual.id]
                          ? 'Continuar Transe'
                          : 'Conjurar Ritual'}
                      </button>

                      {isSelectedRitualActive && onCancelConjuration && (
                        <button
                          onClick={() => {
                            onCancelConjuration();
                            setSelectedRitualId(null);
                          }}
                          className="px-3 bg-red-950/40 text-red-400 border border-red-500/30 hover:bg-red-900/60 hover:text-red-300 hover:border-red-500/60 transition-all flex items-center justify-center rounded"
                          title="Romper Transe (Cancelar)"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isOpen && wrapperRef.current && marcoDoRitual !== null && (
        <RitualPoderes
          key={marcoDoRitual}
          ficha={fichaNex}
          marco={marcoDoRitual}
          base={wrapperRef.current}
          onCirculo={setCirculoVisivel}
          onAprender={(id) => aprenderPoder({ marco: marcoDoRitual, id })}
          onFim={aoFimDoRitual}
        />
      )}

      <AlertDialog
        open={Boolean(pendingRemoveRitual)}
        onOpenChange={(open) => {
          if (!open) setPendingRemoveRitual(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover ritual?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação remove permanentemente o ritual {pendingRemoveRitualName}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pendingRemoveRitual) return;
                const ritualId = pendingRemoveRitual.id;
                setPendingRemoveRitual(null);
                if (selectedRitualId === ritualId) {
                  setSelectedRitualId(null);
                }
                onRemoveRitual(ritualId);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmarRecuo} onOpenChange={setConfirmarRecuo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Recuar o NEX?</AlertDialogTitle>
            <AlertDialogDescription>
              O personagem perde os PV e PD dos {nex.valor}% e o poder {poderPerdido?.nome}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={recuarNex}>Recuar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </>
  );
}
