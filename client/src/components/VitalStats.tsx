import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef } from 'react';
import anime from 'animejs';
import TextMorph from './TextMorph';
import VitalityTracker, { type VitalityHandlers } from './VitalityTracker';
import type { VitalityState } from '@/utils/vitality';

interface FearTagChip {
  id: string;
  label: string;
}

interface VitalStatsProps {
  vitality: VitalityState;
  vitalityHandlers: VitalityHandlers;
  sanity: { current: number; max: number };
  onSanityChange: (field: 'current' | 'max', value: number) => void;
  fearTags?: FearTagChip[];
  onFearTagClick?: (id: string) => void;
}

export default function VitalStats({
  vitality,
  vitalityHandlers,
  sanity,
  onSanityChange,
  fearTags = [],
  onFearTagClick,
}: VitalStatsProps) {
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
      {/* Vitalidade: PV, Marcos de Ferimento e Ferimentos */}
      <VitalityTracker vitality={vitality} {...vitalityHandlers} />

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
            {fearTags.length > 0 && (
              <div className="ml-1 flex-1 min-w-0 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pr-6">
                <div className="flex gap-1 w-max items-center h-full">
                  {fearTags.map((tag) => (
                    <button
                      key={tag.id}
                      onClick={() => onFearTagClick?.(tag.id)}
                      className="h-10 px-1.5 flex items-center bg-purple-950/20 border border-purple-500 hover:bg-purple-500/20 transition-colors whitespace-nowrap overflow-hidden"
                    >
                      <div 
                        className="relative z-10 h-full w-full flex items-center justify-center"
                        style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.8)' }}
                      >
                        <TextMorph 
                          words={(tag.label || '').replace(/^(\d+º?|[\s-:])+/gi, '').trim()}
                          color="#e9d5ff" 
                          font={{ fontFamily: "HomeVideo, sans-serif", fontSize: '11px', fontWeight: 'normal', letterSpacing: '0.05em', textTransform: 'uppercase' }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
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
