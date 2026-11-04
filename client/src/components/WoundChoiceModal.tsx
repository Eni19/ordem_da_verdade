import { useEffect, useRef, useState } from 'react';
import anime from 'animejs';
import HoloDie from '@/components/HoloDie';
import { MAX_WOUNDS, WOUND_LABELS, getWoundDie, totalWounds, type WoundAttribute, type Wounds } from '@/utils/vitality';

interface WoundChoiceModalProps {
  wounds: Wounds;
  pendingCount: number; // Ferimentos aguardando escolha (inclui o atual)
  onChoose: (attribute: WoundAttribute) => void;
}

export const WOUND_COLORS: Record<WoundAttribute, string> = {
  físico: '#ff1744',
  mental: '#3b82f6',
};

// Quadrado de atributo que recebe o Ferimento (o quadrado "Mental" recebe os Ferimentos de Mente)
const targetSquare = (attribute: WoundAttribute) =>
  document.querySelector<HTMLElement>(`[data-attribute-square="${attribute}"]`);

function spawnParticle(x: number, y: number, color: string, spread: number, duration: number) {
  const p = document.createElement('div');
  p.className = 'hope-particle';
  p.style.left = `${x}px`;
  p.style.top = `${y}px`;
  p.style.background = color;
  p.style.boxShadow = `0 0 8px 2px ${color}`;
  document.body.appendChild(p);
  const angle = Math.random() * Math.PI * 2;
  const distance = spread * (0.4 + Math.random() * 0.6);
  anime({
    targets: p,
    translateX: Math.cos(angle) * distance,
    translateY: Math.sin(angle) * distance,
    scale: [1.2, 0],
    opacity: [1, 0],
    duration,
    easing: 'easeOutExpo',
    complete: () => p.remove(),
  });
}

export default function WoundChoiceModal({ wounds, pendingCount, onChoose }: WoundChoiceModalProps) {
  const [closing, setClosing] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const nextIndex = totalWounds(wounds) + 1;

  // Entrada da janela (também a cada novo Ferimento pendente)
  useEffect(() => {
    if (closing || !overlayRef.current || !panelRef.current) return;
    anime.set(overlayRef.current, { opacity: 1 });
    anime({ targets: overlayRef.current, opacity: [0, 1], duration: 250, easing: 'linear' });
    anime({
      targets: panelRef.current,
      opacity: [0, 1],
      scale: [0.85, 1],
      translateY: [20, 0],
      duration: 450,
      easing: 'easeOutBack',
    });
  }, [pendingCount, closing]);

  // Impacto no quadrado do atributo quando o Ferimento chega
  const playImpact = (attribute: WoundAttribute) => {
    const target = targetSquare(attribute);
    if (!target) return;
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior });
    const color = WOUND_COLORS[attribute];
    const rect = target.getBoundingClientRect();
    // O Dado de Ferimento fica no canto superior esquerdo do quadrado
    const x = rect.left + 10;
    const y = rect.top + 10;
    for (let i = 0; i < 26; i++) spawnParticle(x, y, color, 70, 700 + Math.random() * 400);
    anime({
      targets: target,
      translateX: [0, -6, 6, -4, 4, 0],
      duration: 420,
      easing: 'easeInOutSine',
    });
    anime({
      targets: target,
      boxShadow: [`0 0 0px 0px ${color}`, `0 0 28px 6px ${color}`, `0 0 0px 0px ${color}`],
      duration: 900,
      easing: 'easeOutQuad',
      complete: () => target.style.removeProperty('box-shadow'),
    });
  };

  const handleChoose = (attribute: WoundAttribute) => {
    if (closing) return;
    setClosing(true);
    // A janela some e o Ferimento aparece no atributo com o impacto
    anime({
      targets: overlayRef.current,
      opacity: 0,
      duration: 220,
      easing: 'linear',
      complete: () => {
        setClosing(false);
        onChoose(attribute);
        playImpact(attribute);
      },
    });
  };

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-[120] flex items-center justify-center p-4 ${closing ? 'pointer-events-none' : ''}`}
    >
      {/* Fundo com pulsação vermelha */}
      <div className="absolute inset-0 bg-black/85 backdrop-blur-sm" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(255,23,68,0.18)_0%,_transparent_65%)] animate-pulse pointer-events-none" />

      <div
        ref={panelRef}
        className="relative bg-black border-2 border-primary max-w-lg w-full shadow-[0_0_40px_rgba(255,23,68,0.35)]"
      >
        {/* Faixa de título */}
        <div className="border-b-2 border-primary bg-primary/10 px-6 py-4 text-center">
          <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary/70">Marco atravessado</div>
          <h4 className="font-display text-3xl text-primary uppercase leading-none mt-1 drop-shadow-[0_0_8px_rgba(255,23,68,0.6)]">
            Ferimento
          </h4>
        </div>

        <div className="px-6 py-5">
          {/* Ferimentos atuais + o que está chegando */}
          <div className="flex items-center justify-center gap-2 mb-2">
            {Array.from({ length: MAX_WOUNDS }, (_, i) => {
              const attribute: WoundAttribute | null =
                i < wounds.físico ? 'físico' : i < wounds.físico + wounds.mental ? 'mental' : null;
              const isIncoming = i === nextIndex - 1;
              return (
                <div
                  key={i}
                  className={`w-8 h-8 border-2 flex items-center justify-center text-[10px] font-mono font-bold ${
                    isIncoming ? 'border-white text-white animate-pulse' : attribute ? 'text-black' : 'border-white/15 text-white/20'
                  }`}
                  style={attribute ? { backgroundColor: WOUND_COLORS[attribute], borderColor: WOUND_COLORS[attribute] } : undefined}
                >
                  {attribute ? (attribute === 'físico' ? 'F' : 'M') : isIncoming ? '?' : ''}
                </div>
              );
            })}
          </div>
          <p className="text-sm text-white/80 text-center">
            Escolha onde o personagem recebe o Ferimento <span className="text-white font-bold">{nextIndex}/{MAX_WOUNDS}</span>.
          </p>
          {pendingCount > 1 && (
            <p className="text-xs text-yellow-400 text-center mt-1">
              Ainda faltam {pendingCount - 1} outro(s) Ferimento(s) para escolher.
            </p>
          )}

          <div className="grid grid-cols-2 gap-4 mt-5">
            {(Object.keys(WOUND_LABELS) as WoundAttribute[]).map((attribute) => {
              const color = WOUND_COLORS[attribute];
              const count = wounds[attribute];
              const nextDie = getWoundDie(count + 1);
              return (
                <button
                  key={attribute}
                  type="button"
                  disabled={closing}
                  onClick={() => handleChoose(attribute)}
                  className="group relative border-2 bg-black pt-3 pb-4 flex flex-col items-center gap-1 transition-all duration-200 hover:-translate-y-1 disabled:opacity-60"
                  style={{ borderColor: color, boxShadow: `inset 0 0 24px ${color}22` }}
                  onMouseEnter={(e) => (e.currentTarget.style.boxShadow = `inset 0 0 30px ${color}55, 0 0 18px ${color}88`)}
                  onMouseLeave={(e) => (e.currentTarget.style.boxShadow = `inset 0 0 24px ${color}22`)}
                >
                  <div className="relative w-20 h-20">
                    {nextDie && <HoloDie sides={nextDie} color={color} className="absolute inset-0" />}
                  </div>
                  <span className="font-display text-2xl uppercase leading-none" style={{ color }}>
                    {WOUND_LABELS[attribute]}
                  </span>
                  <span className="text-[11px] font-mono text-white/70">
                    {count} → {count + 1} Ferimento(s)
                  </span>
                  <span
                    className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 mt-1 text-black"
                    style={{ backgroundColor: color }}
                  >
                    Dado de Ferimento d{nextDie}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
