import { type ReactNode } from 'react';
import { Minus, Plus, Skull } from 'lucide-react';
import type { VitalityState } from '@/utils/vitality';

export interface VitalityHandlers {
  onDamage: (amount: number) => void;
  onHeal: (amount: number) => void;
  onSetCurrent: (value: number) => void; // correção manual
  onSetMax: (value: number) => void;
  onResolveInjuryTest: () => void;
  onSetTerminal: (terminal: boolean) => void;
}

interface VitalityTrackerProps extends VitalityHandlers {
  vitality: VitalityState;
  aside?: ReactNode; // à direita dos quadrados de PV, acima da barra
}

const numberStyle = { fontWeight: 700, fontFamily: "'Roboto Mono', monospace" };

export default function VitalityTracker({
  vitality,
  onDamage,
  onHeal,
  onSetCurrent,
  onSetMax,
  onResolveInjuryTest,
  onSetTerminal,
  aside,
}: VitalityTrackerProps) {
  const { hp, injuryTestPending, terminal } = vitality;

  const percent = (value: number) => (hp.max > 0 ? Math.max(0, Math.min(100, (value / hp.max) * 100)) : 0);

  return (
    <div className="space-y-1">
      {/* Título + estados */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="font-display text-lg leading-none text-primary uppercase">Vitalidade</label>
        <div className="flex items-center gap-2 flex-wrap justify-end">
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
            title="Correção manual dos PV atuais"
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

        {aside && <div className="ml-auto">{aside}</div>}
      </div>

      {/* Barra de PV */}
      <div className="pt-4">
        <div className="relative w-full bg-black border border-primary h-3">
          <div className="bg-primary h-full transition-all duration-300" style={{ width: `${percent(hp.current)}%` }} />
        </div>
      </div>
    </div>
  );
}
