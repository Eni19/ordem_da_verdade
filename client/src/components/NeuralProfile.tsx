// Perfil como imagem: cérebro em three.js (brainGlitch). Quanto mais ímpeto (Executor) ou
// marcadores de análise (Analista), mais o glitch colorido toma conta do cérebro cinza.
//
// Interface mínima, em microtexto de cartaz técnico nos cantos:
// - alto à esquerda: recurso e valor; alto à direita: perfil e posto;
// - embaixo à esquerda: esperança (cheia: usar; vazia: recuperar 1);
// - embaixo à direita: dados comprados (toque devolve) e aumentos da cena;
// - ao tocar no cérebro ele é puxado para a direita (fica só a metade colorida à vista) e as
//   ações aparecem ao lado como botões no estilo da ficha (borda vermelha, Bebas).
// No desktop o componente ocupa a altura da caixa de vitalidade e determinação ao lado,
// para os textos dos cantos ficarem alinhados com ela.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clapperboard } from 'lucide-react';
import { PROFILES, RANK_LABELS, type AbilityRank } from '@/data/profiles';
import { PRONTIDAO_COST, type ProfileSkillLike, type ProfileState } from '@/utils/profiles';
import { HopeUseOverlay } from '@/components/HopeUseOverlay';
import type { HopeUse } from '@/data/hope_use';
import { BRAIN_HUES, BRAIN_IMAGE, BRAIN_VIEW_ASPECT, createBrainGlitch, type BrainGlitch } from '@/components/brainGlitch';
import { ATTRIBUTE_OPTIONS, useProfileActions } from '@/components/useProfileActions';

const MAX_HOPE = 3;
const VIGILANT_ACTIVITY = 0.35; // Vigilante não tem medidor: cérebro em alerta constante

interface NeuralProfileProps {
  hope: number;
  onHopeChange: (value: number) => void;
  profile: ProfileState;
  coreRank: AbilityRank | null;
  skills: ProfileSkillLike[];
  pd: number;
  onChange: (next: ProfileState) => void;
  onSpendPD: (amount: number) => boolean;
  onNewScene: () => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

export default function NeuralProfile({
  hope,
  onHopeChange,
  profile,
  coreRank,
  skills,
  pd,
  onChange,
  onSpendPD,
  onNewScene,
}: NeuralProfileProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const brainRef = useRef<BrainGlitch | null>(null);
  const [webgl, setWebgl] = useState(true);
  const [trayOpen, setTrayOpen] = useState(false);
  const [boostOpen, setBoostOpen] = useState(false);
  const [hopeOpen, setHopeOpen] = useState(false);

  const definition = profile.id ? PROFILES[profile.id] : null;
  const { actions, boost, refundDie, value, max, setValue } = useProfileActions({
    profile,
    coreRank,
    skills,
    pd,
    onChange,
    onSpendPD,
  });
  const boosts = Object.entries(profile.sceneBoosts).filter(([, steps]) => (steps ?? 0) > 0);
  const hue = BRAIN_HUES[profile.id ?? 'neutro'];
  const activity = value !== null && max ? value / max : profile.id === 'vigilante' ? VIGILANT_ACTIVITY : 0;

  // Cria a cena uma vez (sem WebGL fica a imagem parada)
  useEffect(() => {
    if (!stageRef.current) return;
    const brain = createBrainGlitch(stageRef.current, hue);
    if (!brain) {
      setWebgl(false);
      return;
    }
    brainRef.current = brain;
    return () => {
      brain.destroy();
      brainRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => brainRef.current?.setHue(hue), [hue]);

  // Atividade acompanha o recurso; ganhar recurso dá um disparo
  const lastValue = useRef(value);
  useEffect(() => {
    brainRef.current?.setActivity(activity);
    if (value !== null && lastValue.current !== null && value > lastValue.current) {
      brainRef.current?.pulse(0.7 + (value - lastValue.current) * 0.25);
    }
    lastValue.current = value;
  }, [activity, value]);

  // Fecha as ações ao tocar fora ou com Esc
  useEffect(() => {
    if (!trayOpen) return;
    const close = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setTrayOpen(false);
        setBoostOpen(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrayOpen(false);
        setBoostOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [trayOpen]);

  const toggleTray = () => {
    setTrayOpen((open) => !open);
    setBoostOpen(false);
  };

  const handleHope = (index: number) => {
    if (index < hope) setHopeOpen(true);
    else if (hope < MAX_HOPE) onHopeChange(hope + 1);
  };
  const handleUseHope = (use: HopeUse) => onHopeChange(Math.max(0, hope - use.custo));

  const microFade = { opacity: trayOpen ? 0 : 1, transition: 'opacity 0.2s' } as const;

  return (
    <div
      ref={rootRef}
      className="neural-profile relative w-full h-full select-none overflow-hidden aspect-[var(--brain-aspect)] md:aspect-auto md:min-h-[14rem]"
      style={{ '--brain-aspect': BRAIN_VIEW_ASPECT } as CSSProperties}
    >
      {/* Palco do cérebro: desliza para a direita quando as ações abrem */}
      <motion.div
        className="absolute inset-0 cursor-pointer"
        animate={{ x: trayOpen ? '44%' : '0%' }}
        transition={{ type: 'spring', stiffness: 220, damping: 26, mass: 0.9 }}
        role="button"
        tabIndex={0}
        aria-expanded={trayOpen}
        aria-label={definition ? `${definition.core.name}: toque para ${trayOpen ? 'fechar' : 'ver'} as ações` : 'Perfil'}
        onClick={toggleTray}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleTray();
          }
        }}
      >
        <div ref={stageRef} className="absolute inset-0">
          {!webgl && <img src={BRAIN_IMAGE} alt="" className="absolute inset-[7%_17%] w-[66%] h-[86%] object-contain" />}
        </div>
      </motion.div>

      {/* Alto à esquerda: recurso */}
      <div className="neural-micro absolute left-0 top-0 pointer-events-none" style={microFade}>
        {value !== null && max !== null ? (
          <>
            <div>{definition?.core.name}</div>
            <div className="font-display text-[1.9rem] leading-[0.85] tracking-normal text-white">
              {pad(value)}
              <span className="text-white/35 text-base">/{pad(max)}</span>
            </div>
            <div className="neural-ticks" aria-hidden>
              {Array.from({ length: max }, (_, i) => (
                <span key={i} className={i < value ? 'is-on' : ''} />
              ))}
            </div>
          </>
        ) : (
          <>
            <div>{definition ? definition.core.name : 'sem perfil'}</div>
            <div className="text-white/35">{definition ? 'no painel de testes' : 'escolha no topo'}</div>
          </>
        )}
      </div>

      {/* Alto à direita: perfil e posto */}
      {definition && (
        <div className="neural-micro absolute right-0 top-0 text-right pointer-events-none" style={microFade}>
          <div className="text-white/80">{definition.name}</div>
          <div>{RANK_LABELS[coreRank ?? 'base']}</div>
          <div className="text-white/30">pd {pad(pd)}</div>
        </div>
      )}

      {/* Embaixo à esquerda: esperança */}
      <div className="neural-micro absolute left-0 bottom-0" style={{ ...microFade, pointerEvents: trayOpen ? 'none' : undefined }}>
        <div>esperança</div>
        <div className="flex gap-1.5 mt-1">
          {Array.from({ length: MAX_HOPE }, (_, i) => {
            const filled = i < hope;
            return (
              <button
                key={i}
                type="button"
                onClick={() => handleHope(i)}
                className={`neural-hope ${filled ? 'is-filled' : ''}`}
                title={filled ? `Esperança ${hope}/${MAX_HOPE}: usar` : `Esperança ${hope}/${MAX_HOPE}: recuperar 1`}
                aria-label={filled ? 'Usar esperança' : 'Recuperar 1 de esperança'}
              />
            );
          })}
        </div>
      </div>

      {/* Embaixo à direita: dados comprados e aumentos da cena */}
      {(profile.pendingBonusDice.length > 0 || boosts.length > 0) && (
        <div className="neural-micro absolute right-0 bottom-0 text-right" style={{ ...microFade, pointerEvents: trayOpen ? 'none' : undefined }}>
          {profile.pendingBonusDice.map((sides, i) => (
            <button
              key={`d${i}`}
              type="button"
              onClick={() => refundDie(i)}
              className="block ml-auto text-white hover:line-through"
              title="Somado ao próximo teste. Toque para desistir (devolve o ímpeto)"
            >
              +1d{sides} próx. teste
            </button>
          ))}
          {boosts.map(([attribute, steps]) => (
            <div key={attribute} title="Aumento até o fim da cena">
              {ATTRIBUTE_OPTIONS.find((a) => a.key === attribute)?.short} +{steps} cena
            </div>
          ))}
        </div>
      )}

      {/* Ações ao lado do cérebro */}
      <AnimatePresence>
        {trayOpen && (
          <motion.div
            key="actions"
            className="absolute left-0 top-0 bottom-0 w-[56%] flex flex-col gap-1 z-10"
            initial="hidden"
            animate="shown"
            exit="hidden"
            variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.035, delayChildren: 0.08 } } }}
          >
            {/* Recurso com ajuste manual */}
            {definition && value !== null && max !== null && !boostOpen && (
              <motion.div variants={itemVariants} className="flex items-center gap-1 mb-0.5">
                <button type="button" className="neural-btn is-square" onClick={() => setValue(value - 1)} disabled={value <= 0} aria-label={`Tirar 1 de ${definition.core.name.toLowerCase()}`}>
                  −
                </button>
                <span className="flex-1 text-center font-display text-2xl leading-none text-white tabular-nums">
                  {pad(value)}
                  <span className="text-white/30 text-sm">/{pad(max)}</span>
                </span>
                <button type="button" className="neural-btn is-square" onClick={() => setValue(value + 1)} disabled={value >= max} aria-label={`Somar 1 de ${definition.core.name.toLowerCase()}`}>
                  +
                </button>
              </motion.div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide flex flex-col gap-1">
              {!definition ? (
                <motion.p variants={itemVariants} className="text-[10px] font-mono text-primary/70 leading-snug">
                  Escolha um perfil no topo da ficha, ao lado da vocação.
                </motion.p>
              ) : boostOpen ? (
                <>
                  {ATTRIBUTE_OPTIONS.map(({ key, label }) => (
                    <ActionButton
                      key={key}
                      label={label}
                      cost="+1 passo"
                      hint={`${label} sobe um passo até o fim da cena (−3 ímpeto)`}
                      onClick={() => {
                        boost(key);
                        setBoostOpen(false);
                        setTrayOpen(false);
                      }}
                    />
                  ))}
                  <ActionButton label="Voltar" quiet onClick={() => setBoostOpen(false)} />
                </>
              ) : (
                <>
                  {actions.map((action, i) => (
                    <ActionButton
                      key={action.id}
                      label={action.label}
                      cost={action.cost}
                      hint={action.hint}
                      disabled={action.disabled}
                      filled={i === 0}
                      onClick={() => {
                        if (action.opensBoost) setBoostOpen(true);
                        else action.onSelect();
                      }}
                    />
                  ))}
                  {profile.id === 'vigilante' && (
                    <motion.p variants={itemVariants} className="text-[10px] font-mono text-primary/80 leading-snug">
                      Prontidão: no resultado de um teste, gaste {PRONTIDAO_COST} PD para re-rolar dados.
                    </motion.p>
                  )}
                </>
              )}
            </div>

            {definition && !boostOpen && (
              <ActionButton
                label="Nova cena"
                quiet
                icon
                hint="Nova cena: esvazia o ímpeto, perde marcadores, encerra aumentos de atributo e aplica habilidades de início de cena"
                onClick={() => {
                  onNewScene();
                  setTrayOpen(false);
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <HopeUseOverlay open={hopeOpen} onOpenChange={setHopeOpen} onSelectUse={handleUseHope} />
    </div>
  );
}

const itemVariants = {
  hidden: { opacity: 0, x: -16 },
  shown: { opacity: 1, x: 0, transition: { type: 'spring' as const, stiffness: 420, damping: 30 } },
};

// Botão de ação no estilo da ficha: borda vermelha, nome em Bebas, custo em mono
function ActionButton({
  label,
  cost,
  hint,
  disabled,
  filled,
  quiet,
  icon,
  onClick,
}: {
  label: string;
  cost?: string;
  hint?: string;
  disabled?: boolean;
  filled?: boolean;
  quiet?: boolean;
  icon?: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      variants={itemVariants}
      className={`neural-btn ${filled ? 'is-filled' : ''} ${quiet ? 'is-quiet' : ''}`}
      disabled={disabled}
      title={hint}
      onClick={onClick}
    >
      {icon && <Clapperboard size={12} className="shrink-0" />}
      <span className="flex-1 text-left truncate">{label}</span>
      {cost && <span className="neural-btn-cost">{cost}</span>}
    </motion.button>
  );
}
