import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import anime from 'animejs';
import VitalityTracker, { type VitalityHandlers } from './VitalityTracker';
import type { VitalityState } from '@/utils/vitality';
import type { CenaTipo } from '@/utils/cena';
import { SceneButton, ScenePicker } from './SceneButton';

interface VitalStatsProps {
  vitality: VitalityState;
  vitalityHandlers: VitalityHandlers;
  sanity: { current: number; max: number };
  onSanityChange: (field: 'current' | 'max', value: number) => void;
  cenaAtual: CenaTipo | null;
  onNovaCena: (tipo: CenaTipo) => void;
  onEncerrarCena: () => void;
}

export default function VitalStats({
  vitality,
  vitalityHandlers,
  sanity,
  onSanityChange,
  cenaAtual,
  onNovaCena,
  onEncerrarCena,
}: VitalStatsProps) {
  const [escolhendoCena, setEscolhendoCena] = useState(false);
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
    <div className="card-occult relative space-y-3">
      {/* Vitalidade: PV */}
      <VitalityTracker
        vitality={vitality}
        {...vitalityHandlers}
        aside={<SceneButton atual={cenaAtual} onAbrir={() => setEscolhendoCena(true)} />}
      />
      <ScenePicker
        open={escolhendoCena}
        atual={cenaAtual}
        onEncerrar={() => {
          setEscolhendoCena(false);
          onEncerrarCena();
        }}
        onFechar={() => setEscolhendoCena(false)}
        onEscolher={(tipo) => {
          setEscolhendoCena(false);
          onNovaCena(tipo);
        }}
      />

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
