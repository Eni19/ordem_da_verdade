// Teste de Sanidade sem o tórax 3D (navegador sem WebGL). Com WebGL o teste acontece dentro do
// quadro do tórax (InsanityPanel). Regras em docs/regras/engenharia-reversa/13-insanidade.md:
// o jogador aposta pelo menos 1 dado (sai da reserva), rola e compara de cabeça a soma com o
// Dado de Horror do mestre. A rolagem é a mesma dos rolos (SanityReels).

import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { canBet, diceEntries, formatDice, gradeInfo, rollBet, totalDice, type SanityDice, type SanityState } from '@/utils/sanity';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { DIE_NEON } from '@/components/thoraxScene';
import SanityReels from '@/components/SanityReels';

interface SanityTestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sanity: SanityState;
  onBet: (bet: SanityDice) => void; // tira os dados apostados da reserva
}

export default function SanityTestDialog({ open, onOpenChange, sanity, onBet }: SanityTestDialogProps) {
  const [bet, setBet] = useState<SanityDice>({});
  const [rolls, setRolls] = useState<Array<{ sides: number; value: number }> | null>(null);
  const [finished, setFinished] = useState(false);
  const entries = diceEntries(sanity.dice);
  const grade = gradeInfo(sanity.grade);

  useEffect(() => {
    if (!open) return;
    setRolls(null);
    setFinished(false);
    const first = diceEntries(sanity.dice)[0];
    setBet(first ? { [first[0]]: 1 } : {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const busy = !!rolls && !finished;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onOpenChange]);

  const changeBet = (sides: number, delta: number) => {
    setBet((b) => ({ ...b, [sides]: Math.max(0, Math.min(sanity.dice[sides] ?? 0, (b[sides] ?? 0) + delta)) }));
  };
  const roll = () => {
    if (!canBet(sanity, bet)) return;
    setRolls(rollBet(bet));
    onBet(bet);
  };

  if (!open) return null;
  const betCount = totalDice(bet);

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Teste de sanidade"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !busy) onOpenChange(false);
      }}
    >
      <div className="w-full sm:max-w-md bg-black border border-(--insanity)/50 p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.35em] text-(--insanity)">Teste de sanidade</div>
            <div className="font-mono text-[11px] text-white/50 mt-1">
              {grade.name} · reserva {formatDice(sanity.dice)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={busy}
            className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-black hover:bg-(--insanity) disabled:opacity-20"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </div>

        {rolls ? (
          <>
            <SanityReels rolls={rolls} onFinish={() => setFinished(true)} className="h-72" />
            {finished && <p className="font-mono text-[11px] text-white/60 text-center">Igual ou maior que o Dado de Horror do mestre: resistiu.</p>}
          </>
        ) : (
          <div className="space-y-3">
            <p className="font-mono text-[11px] text-white/60 leading-relaxed">
              Aposte pelo menos 1 dado. Os dados apostados saem da reserva, passando ou não.
            </p>
            {entries.map(([sides, have]) => {
              const k = bet[sides] ?? 0;
              return (
                <div key={sides} className="flex items-center gap-3 border border-(--insanity)/30 px-3 py-2">
                  <span className="text-2xl w-14" style={{ fontFamily: INSANITY_DIE_FONT, color: DIE_NEON[sides] }}>
                    d{sides}
                  </span>
                  <span className="font-mono text-[11px] text-white/40">tem {have}</span>
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeBet(sides, -1)}
                      disabled={k <= 0}
                      className="chest-icon-btn"
                      aria-label={`Apostar 1 d${sides} a menos`}
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-8 text-center font-mono font-bold text-white text-lg tabular-nums">{k}</span>
                    <button
                      type="button"
                      onClick={() => changeBet(sides, 1)}
                      disabled={k >= have}
                      className="chest-icon-btn"
                      aria-label={`Apostar 1 d${sides} a mais`}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={roll} disabled={betCount < 1} className="chest-btn chest-btn-hot w-full">
              {betCount < 1 ? 'Nenhum dado escolhido' : `Rolar ${formatDice(bet)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
