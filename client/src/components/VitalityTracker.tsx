import { useRef } from 'react';
import { Minus, Plus, RotateCcw, Skull } from 'lucide-react';
import type { VitalityState } from '@/utils/vitality';

export interface VitalityHandlers {
  onDamage: (amount: number) => void;
  onHeal: (amount: number) => void;
  onSetCurrent: (value: number) => void; // correção manual: não gera Ferimentos
  onSetMax: (value: number) => void;
  onMoveHalfMarker: (value: number) => void;
  onReactivateHalfMarker: () => void;
  onResolveInjuryTest: () => void;
  onSetTerminal: (terminal: boolean) => void;
}

interface VitalityTrackerProps extends VitalityHandlers {
  vitality: VitalityState;
}

const numberStyle = { fontWeight: 700, fontFamily: "'Roboto Mono', monospace" };

export default function VitalityTracker({
  vitality,
  onDamage,
  onHeal,
  onSetCurrent,
  onSetMax,
  onMoveHalfMarker,
  onReactivateHalfMarker,
  onResolveInjuryTest,
  onSetTerminal,
}: VitalityTrackerProps) {
  const { hp, halfMarker, injuryTestPending, terminal } = vitality;
  const barRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const percent = (value: number) => (hp.max > 0 ? Math.max(0, Math.min(100, (value / hp.max) * 100)) : 0);

  const markerValueFromPointer = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    return Math.round(((clientX - rect.left) / rect.width) * hp.max);
  };

  const remainingToMarker = halfMarker?.active ? Math.max(0, hp.current - halfMarker.value) : null;

  return (
    <div className="space-y-1">
      {/* Título + estados */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="font-display text-lg leading-none text-primary uppercase">Vitalidade</label>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {(!halfMarker || !halfMarker.active) && (
            <button
              type="button"
              onClick={onReactivateHalfMarker}
              className="flex items-center gap-1 border border-yellow-500/70 text-yellow-400 hover:bg-yellow-500/10 hover:text-yellow-300 text-[10px] font-bold uppercase px-1.5 h-6 transition-colors"
              title="Inicia um novo período: o marco volta a ser a metade dos PV atuais"
            >
              <RotateCcw size={11} />
              Reativar marco
            </button>
          )}
          {injuryTestPending && (
            <span className="flex items-center gap-1 border border-yellow-500 bg-yellow-500/10 text-yellow-400 text-[10px] font-bold uppercase px-1.5 h-6 animate-pulse">
              Teste de Lesão pendente
              <button
                type="button"
                onClick={onResolveInjuryTest}
                className="ml-1 bg-yellow-500 text-black px-1 hover:bg-yellow-400"
                title="Marcar o Teste de Lesão como resolvido"
              >
                Resolvido
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={() => onSetTerminal(!terminal)}
            className={`flex items-center gap-1 border text-[10px] font-bold uppercase px-1.5 h-6 transition-colors ${
              terminal
                ? 'bg-primary border-primary text-black shadow-[0_0_10px_rgba(255,23,68,0.6)]'
                : 'border-primary/30 text-primary/40 hover:border-primary hover:text-primary'
            }`}
            title={terminal ? 'Condição terminal: fora de combate (clique para remover)' : 'Marcar condição terminal'}
          >
            <Skull size={12} />
            {terminal ? 'Terminal' : 'Ativo'}
          </button>
        </div>
      </div>

      <div className="flex justify-between items-end w-full gap-2 flex-wrap">
        {/* PV atuais / máximo + dano e cura */}
        <div className="flex gap-1 items-center flex-wrap">
          <div className="flex flex-col gap-1">
            <button
              onClick={() => onHeal(1)}
              className="btn-occult p-0.5 h-6 w-6 flex items-center justify-center"
              aria-label="Curar 1 PV"
              title="Curar 1 PV"
            >
              <Plus size={10} />
            </button>
            <button
              onClick={() => onDamage(1)}
              className="btn-occult p-0.5 h-6 w-6 flex items-center justify-center"
              aria-label="Sofrer 1 de dano"
              title="Sofrer 1 de dano"
            >
              <Minus size={10} />
            </button>
          </div>
          <input
            type="number"
            value={hp.current}
            onChange={(e) => onSetCurrent(parseInt(e.target.value) || 0)}
            title="Correção manual dos PV atuais (não gera Ferimentos)"
            style={numberStyle}
            className="w-12 h-10 bg-input border-2 border-primary text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary text-sm p-1"
            min="0"
            max={hp.max}
          />
          <span className="text-xs text-muted-foreground">/</span>
          <input
            type="number"
            value={hp.max}
            onChange={(e) => onSetMax(parseInt(e.target.value) || 0)}
            title="Vitalidade máxima"
            style={numberStyle}
            className="w-12 h-10 bg-input border-2 border-primary text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary text-sm p-1"
            min="0"
          />

        </div>

      </div>

      {/* Barra de PV com os Marcos */}
      <div className="pt-4">
        <div ref={barRef} className="relative w-full bg-black border border-primary h-3">
          <div className="bg-primary h-full transition-all duration-300" style={{ width: `${percent(hp.current)}%` }} />

          {/* Marco de Zero: fixo */}
          <div className="absolute -top-4 left-0 -translate-x-1/2 flex flex-col items-center pointer-events-none" title="Marco de Zero (fixo)">
            <span className="text-[9px] font-mono text-primary leading-none">0</span>
          </div>

          {/* Marco de Metade: arrastável */}
          {halfMarker && (
            <div
              className="absolute -top-4 bottom-[-4px] -translate-x-1/2 flex flex-col items-center touch-none select-none cursor-ew-resize group"
              style={{ left: `${percent(halfMarker.value)}%` }}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                const value = markerValueFromPointer(e.clientX);
                if (value !== null && value !== halfMarker.value) onMoveHalfMarker(value);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                e.currentTarget.releasePointerCapture(e.pointerId);
              }}
              title={
                halfMarker.active
                  ? `Marco de Metade em ${halfMarker.value} PV (arraste para ajustar)`
                  : `Marco de Metade consumido (${halfMarker.value} PV). Reative para um novo período.`
              }
            >
              <span
                className={`text-[9px] font-mono font-bold leading-none px-0.5 ${
                  halfMarker.active ? 'bg-yellow-400 text-black' : 'bg-zinc-700 text-zinc-300 line-through'
                }`}
              >
                {halfMarker.value}
              </span>
              <span
                className={`w-0.5 flex-1 ${halfMarker.active ? 'bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.8)]' : 'bg-zinc-500 opacity-60'}`}
              />
            </div>
          )}
        </div>

        <div className="mt-1 text-[10px] font-mono text-muted-foreground min-h-[18px]">
          {!halfMarker
            ? 'Marco de Metade indisponível (menos de 2 PV no início do período)'
            : halfMarker.active
              ? remainingToMarker === 0
                ? `No Marco de Metade (${halfMarker.value} PV)`
                : `Faltam ${remainingToMarker} PV para o Marco de Metade (${halfMarker.value})`
              : `Marco de Metade consumido (${halfMarker.value} PV)`}
        </div>
      </div>
    </div>
  );
}
