import { Brain, Minus, Plus } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import anime from 'animejs';
import VitalityTracker, { type VitalityHandlers } from './VitalityTracker';
import type { VitalityState } from '@/utils/vitality';
import { formatDice, gradeInfo, totalDice, type SanityState } from '@/utils/sanity';

interface VitalStatsProps {
  vitality: VitalityState;
  vitalityHandlers: VitalityHandlers;
  sanity: { current: number; max: number };
  onSanityChange: (field: 'current' | 'max', value: number) => void;
  vitalityAside?: ReactNode; // ao lado dos quadrados de PV (pontos de defesa)
  sanityReserve: SanityState;
  onOpenSanityTest: () => void;
}

export default function VitalStats({
  vitality,
  vitalityHandlers,
  sanity,
  onSanityChange,
  vitalityAside,
  sanityReserve,
  onOpenSanityTest,
}: VitalStatsProps) {
  const grade = gradeInfo(sanityReserve.grade);
  const reserveCount = totalDice(sanityReserve.dice);
  const sanityPercent = sanity.max > 0 ? (sanity.current / sanity.max) * 100 : 0;

  const sanityBarRef = useRef<HTMLDivElement>(null);
  const prevSanityRef = useRef(sanity.current);

  useEffect(() => {
    if (sanity.current < prevSanityRef.current && sanityBarRef.current) {
      anime({
        targets: sanityBarRef.current,
        backgroundColor: ['#93c5fd', '#1E3A8A'], // flash light blue when taking mental damage
        duration: 800,
        easing: 'easeOutElastic(1, .8)'
      });
    } else if (sanity.current > prevSanityRef.current && sanityBarRef.current) {
      anime({
        targets: sanityBarRef.current,
        backgroundColor: ['#3b82f6', '#1E3A8A'], // flash stronger blue when healing
        duration: 800,
        easing: 'easeOutExpo'
      });
    }
    prevSanityRef.current = sanity.current;
  }, [sanity.current]);



  return (
    <div className="card-occult space-y-3">
      {/* Vitalidade: PV */}
      <VitalityTracker vitality={vitality} {...vitalityHandlers} aside={vitalityAside} />

      {/* Determinação */}
      <div className="space-y-1">
        <div className="flex justify-between items-center">
          <label className="font-display text-lg leading-none text-primary uppercase block">Determinação</label>
        </div>
        <div className="flex justify-between items-end w-full">
          <div className="flex gap-1 items-center">
            <div className="flex flex-col gap-1">
              <button
                onClick={() => onSanityChange('current', sanity.current + 1)}
                className="btn-occult p-0.5 h-6 w-6 flex items-center justify-center"
                aria-label="Aumentar determinação atual"
              >
                <Plus size={10} />
              </button>
              <button
                onClick={() => onSanityChange('current', Math.max(0, sanity.current - 1))}
                className="btn-occult p-0.5 h-6 w-6 flex items-center justify-center"
                aria-label="Diminuir determinação atual"
              >
                <Minus size={10} />
              </button>
            </div>
            <input
              type="number"
              value={sanity.current}
              onChange={(e) => onSanityChange('current', parseInt(e.target.value) || 0)}
              style={{ fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}
              className="w-12 h-10 bg-input border-2 border-primary text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary text-sm p-1"
              min="0"
            />
            <span className="text-xs text-muted-foreground">/</span>
            <input
              type="number"
              value={sanity.max}
              onChange={(e) => onSanityChange('max', parseInt(e.target.value) || 0)}
              style={{ fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}
              className="w-12 h-10 bg-input border-2 border-primary text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary text-sm p-1"
              min="0"
            />
          </div>

          {/* Sanidade: grau, reserva e o teste (ao lado da Determinação, como a defesa na vitalidade) */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="text-right leading-tight min-w-0">
              <div className="font-display text-sm uppercase text-primary/80 leading-none truncate">
                {sanityReserve.ruptured ? 'Ruptura' : grade.name}
              </div>
              <div
                className={`text-[10px] font-mono mt-0.5 truncate ${reserveCount ? 'text-white/55' : 'text-yellow-400'}`}
                title="Reserva de Sanidade"
              >
                {reserveCount ? formatDice(sanityReserve.dice) : 'reserva vazia'}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSanityTest}
              disabled={sanityReserve.ruptured}
              className="btn-occult h-10 px-2.5 py-0 flex items-center gap-1.5 text-[11px] uppercase disabled:opacity-40"
              title="Teste de sanidade: apostar dados da reserva contra o horror"
            >
              <Brain size={14} />
              <span className="hidden sm:inline">Teste de sanidade</span>
              <span className="sm:hidden">Sanidade</span>
            </button>
          </div>
        </div>

        <div className="w-full bg-black border border-primary h-3 overflow-hidden">
          <div
            ref={sanityBarRef}
            className="h-full transition-all duration-300 bg-[#1E3A8A]"
            style={{ width: `${sanityPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
