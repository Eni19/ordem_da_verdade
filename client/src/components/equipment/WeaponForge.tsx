// Bancada do catálogo: ao escolher um item, o recorte voa para o centro e toma o quadro.
// Para arma: num canto os traços que ela já tem, do outro os aprimoramentos que dá para pôr
// (traços especiais), e o custo vai somando; cada aprimoramento vira uma etiqueta pendurada
// logo abaixo da arma. Para os outros itens: descrição, tamanho e números do item.
// Tipografia torta no estilo do menu do coração. Regras de arma vêm de utils/weapons.ts.
import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import {
  WEAPON_GROUP_LABELS,
  WEAPON_REACH_DESCRIPTIONS,
  WEAPON_REACH_LABELS,
  WEAPON_SPECIAL_TRAITS,
  WEAPON_SPECIAL_TRAIT_IDS,
  WEAPON_TRAITS,
  type WeaponSpecialTraitId,
} from '@/data/weapons';
import {
  MAX_SPECIAL_TRAITS,
  countLimitedSpecialTraits,
  getAttackModifier,
  getCriticalThreshold,
  getDamageBonus,
  getEffectiveReach,
  getWeaponCost,
  specialTraitApplies,
  specialTraitBlockReason,
  toggleSpecialTrait,
  type Weapon,
} from '@/utils/weapons';

/** Retângulo do recorte no catálogo, de onde a arma sai voando. */
export interface ForgeOrigin {
  rect: DOMRect;
  rotate: number;
}

export interface BenchStat {
  label: string;
  value: string;
  sub?: string;
  big?: boolean;
}

interface Props {
  /** Arma montada (com os aprimoramentos); null para os outros itens. */
  weapon: Weapon | null;
  name: string;
  description?: string;
  /** Formato do item (células ocupadas), mostrado como tamanho. */
  shape?: boolean[][];
  /** Números do item que não é arma (evasão, capacidade...). */
  itemStats?: BenchStat[];
  /** Arte do item; sem arte (arma em branco) aparece um cartão com o nome. */
  art?: string;
  origin: ForgeOrigin | null;
  /** Texto do botão de voltar (padrão: catálogo). */
  backLabel?: string;
  /** Com isto o nome vira um campo editável (item do inventário). */
  onRename?: (name: string) => void;
  /** Com isto a descrição (item que não é arma) vira um campo editável. */
  onDescribe?: (description: string) => void;
  /** Rótulo pequeno do topo (categoria). */
  kicker: string;
  onChange?: (specialTraits: WeaponSpecialTraitId[]) => void;
  onBack: () => void;
  /** Ações do rodapé (guardar na mochila, nos bolsos, salvar...). */
  actions: React.ReactNode;
  /** Aviso curto (guardado, não coube...). */
  flash?: string | null;
}

// inclinações fixas: o texto fica torto, mas sempre do mesmo jeito
const TILTS = [-2.5, 1.5, -1, 2.2, -1.8, 1, -2.2, 1.8, -0.8];

const SHORT: Partial<Record<WeaponSpecialTraitId, string>> = {
  afiada: '+1 dano',
  cruel: 'afiada vira +2',
  certeira: '+1 ataque',
  precisa: 'certeira vira +2',
  ameacadora: 'crítico no 19',
  leve: 'pesa 1 item',
  tatica: 'saca e ataca',
  mira_telescopica: 'alcance +1 passo',
  municao_extra: 'munição +1 passo',
};

export default function WeaponForge({ weapon, name, description, shape, itemStats, art, origin, backLabel = 'catálogo', onRename, onDescribe, kicker, onChange, onBack, actions, flash }: Props) {
  const heroRef = useRef<HTMLImageElement>(null);
  const [denied, setDenied] = useState<{ trait: WeaponSpecialTraitId; reason: string } | null>(null);

  // voo do recorte: do lugar no catálogo até o centro da bancada (FLIP com mola)
  useLayoutEffect(() => {
    const el = heroRef.current;
    if (!el || !origin) return;
    const run = () => {
      const to = el.getBoundingClientRect();
      if (!to.width) return;
      const dx = origin.rect.left + origin.rect.width / 2 - (to.left + to.width / 2);
      const dy = origin.rect.top + origin.rect.height / 2 - (to.top + to.height / 2);
      const s = origin.rect.width / to.width;
      animate(
        el,
        { x: [dx, 0], y: [dy, 0], scale: [s, 1], rotate: [origin.rotate, -4] },
        { type: 'spring', stiffness: 120, damping: 17, mass: 0.9 },
      );
    };
    if (el.complete) run();
    else el.addEventListener('load', run, { once: true });
    // só na entrada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = weapon ? WEAPON_SPECIAL_TRAIT_IDS.filter((t) => specialTraitApplies(weapon, t)) : [];
  const used = weapon ? countLimitedSpecialTraits(weapon) : 0;
  const cost = weapon ? getWeaponCost(weapon) : 0;
  const chosenLabels = weapon?.specialTraits ?? [];

  const stats: BenchStat[] = itemStats ? [...itemStats] : [];
  if (weapon) {
    const dmg = getDamageBonus(weapon);
    const atk = getAttackModifier(weapon);
    const reach = getEffectiveReach(weapon);
    const crit = getCriticalThreshold(weapon);
    stats.push(
      { label: 'dano', value: `RA ${dmg >= 0 ? '+' : ''}${dmg}`, big: true },
      { label: 'alcance', value: reach ? WEAPON_REACH_LABELS[reach] : 'Corpo a corpo', sub: reach ? WEAPON_REACH_DESCRIPTIONS[reach] : undefined },
      {
        label: 'tipo',
        value: WEAPON_GROUP_LABELS[weapon.group],
        sub: `${weapon.range === 'ranged' ? 'distância' : 'corpo a corpo'}${weapon.firearm ? ' · de fogo' : ''}`,
      },
    );
    if (atk) stats.push({ label: 'ataque', value: `+${atk}` });
    if (crit < 20) stats.push({ label: 'crítico', value: `${crit}–20` });
  }

  const toggle = (t: WeaponSpecialTraitId) => {
    if (!weapon) return;
    const r = toggleSpecialTrait(weapon, t);
    if (r.blocked) {
      setDenied({ trait: t, reason: r.blocked });
      window.setTimeout(() => setDenied((d) => (d?.trait === t ? null : d)), 1400);
      return;
    }
    setDenied(null);
    onChange?.(r.specialTraits);
  };

  return (
    <motion.div
      className="eq-forge absolute inset-0 z-20 flex flex-col overflow-hidden"
      // o fundo escurece por CSS (eq-forge-bg) para dar tempo de ver os outros recortes saindo
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >

      <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="eq-forge-grid relative mx-auto grid min-h-full max-w-6xl gap-x-6 gap-y-3 px-4 pb-6 pt-4 sm:px-8">
          {/* ---------- nome e números (canto de cima) ---------- */}
          <motion.header
            className="eq-forge-head z-10"
            initial={{ y: -16, opacity: 0, filter: 'blur(6px)' }}
            animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
            transition={{ delay: 0.25, duration: 0.45 }}
          >
            <button
              type="button"
              onClick={onBack}
              className="mb-2 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/60 transition-colors hover:text-primary"
            >
              <ArrowLeft size={12} /> {backLabel}
            </button>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-[0.35em] text-primary" style={{ rotate: '-1deg' }}>
              bancada · {kicker}
            </div>
            {onRename ? (
              <input
                value={name}
                onChange={(e) => onRename(e.target.value)}
                aria-label="Nome"
                placeholder="Nome"
                className="eq-forge-name-input mt-2 w-full bg-transparent font-display text-5xl uppercase leading-[0.9] text-white outline-none sm:text-7xl"
                style={{ rotate: '-2.5deg', transformOrigin: 'left' }}
              />
            ) : (
              <h2
                className="eq-forge-glitch mt-2 font-display text-5xl uppercase leading-[0.82] text-white sm:text-7xl"
                data-text={name}
                style={{ rotate: '-2.5deg', transformOrigin: 'left' }}
              >
                {name}
              </h2>
            )}
            {/* números da arma: cada um num bloco torto, o valor que muda dá um pulo */}
            <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
              {stats.map((st, i) => (
                <div key={st.label} className="eq-forge-stat" style={{ rotate: `${TILTS[(i + 5) % TILTS.length]}deg` }}>
                  <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-white/50">{st.label}</div>
                  <motion.div
                    key={st.value}
                    className={`font-display uppercase leading-[0.85] ${st.big ? 'eq-forge-stat-big text-5xl text-primary' : 'text-3xl text-white'}`}
                    initial={{ scale: 1.35, opacity: 0.3 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 16 }}
                  >
                    {st.value}
                  </motion.div>
                  {st.sub && <div className="font-mono text-[9px] uppercase tracking-widest text-white/45">{st.sub}</div>}
                </div>
              ))}
            </div>
          </motion.header>

          {/* ---------- o item, no centro; etiquetas dos aprimoramentos penduradas logo abaixo ---------- */}
          <div className="eq-forge-stage relative flex flex-col items-center justify-center">
            {art ? (
              <img
                ref={heroRef}
                src={art}
                alt={name}
                draggable={false}
                data-stow-art=""
                className="eq-forge-hero min-h-0 max-w-full object-contain"
                style={{ rotate: '-4deg' }}
              />
            ) : (
              <div className="eq-forge-blank flex items-center justify-center px-6 font-display text-3xl uppercase text-black" style={{ rotate: '-4deg' }}>
                {name || 'Arma'}
              </div>
            )}
            {weapon && (
              <div className="eq-forge-tags relative z-[2] flex min-h-[2.75rem] w-full flex-wrap items-start justify-center gap-x-2 gap-y-2">
                <AnimatePresence>
                  {chosenLabels.map((t, i) => (
                    <motion.span
                      key={t}
                      layout
                      className="eq-forge-tag"
                      initial={{ opacity: 0, y: -26, rotate: 0 }}
                      animate={{ opacity: 1, y: 0, rotate: TILTS[(i + 2) % TILTS.length] * 1.4 }}
                      exit={{ opacity: 0, y: -14, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', stiffness: 320, damping: 14 }}
                    >
                      <span className="eq-forge-tag-string" aria-hidden />
                      <span className="eq-forge-tag-body">
                        <span className="eq-forge-tag-name">{WEAPON_SPECIAL_TRAITS[t].name}</span>
                        <span className="eq-forge-tag-sub">{SHORT[t]}</span>
                      </span>
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* ---------- traços que a arma já tem (canto) ---------- */}
          <motion.section
            className="eq-forge-traits z-10"
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.4 }}
          >
            {!weapon ? (
              <div className="space-y-3">
                <h3 className="eq-forge-traits-title font-display text-2xl uppercase leading-none text-white" style={{ rotate: '1.5deg' }}>
                  Sobre o item
                </h3>
                {onDescribe ? (
                  <textarea
                    value={description ?? ''}
                    onChange={(e) => onDescribe(e.target.value)}
                    rows={4}
                    placeholder="Descreva o item"
                    aria-label="Descrição do item"
                    className="eq-forge-desc-input w-full max-w-[20rem] resize-none bg-transparent font-mono text-xs leading-snug text-white/85 outline-none"
                  />
                ) : (
                  description && <p className="max-w-[20rem] font-mono text-xs leading-snug text-white/85">{description}</p>
                )}
                {shape && shape.length > 0 && (
                  <div style={{ rotate: '-1.5deg' }}>
                    <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-white/50">tamanho</div>
                    <span className="inline-grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${shape[0]?.length ?? 1}, 14px)` }}>
                      {shape.flat().map((on, k) => (
                        <span key={k} className={`h-[14px] w-[14px] ${on ? 'bg-primary' : 'bg-white/10'}`} />
                      ))}
                    </span>
                  </div>
                )}
              </div>
            ) : (
            <>
            {/* traços de fábrica: carimbos vermelhos, para o jogador não passar reto */}
            <h3 className="eq-forge-traits-title font-display text-2xl uppercase leading-none text-white" style={{ rotate: '1.5deg' }}>
              Já vem com
            </h3>
            {weapon.traits.length === 0 ? (
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40" style={{ rotate: '-1deg' }}>
                nenhum traço de fábrica
              </p>
            ) : (
              <ul className="mt-2 space-y-3">
                {weapon.traits.map((t, i) => (
                  <motion.li
                    key={t}
                    style={{ rotate: `${TILTS[(i + 3) % TILTS.length]}deg` }}
                    initial={{ scale: 1.8, opacity: 0, rotate: TILTS[(i + 3) % TILTS.length] * 4 }}
                    animate={{ scale: 1, opacity: 1, rotate: TILTS[(i + 3) % TILTS.length] }}
                    transition={{ delay: 0.55 + i * 0.12, type: 'spring', stiffness: 360, damping: 14 }}
                  >
                    <span className="eq-forge-stamp font-display text-3xl uppercase leading-none">{WEAPON_TRAITS[t].name}</span>
                    <span className="mt-1 block max-w-[18rem] font-mono text-[10px] leading-snug text-white/75">
                      {WEAPON_TRAITS[t].description}
                    </span>
                  </motion.li>
                ))}
              </ul>
            )}
            </>
            )}
          </motion.section>

          {weapon && (
          <>
          {/* ---------- aprimoramentos ---------- */}
          <section className="eq-forge-mods z-10">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-mono text-[9px] font-bold uppercase tracking-[0.35em] text-primary" style={{ rotate: '-1deg' }}>
                aprimoramentos · +1 cada
              </h3>
              <span className="flex items-center gap-1" title={`${used} de ${MAX_SPECIAL_TRAITS} encaixes`}>
                {Array.from({ length: MAX_SPECIAL_TRAITS }, (_, i) => (
                  <span key={i} className={`eq-forge-pip ${i < used ? 'is-on' : ''}`} />
                ))}
                <span className="ml-1 font-mono text-[9px] uppercase tracking-widest text-white/45">encaixes</span>
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 md:grid-cols-2">
              {options.map((t, i) => {
                const on = weapon.specialTraits.includes(t);
                const reason = on ? null : specialTraitBlockReason(weapon, t);
                const isDenied = denied?.trait === t;
                return (
                  <motion.button
                    key={t}
                    type="button"
                    onClick={() => toggle(t)}
                    aria-pressed={on}
                    title={WEAPON_SPECIAL_TRAITS[t].description}
                    className={`eq-forge-mod group relative px-1 py-1 text-left ${on ? 'is-on' : ''} ${reason ? 'is-blocked' : ''}`}
                    style={{ rotate: `${TILTS[i % TILTS.length]}deg` }}
                    initial={{ y: 20, opacity: 0, scale: 0.92 }}
                    animate={isDenied ? { x: [0, -6, 6, -4, 4, 0], opacity: 1, y: 0, scale: 1 } : { x: 0, y: 0, opacity: reason ? 0.38 : 1, scale: 1 }}
                    transition={isDenied ? { duration: 0.35 } : { delay: 0.45 + i * 0.05, type: 'spring', stiffness: 260, damping: 18 }}
                  >
                    <span className="flex items-baseline gap-1.5">
                      <span className="eq-forge-mod-title font-display text-xl uppercase leading-none sm:text-2xl md:text-[22px]">
                        {WEAPON_SPECIAL_TRAITS[t].name}
                      </span>
                      {on && <span className="font-mono text-[9px] font-bold text-black eq-forge-mod-check">✓</span>}
                    </span>
                    <span className="eq-forge-mod-detail block font-mono text-[9px] uppercase tracking-wider">
                      {isDenied ? denied!.reason : on ? `${SHORT[t] ?? ''} · tirar` : reason ?? SHORT[t] ?? ''}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </section>

          {/* ---------- custo ---------- */}
          <section className="eq-forge-cost z-10 self-end text-right" style={{ rotate: '2deg' }}>
            <div className="font-mono text-[9px] font-bold uppercase tracking-[0.35em] text-white/45">custo</div>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={cost}
                className="eq-forge-cost-num font-display text-7xl leading-[0.8] text-primary sm:text-8xl"
                initial={{ scale: 1.6, rotate: -12, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.12 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 15 }}
              >
                {cost}
              </motion.div>
            </AnimatePresence>
            <div className="font-mono text-[9px] uppercase tracking-widest text-white/45">
              base {weapon.baseCost}
              {weapon.specialTraits.length > 0 &&
                ` + ${weapon.specialTraits.length} ${weapon.specialTraits.length === 1 ? 'aprimoramento' : 'aprimoramentos'}`}
            </div>
          </section>
          </>
          )}
        </div>
      </div>

      {/* rodapé: avisos e ações */}
      <div className="relative z-10 shrink-0 border-t border-primary/40 bg-black">
        {flash && (
          <p className="eq-flash border-b border-primary/30 px-3 py-1.5 text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
            {flash}
          </p>
        )}
        {actions}
      </div>
    </motion.div>
  );
}
