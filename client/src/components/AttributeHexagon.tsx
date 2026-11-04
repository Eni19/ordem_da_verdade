import { useState, useEffect, useRef } from 'react';
import anime from 'animejs';
import { ATTRIBUTE_DICE } from '@/utils/dice';
import HoloDie from '@/components/HoloDie';
import { Minus, Plus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface AttributeHexagonProps {
  attribute: string;
  value: number; // faces do dado (4, 6, 8, 10, 12 ou 20)
  onChange: (value: number) => void;
  isFearAffected?: boolean;
  woundDie?: number | null; // Dado de Ferimento do atributo (d6/d8/d10), se houver
  woundColor?: string;
  woundLabel?: string; // nome do Ferimento (ex.: "Físico", "Mente")
  woundCount?: number;
  canIncreaseWound?: boolean;
  onWoundChange?: (delta: 1 | -1) => void;
}

const attributeLabels: Record<string, string> = {
  físico: 'Físico',
  mental: 'Mental',
  emoção: 'Emoção',
};

export default function AttributeHexagon({
  attribute,
  value,
  onChange,
  isFearAffected = false,
  woundDie = null,
  woundColor = '#ff1744',
  woundLabel = '',
  woundCount = 0,
  canIncreaseWound = true,
  onWoundChange,
}: AttributeHexagonProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmRemoveWound, setConfirmRemoveWound] = useState(false);
  const hexRef = useRef<HTMLDivElement>(null);
  const woundRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isFearAffected || !hexRef.current) return;

    // ==========================================
    // CONTROLE DE VELOCIDADE DAS PARTÍCULAS (animejs):
    // Altere o valor de 'anime.speed' abaixo para controlar a velocidade global de reprodução.
    // > 1 acelera as animações | entre 0 e 1 (ex: 0.4) desacelera, deixando o movimento mais lento e suave.
    // ==========================================
    (anime as any).speed = 0.38;

    const createParticle = () => {
      if (!hexRef.current) return;
      const particle = document.createElement('div');
      particle.className = 'absolute w-1 h-1 rounded-full pointer-events-none';

      // Select a random border: 0 = Top, 1 = Right, 2 = Bottom, 3 = Left
      const border = Math.floor(Math.random() * 4);
      let startX = 0;
      let startY = 0;
      let angle = 0;

      if (border === 0) { // Top
        startX = Math.random() * 100;
        startY = 0;
        angle = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3); // mostly up
      } else if (border === 1) { // Right
        startX = 100;
        startY = Math.random() * 100;
        angle = (Math.random() - 0.5) * (Math.PI / 3); // mostly right
      } else if (border === 2) { // Bottom
        startX = Math.random() * 100;
        startY = 100;
        angle = Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3); // mostly down
      } else { // Left
        startX = 0;
        startY = Math.random() * 100;
        angle = Math.PI + (Math.random() - 0.5) * (Math.PI / 3); // mostly left
      }

      // Center the 4px particle exactly on the border line
      particle.style.left = `calc(${startX}% - 2px)`;
      particle.style.top = `calc(${startY}% - 2px)`;

      // Add multiple shades of purple/magenta
      const colors = ['#c084fc', '#a855f7', '#d946ef', '#e879f9', '#818cf8', '#a78bfa'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      particle.style.backgroundColor = randomColor;

      hexRef.current.appendChild(particle);

      // Move outwards from the border + add a light upward drift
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

    // Particle creation (every 200ms for a more subtle look)
    const interval = setInterval(() => {
      createParticle();
    }, 150);

    return () => clearInterval(interval);
  }, [isFearAffected]);
  // Quando o Dado de Ferimento aparece ou muda, o quadradinho "surge" com um impacto
  const previousWoundDieRef = useRef(woundDie);
  useEffect(() => {
    const previous = previousWoundDieRef.current;
    previousWoundDieRef.current = woundDie;
    if (!woundDie || woundDie === previous || !woundRef.current) return;
    anime({
      targets: woundRef.current,
      scale: previous ? [1, 1.35, 1] : [0, 1.3, 1],
      rotate: previous ? [0, -8, 0] : [-25, 0],
      duration: 650,
      easing: 'easeOutBack',
    });
  }, [woundDie]);

  const handleSelect = (die: number) => {
    onChange(die);
    setIsEditing(false);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={hexRef}
        data-attribute-square={attribute}
        className={`relative w-full aspect-square max-w-24 md:max-w-28 mx-auto bg-black border-2 transition-all duration-200 cursor-pointer flex items-center justify-center ${isFearAffected
          ? 'border-purple-500 text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.5)] cursor-not-allowed'
          : 'border-primary hover:shadow-[0_0_10px_rgba(255,23,68,0.35)]'
          }`}
        onClick={() => {
          if (!isFearAffected) setIsEditing(true);
        }}
      >
        <HoloDie
          sides={value}
          color={isFearAffected ? '#a855f7' : '#ff1744'}
          className="absolute inset-0"
        />
        {/* Dado de Ferimento: quadrado menor no canto superior esquerdo, um pouco para fora.
            Clicar abre o ajuste (aumentar/diminuir) sem abrir a troca de dado do atributo. */}
        {woundDie && (
          <Popover onOpenChange={() => setConfirmRemoveWound(false)}>
            <PopoverTrigger asChild>
              <button
                ref={woundRef}
                type="button"
                onClick={(e) => e.stopPropagation()}
                className="group/wound absolute -top-2 -left-2 md:-top-3 md:-left-3 w-10 h-10 md:w-12 md:h-12 bg-black border-2 z-20 cursor-pointer"
                style={{ borderColor: woundColor, boxShadow: `0 0 8px ${woundColor}99` }}
                aria-label={`Ferimento ${woundLabel}: ${woundCount} (d${woundDie})`}
              >
                <HoloDie sides={woundDie} color={woundColor} className="absolute inset-0" />
                <span
                  className="absolute -top-7 left-0 px-2 py-0.5 text-[11px] leading-4 font-mono font-bold uppercase tracking-wide whitespace-nowrap text-black pointer-events-none opacity-0 group-hover/wound:opacity-100 transition-opacity shadow-[0_2px_6px_rgba(0,0,0,0.8)]"
                  style={{ backgroundColor: woundColor }}
                >
                  Ferimento
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="right"
              align="start"
              onClick={(e) => e.stopPropagation()}
              className="w-auto p-3 bg-black rounded-none border-2"
              style={{ borderColor: woundColor }}
            >
              <div className="font-display uppercase text-sm mb-2" style={{ color: woundColor }}>
                Ferimento {woundLabel}
              </div>
              {confirmRemoveWound ? (
                <div className="space-y-2">
                  <p className="text-xs text-white/90 max-w-[180px]">Remover este Ferimento completamente?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRemoveWound(false);
                        onWoundChange?.(-1);
                      }}
                      className="px-2 h-7 text-[11px] font-bold uppercase text-black"
                      style={{ backgroundColor: woundColor }}
                    >
                      Remover
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveWound(false)}
                      className="px-2 h-7 text-[11px] font-bold uppercase border hover:bg-white/10"
                      style={{ borderColor: woundColor, color: woundColor }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (woundCount <= 1 ? setConfirmRemoveWound(true) : onWoundChange?.(-1))}
                    className="w-7 h-7 border flex items-center justify-center hover:bg-white/10"
                    style={{ borderColor: woundColor, color: woundColor }}
                    aria-label="Diminuir Ferimento"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="font-mono font-bold text-sm min-w-[64px] text-center" style={{ color: woundColor }}>
                    {woundCount} · d{woundDie}
                  </span>
                  <button
                    type="button"
                    onClick={() => onWoundChange?.(1)}
                    disabled={!canIncreaseWound}
                    className="w-7 h-7 border flex items-center justify-center hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{ borderColor: woundColor, color: woundColor }}
                    aria-label="Aumentar Ferimento"
                    title={canIncreaseWound ? undefined : 'Limite de Ferimentos atingido'}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              )}
            </PopoverContent>
          </Popover>
        )}
        {isEditing && (
          <select
            value={value}
            onChange={(e) => handleSelect(Number(e.target.value))}
            onBlur={() => setIsEditing(false)}
            onKeyDown={(e) => e.key === 'Escape' && setIsEditing(false)}
            autoFocus
            style={{ fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}
            className="absolute bottom-1 w-[85%] bg-black/90 text-center text-base border border-primary outline-none text-primary z-10"
          >
            {ATTRIBUTE_DICE.map((die) => (
              <option key={die} value={die} className="bg-black text-primary">
                d{die}
              </option>
            ))}
          </select>
        )}
      </div>
      <span className={`text-base md:text-lg leading-none font-display uppercase tracking-wider font-bold ${isFearAffected ? 'text-purple-400' : 'text-primary'}`}>
        {attributeLabels[attribute]}
      </span>
    </div>
  );
}
