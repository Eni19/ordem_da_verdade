import { Plus, Trash2 } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import anime from 'animejs';
import { PERICIA_DICE } from '@/utils/dice';
type AttributeKey = 'físico' | 'mental' | 'emoção';

interface Pericia {
  id: string;
  name: string;
  training: number; // faces do dado da perícia (4-12)
  isGeneric?: boolean;
}

interface PericiasProps {
  pericias: Pericia[];
  onAddPericia: () => void;
  onUpdatePericia: (id: string, field: keyof Pericia, value: string | number) => void;
  onDeletePericia: (id: string) => void;
  onRollPericia: (id: string, attribute: AttributeKey, bonusDiceSides?: number[]) => void;
  onReorderPericias?: (draggedId: string, targetId: string) => void;
}

const ATTRIBUTE_OPTIONS: Array<{ value: AttributeKey; label: string }> = [
  { value: 'físico', label: 'Fisico' },
  { value: 'mental', label: 'Mental' },
  { value: 'emoção', label: 'Emocao' },
];

// Menu de rolagem aberto: atributo e dados extras escolhidos antes de rolar
interface PendingPericiaRoll {
  periciaId: string;
  attribute: AttributeKey;
  bonusDice: number[];
}

const BONUS_DICE = [4, 6, 8, 10, 12] as const;
const MAX_BONUS_DICE = 4;

const TRAINING_OPTIONS: Array<{ value: number; label: string }> = PERICIA_DICE.map((die) => ({
  value: die,
  label: `1d${die}`,
}));

function DraggablePericiaItem({
  pericia,
  draggedPericiaId,
  setDraggedPericiaId,
  pendingRoll,
  setPendingRoll,
  isAffected,
  isGeneric,
  adjustedTraining,
  isEffectivelyUntrained,
  onUpdatePericia,
  onRollPericia,
  onDeletePericia,
  onReorderPericias,
}: {
  pericia: Pericia;
  draggedPericiaId: string | null;
  setDraggedPericiaId: (id: string | null) => void;
  pendingRoll: PendingPericiaRoll | null;
  setPendingRoll: React.Dispatch<React.SetStateAction<PendingPericiaRoll | null>>;
  isAffected: boolean;
  isGeneric: boolean;
  adjustedTraining: number;
  isEffectivelyUntrained: boolean;
  onUpdatePericia: (id: string, field: keyof Pericia, value: string | number) => void;
  onRollPericia: (id: string, attribute: AttributeKey, bonusDiceSides?: number[]) => void;
  onDeletePericia: (id: string) => void;
  onReorderPericias?: (draggedId: string, targetId: string) => void;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startY = useRef(0);
  const currentTy = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'SELECT' ||
      target.tagName === 'BUTTON' ||
      target.closest('button')
    ) {
      return;
    }

    isDragging.current = true;
    startY.current = e.clientY;
    currentTy.current = 0;

    setDraggedPericiaId(pericia.id);

    if (elRef.current) {
      elRef.current.setPointerCapture(e.pointerId);
      elRef.current.style.zIndex = '50';
      anime({
        targets: elRef.current,
        scale: 1.02,
        boxShadow: isAffected
          ? '0 0 15px rgba(168,85,247,0.5)'
          : '0 0 15px rgba(255, 23, 68, 0.4)',
        duration: 50,
        easing: 'easeOutQuad',
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !elRef.current) return;
    const dy = e.clientY - startY.current;
    currentTy.current = dy;
    anime.set(elRef.current, { translateY: currentTy.current });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !elRef.current) return;
    isDragging.current = false;

    elRef.current.releasePointerCapture(e.pointerId);
    elRef.current.style.zIndex = '1';

    setDraggedPericiaId(null);

    anime({
      targets: elRef.current,
      scale: 1,
      translateY: 0,
      boxShadow: '0 0 0px rgba(0,0,0,0)',
      duration: 400,
      easing: 'easeOutElastic(1, .8)',
    });

    const parent = elRef.current.parentElement;
    if (parent && onReorderPericias) {
      const myRect = elRef.current.getBoundingClientRect();
      const myCenter = myRect.top + myRect.height / 2;

      const children = Array.from(parent.children) as HTMLElement[];
      let targetId: string | null = null;

      for (const child of children) {
        if (child === elRef.current) continue;
        const rect = child.getBoundingClientRect();
        if (myCenter > rect.top && myCenter < rect.bottom) {
          targetId = child.getAttribute('data-pericia-id');
          break;
        }
      }

      if (targetId && targetId !== pericia.id) {
        onReorderPericias(pericia.id, targetId);
      }
    }
  };

  const isRollMenuActive = pendingRoll?.periciaId === pericia.id;
  const isAnotherDragging = draggedPericiaId && draggedPericiaId !== pericia.id;

  return (
    <div
      ref={elRef}
      data-pericia-id={pericia.id}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`group border p-2 space-y-2 flex-shrink-0 transition-opacity duration-200 cursor-grab active:cursor-grabbing relative select-none ${
        isAnotherDragging ? 'opacity-40' : 'opacity-100'
      } ${
        isAffected
          ? `fear-affected-skill border-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.3)] ${
              isRollMenuActive ? 'bg-purple-500' : 'bg-purple-950/20 hover:bg-purple-900/40'
            }`
          : `border-primary ${isRollMenuActive ? 'bg-primary' : 'bg-black hover:bg-primary'}`
      }`}
      style={{ touchAction: 'none' }}
    >
      <div className="flex items-center gap-2 relative z-10">
        <input
          type="text"
          value={pericia.name}
          onChange={(e) => onUpdatePericia(pericia.id, 'name', e.target.value)}
          disabled={isGeneric}
          className={`flex-1 min-w-0 bg-transparent border font-display text-base focus:outline-none focus:ring-0 uppercase px-2 py-1 h-8 transition-colors duration-200 ${
            isGeneric ? 'cursor-not-allowed opacity-75' : ''
          } ${
            isRollMenuActive
              ? 'border-black text-black placeholder:text-black'
              : isAffected
              ? 'border-purple-500 text-purple-200 group-hover:border-purple-400 group-hover:text-purple-100 placeholder:text-purple-400'
              : 'border-primary text-primary group-hover:border-black group-hover:text-black group-hover:placeholder:text-black'
          }`}
          placeholder="Nome"
        />

        <div
          className={`w-24 sm:w-36 border text-sm sm:text-base p-1 focus:outline-none h-8 transition-colors duration-200 relative overflow-hidden ${
            isRollMenuActive
              ? isAffected
                ? 'bg-purple-500 border-black text-black'
                : 'bg-primary border-black text-black'
              : isAffected
              ? 'bg-purple-950/40 border-purple-500 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.3)] group-hover:bg-purple-900/50 group-hover:border-purple-400 group-hover:text-purple-100'
              : 'bg-input border-primary text-primary group-hover:bg-primary group-hover:border-black group-hover:text-black'
          }`}
        >
          {isEffectivelyUntrained ? (
            <span className={`h-full flex items-center text-xs ${isAffected ? 'text-purple-200' : ''}`}>
              Sem treino (1d4)
            </span>
          ) : (
            <select
              value={adjustedTraining}
              disabled={isAffected}
              onChange={(e) => onUpdatePericia(pericia.id, 'training', Number(e.target.value))}
              className={`w-full bg-transparent h-full outline-none ${
                isAffected ? 'text-purple-100 opacity-80 cursor-not-allowed' : ''
              }`}
            >
              {TRAINING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="bg-black text-primary">
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          onClick={() =>
            setPendingRoll((prev) =>
              prev?.periciaId === pericia.id ? null : { periciaId: pericia.id, attribute: 'físico', bonusDice: [] }
            )
          }
          className={`w-16 sm:w-20 h-8 font-bold uppercase text-sm sm:text-base border-2 transition-all ${
            isRollMenuActive
              ? isAffected
                ? 'bg-black text-purple-400 border-black hover:bg-black hover:text-purple-300'
                : 'bg-black text-primary border-black hover:bg-black hover:text-primary'
              : isAffected
              ? 'bg-purple-500 text-black border-purple-500 group-hover:bg-black group-hover:text-purple-400 group-hover:border-purple-500 hover:bg-black hover:text-purple-400'
              : 'bg-primary text-black border-primary group-hover:bg-black group-hover:text-primary group-hover:border-black hover:bg-black hover:text-primary'
          }`}
        >
          Rolar
        </button>

        {!isGeneric && (
          <button
            onClick={() => onDeletePericia(pericia.id)}
            className={`transition-colors p-0 flex-shrink-0 h-8 w-8 border flex items-center justify-center ${
              isRollMenuActive
                ? 'text-black border-black hover:text-secondary'
                : isAffected
                ? 'text-purple-300 border-purple-500 hover:text-purple-100 group-hover:text-purple-300 group-hover:border-purple-400'
                : 'text-primary border-primary hover:text-secondary group-hover:text-black group-hover:border-black'
            }`}
            aria-label="Remover pericia"
          >
            <Trash2 size={12} />
          </button>
        )}

        {isGeneric && <div className="h-8 w-8 flex-shrink-0" aria-hidden="true" />}
      </div>

      {pendingRoll?.periciaId === pericia.id && (
        <div
          className={`border p-2 space-y-2 ${
            isAffected ? 'border-purple-500/60 bg-purple-950/90' : 'border-primary/60 bg-black/70'
          }`}
        >
          {/* Dados extras: clique para adicionar; clique na etiqueta para remover */}
          <div className="flex items-center gap-1 flex-wrap">
            <span className={`text-[10px] font-mono uppercase tracking-wider mr-1 ${isAffected ? 'text-purple-300/70' : 'text-primary/70'}`}>
              Dado extra
            </span>
            {BONUS_DICE.map((sides) => (
              <button
                key={sides}
                type="button"
                onClick={() =>
                  setPendingRoll((prev) =>
                    prev && prev.bonusDice.length < MAX_BONUS_DICE ? { ...prev, bonusDice: [...prev.bonusDice, sides] } : prev
                  )
                }
                disabled={pendingRoll.bonusDice.length >= MAX_BONUS_DICE}
                title={
                  pendingRoll.bonusDice.length >= MAX_BONUS_DICE
                    ? `Limite de ${MAX_BONUS_DICE} dados extras`
                    : `Somar 1d${sides} ao teste`
                }
                className={`h-6 px-1.5 text-[11px] font-mono font-bold border transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                  isAffected
                    ? 'border-purple-500/50 text-purple-300 hover:bg-purple-500/20'
                    : 'border-primary/50 text-primary hover:bg-primary/20'
                }`}
              >
                +d{sides}
              </button>
            ))}
            {pendingRoll.bonusDice.map((sides, index) => (
              <button
                key={index}
                type="button"
                onClick={() =>
                  setPendingRoll((prev) =>
                    prev ? { ...prev, bonusDice: prev.bonusDice.filter((_, i) => i !== index) } : prev
                  )
                }
                title="Remover este dado"
                className={`h-6 px-1.5 text-[11px] font-mono font-bold ${
                  isAffected ? 'bg-purple-500 text-black' : 'bg-primary text-black'
                }`}
              >
                d{sides} ×
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {ATTRIBUTE_OPTIONS.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  onRollPericia(pericia.id, option.value, pendingRoll.bonusDice);
                  setPendingRoll(null);
                }}
                className={`h-8 px-2 text-sm uppercase font-bold border transition-all ${
                  isAffected
                    ? 'bg-black text-purple-300 border-purple-500 hover:bg-purple-500 hover:text-black'
                    : 'bg-black text-primary border-primary hover:bg-primary hover:text-black'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Pericias({
  pericias,
  onAddPericia,
  onUpdatePericia,
  onDeletePericia,
  onRollPericia,
  onReorderPericias,
}: PericiasProps) {
  const [pendingRoll, setPendingRoll] = useState<PendingPericiaRoll | null>(null);
  const [draggedPericiaId, setDraggedPericiaId] = useState<string | null>(null);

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

  return (
    <div className="card-occult flex flex-col gap-2 h-full min-h-0" ref={containerRef}>
      <div className="flex items-center justify-between flex-shrink-0">
        <h3 className="font-display text-2xl leading-[0.75] text-primary uppercase">Pericias</h3>
        <button
          onClick={onAddPericia}
          className="btn-occult text-sm px-2 py-1 flex items-center gap-1 flex-shrink-0"
        >
          <Plus size={12} />
          ADD
        </button>
      </div>

      <ScrollArea className="flex-1 border border-primary bg-black p-2 min-h-0">
        <div className="space-y-2 pr-3 pb-4">
          {pericias.length === 0 ? (
            <div className="flex items-center justify-center text-muted-foreground text-center py-4">
              <p className="font-mono text-xs">Adicione pericias para rolar testes.</p>
            </div>
          ) : (
            pericias.map((pericia) => {
              const isGeneric = pericia.isGeneric ?? false;
              const isAffected = false;
              const adjustedTraining = pericia.training;
              const isEffectivelyUntrained = isGeneric;

              return (
                <DraggablePericiaItem
                  key={pericia.id}
                  pericia={pericia}
                  draggedPericiaId={draggedPericiaId}
                  setDraggedPericiaId={setDraggedPericiaId}
                  pendingRoll={pendingRoll}
                  setPendingRoll={setPendingRoll}
                  isAffected={isAffected}
                  isGeneric={isGeneric}
                  adjustedTraining={adjustedTraining}
                  isEffectivelyUntrained={isEffectivelyUntrained}
                  onUpdatePericia={onUpdatePericia}
                  onRollPericia={onRollPericia}
                  onDeletePericia={onDeletePericia}
                  onReorderPericias={onReorderPericias}
                />
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
