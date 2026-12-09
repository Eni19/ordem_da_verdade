import { useState, useEffect, useRef } from 'react';
import { Settings2, Shield, ShieldHalf, Wind, Swords } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import anime from 'animejs';
import type { DefenseType, DefenseEligibility } from '@/utils/activeDefenseLogic';
import { DefensiveReactionOverlay } from '@/components/DefensiveReactionOverlay';

export type EvasionProtection = 'none' | 'light' | 'heavy';

const DEFENSE_META: Record<DefenseType, { label: string; icon: typeof Shield }> = {
  bloqueio: { label: 'Bloqueio', icon: ShieldHalf },
  esquiva: { label: 'Esquiva', icon: Wind },
  aparar: { label: 'Aparar', icon: Swords },
};

interface EvasionPanelProps {
  agility: number;
  protectionBonus: number;
  defensiveCharges: number;
  maxDefensiveCharges: number;
  evasionPenalty?: number;
  isEvasionAffected?: boolean;
  areChargesDisabled?: boolean;
  onDefensiveChargesChange: (value: number) => void;
  onMaxDefensiveChargesChange: (value: number) => void;
  onOpenActiveDefense?: (type: DefenseType) => void;
  defenseEligibility?: Record<DefenseType, DefenseEligibility>;
  variant?: 'card' | 'inline'; // inline: só rótulo + pontos, ao lado dos PV
}

const MAX_POSSIBLE_CHARGES = 6;

export default function EvasionPanel({
  agility,
  protectionBonus,
  defensiveCharges,
  maxDefensiveCharges,
  evasionPenalty = 0,
  isEvasionAffected = false,
  areChargesDisabled = false,
  onDefensiveChargesChange,
  onMaxDefensiveChargesChange,
  onOpenActiveDefense,
  defenseEligibility,
  variant = 'card',
}: EvasionPanelProps) {
  const [configOpen, setConfigOpen] = useState(false);

  const [overlayOpen, setOverlayOpen] = useState(false);
  const [pendingChargeIndex, setPendingChargeIndex] = useState<number | null>(null);

  // O valor numérico da Evasão saiu do painel por enquanto (o quadro fica vazio),
  // mas continua calculado na ficha para a defesa ativa.
  void agility;
  void protectionBonus;
  void evasionPenalty;
  const filledCount = Array.from({ length: maxDefensiveCharges }).filter((_, i) => (defensiveCharges & (1 << i)) !== 0).length;
  const affected = isEvasionAffected || areChargesDisabled;
  // Com mais de 3 pontos eles quebram em duas linhas: ficam menores para caber no painel
  const compact = maxDefensiveCharges > 3;
  const accent = affected ? '#c084fc' : '#ACBFA4';

  const handleChargeClick = (index: number) => {
    const isFilled = (defensiveCharges & (1 << index)) !== 0;
    if (isFilled) {
      setPendingChargeIndex(index);
      setOverlayOpen(true);
    } else {
      const chargeMask = 1 << index;
      onDefensiveChargesChange(defensiveCharges | chargeMask);
    }
  };

  const handleSelectReaction = (type: DefenseType) => {
    if (pendingChargeIndex !== null) {
      const chargeMask = ~(1 << pendingChargeIndex);
      onDefensiveChargesChange(defensiveCharges & chargeMask);
    }
    if (onOpenActiveDefense) {
      onOpenActiveDefense(type);
    }
  };

  // inside EvasionPanel:
  const hexRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if ((!isEvasionAffected && !areChargesDisabled) || !hexRef.current) return;

    (anime as any).speed = 0.38;

    const createParticle = () => {
      if (!hexRef.current) return;
      const particle = document.createElement('div');
      particle.className = 'absolute w-1 h-1 rounded-full pointer-events-none z-20';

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

      hexRef.current.appendChild(particle);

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
        }
      });
    };

    const interval = setInterval(() => {
      createParticle();
    }, 150);

    return () => clearInterval(interval);
  }, [isEvasionAffected, areChargesDisabled]);

  const configPopover = (
    <Popover open={configOpen} onOpenChange={setConfigOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`flex items-center justify-center w-5 h-5 rounded-sm border transition-all ${affected
            ? 'border-purple-500 bg-purple-500 text-black hover:bg-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.5)]'
            : 'border-primary bg-primary text-black hover:bg-primary/80 shadow-[0_0_8px_rgba(255,23,68,0.4)]'
            }`}
          aria-label="Configurar pontos de defesa"
          title="Configurar pontos de defesa"
        >
          <Settings2 size={12} className="stroke-[2.5]" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 border-primary bg-black text-white p-3">
        <div className="space-y-3">
          <div className={`font-display text-xs uppercase mb-2 ${areChargesDisabled ? 'text-purple-300' : 'text-primary'}`}>Pontos de defesa</div>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: MAX_POSSIBLE_CHARGES }).map((_, index) => {
              const chargeCount = index + 1;
              const isActive = chargeCount === maxDefensiveCharges;

              return (
                <button
                  key={chargeCount}
                  type="button"
                  disabled={areChargesDisabled}
                  onClick={() => onMaxDefensiveChargesChange(chargeCount)}
                  className={`border py-2 text-xs uppercase transition-all flex items-center justify-center ${areChargesDisabled
                    ? isActive
                      ? 'border-purple-500 bg-purple-500 text-black'
                      : 'border-purple-500/30 bg-black/70 text-purple-200/60 cursor-not-allowed'
                    : isActive
                      ? 'border-primary bg-primary text-black'
                      : 'border-primary/40 bg-black text-primary hover:border-primary hover:bg-primary/10'
                    }`}
                >
                  {chargeCount}
                </button>
              );
            })}
          </div>
          {areChargesDisabled && <div className="text-[10px] text-purple-200/80 uppercase mt-2">Sem reações ou pontos de defesa</div>}
        </div>
      </PopoverContent>
    </Popover>
  );

  const reactionOverlay = defenseEligibility && (
    <DefensiveReactionOverlay
      open={overlayOpen}
      onOpenChange={setOverlayOpen}
      onSelectReaction={handleSelectReaction}
      defenseEligibility={defenseEligibility}
    />
  );

  const points = Array.from({ length: maxDefensiveCharges }).map((_, index) => {
    const isFilled = (defensiveCharges & (1 << index)) !== 0;
    return (
      <button
        key={index}
        type="button"
        disabled={areChargesDisabled}
        onClick={() => handleChargeClick(index)}
        className={`defense-point ${compact || variant === 'inline' ? 'is-compact' : ''} ${isFilled ? 'is-filled' : ''} ${areChargesDisabled ? 'cursor-not-allowed' : ''}`}
        title={isFilled ? 'Gastar ponto de defesa' : 'Recuperar ponto de defesa'}
        aria-label={isFilled ? 'Ponto de defesa disponível' : 'Ponto de defesa gasto'}
      >
        <span className="defense-point-core" />
      </button>
    );
  });

  // Ao lado dos quadrados de vitalidade: rótulo, contagem/ajuste e os pontos numa fileira
  if (variant === 'inline') {
    return (
      <div
        className={`relative flex items-center gap-3 px-2 py-1 transition-colors ${affected ? 'bg-purple-950/30 shadow-[0_0_15px_rgba(168,85,247,0.3)]' : ''}`}
        style={{ '--evasion-accent': accent } as CSSProperties}
      >
        {affected && <div ref={hexRef} className="absolute inset-0 pointer-events-none" />}
        <div className="flex flex-col items-end gap-1">
          <span className="font-display text-sm uppercase tracking-widest leading-none" style={{ color: accent }}>
            Defesa
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] tracking-wider" style={{ color: accent, opacity: 0.7 }}>
              {filledCount}/{maxDefensiveCharges}
            </span>
            {configPopover}
          </div>
        </div>
        <div className="flex items-center gap-x-3.5 pr-1">{points}</div>
        {reactionOverlay}
      </div>
    );
  }

  return (
    <div
      className={`card-occult relative group pb-3 px-3 pt-3 flex flex-col gap-2 flex-1 transition-colors ${affected ? 'border-purple-500/60 bg-purple-950/20 shadow-[0_0_15px_rgba(168,85,247,0.3)]' : ''}`}
      style={{ '--evasion-accent': accent } as CSSProperties}
    >
      {/* Container de partículas aninhado para permitir vazamento controlado sem gerar barras de rolagem */}
      {affected && (
        <div
          className="absolute pointer-events-none overflow-hidden z-20"
          style={{ left: '-40px', top: '-40px', right: '-12px', bottom: '-12px' }}
        >
          <div
            ref={hexRef}
            className="absolute pointer-events-none"
            style={{ left: '40px', top: '40px', right: '12px', bottom: '12px' }}
          />
        </div>
      )}

      {/* Header */}
      <div className="flex justify-between items-center pl-1 pr-0.5 relative z-10">
        <h3 className="font-display text-sm uppercase tracking-widest" style={{ color: accent }}>
          Defesa
        </h3>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-wider" style={{ color: accent, opacity: 0.7 }}>
            {filledCount}/{maxDefensiveCharges}
          </span>
          {configPopover}
        </div>
      </div>

      {/* Pontos de defesa ocupando todo o painel */}
      <div className="relative flex-1 min-h-[56px] flex z-10">
        <div
          className={`flex-1 min-w-0 flex items-center justify-center px-3 border bg-black/40 shadow-[inset_0_0_15px_rgba(0,0,0,0.8)] ${compact ? 'py-2' : 'py-3'}`}
          style={{ borderColor: `color-mix(in srgb, ${accent} 22%, transparent)` }}
        >
          {/* Com mais de 3 pontos, duas fileiras equilibradas (ex.: 3 + 3, 3 + 2) */}
          <div
            className={`flex flex-wrap items-center justify-center gap-x-5 ${compact ? 'gap-y-3' : ''}`}
            style={compact ? { maxWidth: Math.ceil(maxDefensiveCharges / 2) * 22 + (Math.ceil(maxDefensiveCharges / 2) - 1) * 20 + 1 } : undefined}
          >
          {points}
          </div>
        </div>
      </div>

      {reactionOverlay}
    </div>
  );
}
