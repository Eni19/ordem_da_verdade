// Teste de Sanidade (docs/regras/engenharia-reversa/13-insanidade.md).
// 1. o jogador escolhe quantos dados da reserva aposta (os dados saem na hora de rolar);
// 2. rola e vê a soma; compara de cabeça com o Dado de Horror que o mestre revelar;
// 3. informa se resistiu ou falhou. Falha → Dado de Pavor (d6, o mestre pode dar maior),
//    só se a cena ainda não deu um.
// Reserva vazia: o teste falha sozinho, sem rolagem, e sobe 1 grau (no último grau, Ruptura).

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, X } from 'lucide-react';
import { DEFAULT_PAVOR_DIE, LAST_GRADE, canBet, diceEntries, formatDice, gradeInfo, rollBet, totalDice, type SanityDice, type SanityState } from '@/utils/sanity';
import { INSANITY_DIE_FONT } from '@/utils/dice';

interface SanityTestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sanity: SanityState;
  pavorAvailable: boolean; // a cena ainda não deu um Dado de Pavor
  pavorActive: boolean;
  onBet: (bet: SanityDice) => void; // tira os dados apostados da reserva
  onAutoFail: () => void; // reserva vazia: sobe 1 grau (ou Ruptura)
  onPavor: (die: number) => void;
  /** Aposta já escolhida nos dados do tórax: a janela abre rolando */
  initialBet?: SanityDice | null;
}

type Step = 'bet' | 'rolling' | 'result' | 'failed' | 'done';

const PAVOR_DICE = [6, 8, 10, 12, 20];
const ROLL_MS = 700;

export default function SanityTestDialog({ open, onOpenChange, sanity, pavorAvailable, pavorActive, onBet, onAutoFail, onPavor, initialBet }: SanityTestDialogProps) {
  const [step, setStep] = useState<Step>('bet');
  const [bet, setBet] = useState<SanityDice>({});
  const [rolls, setRolls] = useState<Array<{ sides: number; value: number }>>([]);
  const [shown, setShown] = useState<number[]>([]);
  const [pavorDie, setPavorDie] = useState(DEFAULT_PAVOR_DIE);
  const [autoFail, setAutoFail] = useState(false);
  const [doneText, setDoneText] = useState('');
  const frame = useRef(0);

  const entries = diceEntries(sanity.dice);
  const empty = entries.length === 0;
  const grade = gradeInfo(sanity.grade);

  // Ao abrir: aposta inicial de 1 dado do menor tamanho
  useEffect(() => {
    if (!open) return;
    setStep('bet');
    setRolls([]);
    setAutoFail(false);
    setPavorDie(DEFAULT_PAVOR_DIE);
    const first = diceEntries(sanity.dice)[0];
    setBet(first ? { [first[0]]: 1 } : {});
    if (initialBet && canBet(sanity, initialBet)) {
      setBet(initialBet);
      roll(initialBet);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Esc fecha (menos durante a rolagem)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'rolling') onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step, onOpenChange]);

  const betCount = totalDice(bet);
  const total = useMemo(() => rolls.reduce((sum, r) => sum + r.value, 0), [rolls]);

  const changeBet = (sides: number, delta: number) => {
    setBet((b) => {
      const n = Math.max(0, Math.min(sanity.dice[sides] ?? 0, (b[sides] ?? 0) + delta));
      return { ...b, [sides]: n };
    });
  };

  const roll = (chosen: SanityDice = bet) => {
    if (!canBet(sanity, chosen)) return;
    const result = rollBet(chosen);
    onBet(chosen);
    setRolls(result);
    setStep('rolling');
    // números trocando por tempo real (não por quadro) até parar no resultado
    const start = performance.now();
    const tick = (now: number) => {
      if (now - start >= ROLL_MS) {
        setShown(result.map((r) => r.value));
        setStep('result');
        return;
      }
      setShown(result.map((r) => Math.floor(Math.random() * r.sides) + 1));
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const finishFailure = (withPavor: boolean) => {
    if (withPavor) onPavor(pavorDie);
    if (autoFail) onAutoFail();
    const parts: string[] = [];
    if (withPavor) parts.push(`Recebeu Pavor d${pavorDie} até o fim da cena.`);
    else if (pavorActive) parts.push('Já está com o Dado de Pavor desta cena.');
    else parts.push('A cena já deu um Dado de Pavor: não recebe outro.');
    if (autoFail) {
      parts.push(
        sanity.grade >= LAST_GRADE
          ? 'Reserva esgotada no último grau: Ruptura.'
          : `Sobe para ${gradeInfo(sanity.grade + 1).name} e recebe ${gradeInfo(sanity.grade + 1).count}d${gradeInfo(sanity.grade + 1).die}.`,
      );
    }
    setDoneText(parts.join(' '));
    setStep('done');
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget && step !== 'rolling') onOpenChange(false);
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Teste de sanidade"
      >
        <motion.div
          className="w-full sm:max-w-md bg-black border-2 border-primary p-4 sm:p-5 space-y-4"
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        >
          {/* Cabeçalho */}
          <div className="flex items-start gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-2xl uppercase text-primary leading-none">Teste de sanidade</h2>
              <p className="font-mono text-[11px] text-white/50 mt-1">
                {grade.name} · reserva {formatDice(sanity.dice)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={step === 'rolling'}
              className="ml-auto w-8 h-8 shrink-0 flex items-center justify-center border border-primary text-primary hover:bg-primary hover:text-black transition-colors"
              aria-label="Fechar"
            >
              <X size={16} />
            </button>
          </div>

          {/* 1. Aposta */}
          {step === 'bet' &&
            (empty ? (
              <div className="space-y-3">
                <p className="font-mono text-sm text-yellow-400 leading-relaxed">
                  Reserva vazia: este teste falha sozinho, sem rolagem. Aplica a falha e{' '}
                  {sanity.grade >= LAST_GRADE ? 'chega à Ruptura.' : `sobe para ${gradeInfo(sanity.grade + 1).name}.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAutoFail(true);
                    setStep('failed');
                  }}
                  className="w-full h-11 font-display text-lg uppercase bg-primary text-black hover:brightness-110"
                >
                  Aplicar falha
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="font-mono text-[11px] text-white/60 leading-relaxed">
                  Aposte pelo menos 1 dado. Os dados apostados saem da reserva, passando ou não.
                </p>
                <div className="space-y-2">
                  {entries.map(([sides, have]) => {
                    const n = bet[sides] ?? 0;
                    return (
                      <div key={sides} className="flex items-center gap-3 border border-primary/30 px-3 py-2">
                        <span className="text-2xl text-primary w-14" style={{ fontFamily: INSANITY_DIE_FONT }}>
                          d{sides}
                        </span>
                        <span className="font-mono text-[11px] text-white/40">tem {have}</span>
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => changeBet(sides, -1)}
                            disabled={n <= 0}
                            className="btn-occult h-8 w-8 p-0 flex items-center justify-center disabled:opacity-30"
                            aria-label={`Apostar 1 d${sides} a menos`}
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-8 text-center font-mono font-bold text-white text-lg tabular-nums">{n}</span>
                          <button
                            type="button"
                            onClick={() => changeBet(sides, 1)}
                            disabled={n >= have}
                            className="btn-occult h-8 w-8 p-0 flex items-center justify-center disabled:opacity-30"
                            aria-label={`Apostar 1 d${sides} a mais`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => roll()}
                  disabled={betCount < 1}
                  className="w-full h-11 font-display text-lg uppercase bg-primary text-black hover:brightness-110 disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  Rolar {formatDice(bet) === 'vazia' ? '' : formatDice(bet)}
                </button>
              </div>
            ))}

          {/* 2. Resultado: o jogador compara com o Horror de cabeça */}
          {(step === 'rolling' || step === 'result') && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 justify-center">
                {rolls.map((r, i) => (
                  <div key={i} className="w-12 h-12 border border-primary/60 flex flex-col items-center justify-center">
                    <span className="text-xl leading-none text-white tabular-nums" style={{ fontFamily: INSANITY_DIE_FONT }}>
                      {shown[i] ?? '–'}
                    </span>
                    <span className="font-mono text-[8px] text-white/40 mt-0.5">d{r.sides}</span>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/40">Soma</div>
                <div className="font-display text-6xl leading-none text-primary tabular-nums">{step === 'result' ? total : '…'}</div>
                <p className="font-mono text-[11px] text-white/55 mt-2">Igual ou maior que o Dado de Horror do mestre: resistiu.</p>
              </div>
              {step === 'result' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDoneText(`Resistiu. ${formatDice(sanity.dice) === 'vazia' ? 'A reserva ficou vazia.' : `Sobrou ${formatDice(sanity.dice)}.`}`);
                      setStep('done');
                    }}
                    className="h-11 font-display text-lg uppercase border-2 border-primary text-primary hover:bg-primary hover:text-black transition-colors"
                  >
                    Resisti
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('failed')}
                    className="h-11 font-display text-lg uppercase bg-primary text-black hover:brightness-110"
                  >
                    Falhei
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. Falha: Dado de Pavor (um por cena) */}
          {step === 'failed' &&
            (pavorAvailable ? (
              <div className="space-y-3">
                <p className="font-mono text-[11px] text-white/60 leading-relaxed">
                  Recebe um Dado de Pavor até o fim da cena. Normalmente d6; o mestre pode dar um maior.
                </p>
                <div className="flex gap-1.5">
                  {PAVOR_DICE.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setPavorDie(d)}
                      className={`flex-1 h-10 border text-lg transition-colors ${
                        pavorDie === d ? 'bg-[#8d7dca] border-[#8d7dca] text-black' : 'border-[#8d7dca]/50 text-[#c9c2ec] hover:bg-[#8d7dca]/20'
                      }`}
                      style={{ fontFamily: INSANITY_DIE_FONT }}
                    >
                      d{d}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => finishFailure(true)}
                  className="w-full h-11 font-display text-lg uppercase bg-[#8d7dca] text-black hover:brightness-110"
                >
                  Receber pavor d{pavorDie}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="font-mono text-sm text-[#c9c2ec] leading-relaxed">
                  {pavorActive ? 'Já está com o Dado de Pavor desta cena.' : 'A cena já deu um Dado de Pavor.'} Só um por cena: não recebe outro.
                </p>
                <button
                  type="button"
                  onClick={() => finishFailure(false)}
                  className="w-full h-11 font-display text-lg uppercase bg-primary text-black hover:brightness-110"
                >
                  Ok
                </button>
              </div>
            ))}

          {step === 'done' && (
            <div className="space-y-3">
              <p className="font-mono text-sm text-white/80 leading-relaxed">{doneText}</p>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="w-full h-11 font-display text-lg uppercase border-2 border-primary text-primary hover:bg-primary hover:text-black transition-colors"
              >
                Fechar
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
