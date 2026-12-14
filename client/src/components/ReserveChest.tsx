// Quadro da Reserva de Sanidade: o tórax em three.js (thoraxScene) com os dados da reserva
// em 3D em volta do coração. Sem WebGL, mostra a reserva em texto.

import { useEffect, useRef, useState } from 'react';
import { createThoraxScene, type ThoraxEffect, type ThoraxScene } from '@/components/thoraxScene';
import { formatDice, type SanityDice, type SanityState } from '@/utils/sanity';

interface ReserveChestProps {
  sanity: SanityState;
  pavorActive: boolean;
  className?: string;
  selecting?: boolean; // aposta do teste de sanidade: tocar nos dados para escolher
  onSelectionChange?: (bet: SanityDice) => void;
  onWebglChange?: (available: boolean) => void;
  menuOpen?: boolean; // menu do coração aberto: dados voam para fora
  onHeartClick?: () => void;
  /** Animação de peso pedida pelo painel; muda o id para tocar de novo */
  effect?: { id: number; kind: ThoraxEffect } | null;
  onEffectPeak?: (kind: ThoraxEffect) => void;
  onEffectEnd?: (kind: ThoraxEffect) => void;
  /** O tórax desenhou o primeiro quadro (a prévia do painel pode sair) */
  onReady?: () => void;
}

export default function ReserveChest({
  sanity,
  pavorActive,
  className = 'relative w-full h-full',
  selecting = false,
  onSelectionChange,
  onWebglChange,
  menuOpen = false,
  onHeartClick,
  effect = null,
  onEffectPeak,
  onEffectEnd,
  onReady,
}: ReserveChestProps) {
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const fxRef = useRef({ onEffectPeak, onEffectEnd });
  fxRef.current = { onEffectPeak, onEffectEnd };
  const heartRef = useRef(onHeartClick);
  heartRef.current = onHeartClick;
  const selectionRef = useRef(onSelectionChange);
  selectionRef.current = onSelectionChange;
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ThoraxScene | null>(null);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    if (!hostRef.current) return;
    const scene = createThoraxScene(hostRef.current, { onShown: () => readyRef.current?.() });
    if (!scene) {
      setWebgl(false);
      onWebglChange?.(false);
      return;
    }
    scene.onSelectionChange((bet) => selectionRef.current?.(bet));
    scene.onHeartClick(() => heartRef.current?.());
    sceneRef.current = scene;
    return () => {
      scene.destroy();
      sceneRef.current = null;
    };
  }, []);

  // `dice` muda de identidade a cada alteração; comparar pelo texto evita trabalho à toa
  const diceKey = JSON.stringify(sanity.dice);
  useEffect(() => sceneRef.current?.setDice(sanity.dice), [diceKey, webgl]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => sceneRef.current?.setGrade(sanity.grade), [sanity.grade, webgl]);
  useEffect(() => sceneRef.current?.setPavor(pavorActive), [pavorActive, webgl]);
  useEffect(() => sceneRef.current?.setSelecting(selecting), [selecting, webgl]);
  useEffect(() => sceneRef.current?.setMenu(menuOpen), [menuOpen, webgl]);
  useEffect(() => {
    if (!effect) return;
    const { kind } = effect;
    const handlers = { onPeak: () => fxRef.current.onEffectPeak?.(kind), onEnd: () => fxRef.current.onEffectEnd?.(kind) };
    // sem cena (sem WebGL): o efeito acontece na hora
    if (sceneRef.current) sceneRef.current.playEffect(kind, handlers);
    else {
      handlers.onPeak();
      handlers.onEnd();
    }
  }, [effect?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={hostRef} className={className} aria-label={`Reserva de sanidade: ${formatDice(sanity.dice)}`} role="img">
      {!webgl && (
        <div className="absolute inset-0 flex items-center justify-center font-mono text-(--insanity) text-lg">{formatDice(sanity.dice)}</div>
      )}
    </div>
  );
}
