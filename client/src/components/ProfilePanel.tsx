import { useEffect, useRef, useState } from 'react';
import anime from 'animejs';
import { Clapperboard, X } from 'lucide-react';
import { PROFILES, PROFILE_IDS, RANK_LABELS, type AbilityRank, type ProfileId } from '@/data/profiles';
import {
  IMPETO_BIG_COST,
  PRONTIDAO_COST,
  analysisMax,
  analysisPerAction,
  boostAttributeForScene,
  fillImpeto,
  gainAnalysis,
  getAbilityRank,
  impetoCapacity,
  impetoDiceOptions,
  impetoPerFailure,
  spendImpeto,
  type ProfileAttribute,
  type ProfileSkillLike,
  type ProfileState,
} from '@/utils/profiles';

const ATTRIBUTE_OPTIONS: Array<{ key: ProfileAttribute; label: string }> = [
  { key: 'físico', label: 'Físico' },
  { key: 'mental', label: 'Mental' },
  { key: 'emoção', label: 'Emoção' },
];

interface ProfilePanelProps {
  profile: ProfileState;
  coreRank: AbilityRank | null;
  skills: ProfileSkillLike[];
  pd: number; // Determinação atual (PD)
  onSelectProfile: (id: ProfileId | null) => void;
  onChange: (next: ProfileState) => void;
  onSpendPD: (amount: number) => boolean;
  onNewScene: () => void;
}

const smallButton =
  'h-6 px-1.5 text-[10px] font-bold uppercase border leading-none disabled:opacity-30 disabled:cursor-not-allowed transition-colors';

export default function ProfilePanel({
  profile,
  coreRank,
  skills,
  pd,
  onSelectProfile,
  onChange,
  onSpendPD,
  onNewScene,
}: ProfilePanelProps) {
  const definition = profile.id ? PROFILES[profile.id] : null;
  const color = definition?.color ?? 'var(--primary)';
  const [choosingBoost, setChoosingBoost] = useState(false);
  const knows = (abilityId: string) => getAbilityRank(skills, abilityId);

  // Pulso nos espaços/marcadores quando o valor muda
  const meterRef = useRef<HTMLDivElement>(null);
  const previous = useRef({ impeto: profile.impeto, markers: profile.analysisMarkers });
  useEffect(() => {
    const before = previous.current;
    previous.current = { impeto: profile.impeto, markers: profile.analysisMarkers };
    const grew = profile.impeto > before.impeto || profile.analysisMarkers > before.markers;
    if (!grew || !meterRef.current) return;
    const filled = meterRef.current.querySelectorAll('.meter-slot.is-filled');
    const last = filled[filled.length - 1];
    // anime sobrescreve o transform inline: repete a inclinação dos espaços do ímpeto
    const skewX = last?.classList.contains('-skew-x-12') ? -12 : 0;
    if (last) anime({ targets: last, scale: [1.5, 1], skewX, duration: 500, easing: 'easeOutBack' });
  }, [profile.impeto, profile.analysisMarkers]);

  const buyDie = (cost: number, sides: number) => {
    const spent = spendImpeto(profile, cost);
    if (spent) onChange({ ...spent, pendingBonusDice: [...spent.pendingBonusDice, sides] });
  };

  // Devolve o ímpeto de um dado comprado e ainda não usado
  const refundDie = (index: number) => {
    const sides = profile.pendingBonusDice[index];
    const cost = impetoDiceOptions('aprimorado').find((o) => o.sides === sides)?.cost ?? 1;
    const rest = profile.pendingBonusDice.filter((_, i) => i !== index);
    onChange(fillImpeto({ ...profile, pendingBonusDice: rest }, cost, coreRank));
  };

  const boost = (attribute: ProfileAttribute) => {
    const next = boostAttributeForScene(profile, attribute);
    if (next) onChange(next);
    setChoosingBoost(false);
  };

  const payPD = (amount: number, apply: (state: ProfileState) => ProfileState) => {
    if (pd < amount || !onSpendPD(amount)) return;
    onChange(apply(profile));
  };

  const capacity = impetoCapacity(coreRank);
  const maxMarkers = analysisMax(coreRank);
  const boosts = Object.entries(profile.sceneBoosts).filter(([, steps]) => (steps ?? 0) > 0);

  return (
    <div
      className="card-occult space-y-2 transition-colors"
      style={definition ? { boxShadow: `inset 3px 0 0 ${color}` } : undefined}
    >
      {/* Cabeçalho: escolha do perfil */}
      <div className="flex items-center gap-2 flex-wrap">
        <label htmlFor="profile-select" className="font-display text-lg leading-none text-primary uppercase">
          Perfil
        </label>
        <select
          id="profile-select"
          value={profile.id ?? ''}
          onChange={(e) => onSelectProfile((e.target.value || null) as ProfileId | null)}
          className="bg-black border border-primary text-sm px-1.5 h-7 font-display uppercase focus:outline-none focus:ring-1 focus:ring-primary"
          style={{ color: definition ? color : undefined }}
        >
          <option value="">— Escolha —</option>
          {PROFILE_IDS.map((id) => (
            <option key={id} value={id}>
              {PROFILES[id].name}
            </option>
          ))}
        </select>
        {definition && (
          <span className="text-[10px] font-mono text-white/50 italic truncate">{definition.motto}</span>
        )}
        {definition && (
          <button
            type="button"
            onClick={onNewScene}
            className={`${smallButton} ml-auto flex items-center gap-1 border-primary/50 text-primary/80 hover:text-primary hover:border-primary`}
            title="Nova cena: esvazia o ímpeto, perde marcadores, encerra aumentos de atributo e aplica habilidades de início de cena"
          >
            <Clapperboard size={12} /> Nova cena
          </button>
        )}
      </div>

      {!definition && (
        <p className="text-[11px] font-mono text-white/40">
          Escolha um perfil para receber a habilidade de perfil e liberar as habilidades dele na aba Habilidades.
        </p>
      )}

      {/* ================= EXECUTOR: barra de ímpeto ================= */}
      {profile.id === 'executor' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>
              Ímpeto · {RANK_LABELS[coreRank ?? 'base']}
            </span>
            <span className="text-[10px] font-mono text-white/50">
              {profile.impeto}/{capacity}
            </span>
          </div>
          <div ref={meterRef} className="impeto-bar flex gap-1" role="meter" aria-valuenow={profile.impeto} aria-valuemax={capacity} aria-label="Barra de ímpeto">
            {Array.from({ length: capacity }, (_, i) => {
              const filled = i < profile.impeto;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onChange({ ...profile, impeto: filled && i === profile.impeto - 1 ? i : i + 1 })}
                  className={`meter-slot ${filled ? 'is-filled' : ''} flex-1 h-5 border-2 -skew-x-12 transition-colors`}
                  style={{
                    borderColor: color,
                    backgroundColor: filled ? color : 'transparent',
                    boxShadow: filled ? `0 0 10px ${color}aa` : undefined,
                  }}
                  title={`Ajustar ímpeto para ${filled && i === profile.impeto - 1 ? i : i + 1}`}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => onChange(fillImpeto(profile, impetoPerFailure(coreRank), coreRank))}
              disabled={profile.impeto >= capacity}
              className={smallButton}
              style={{ borderColor: color, color }}
              title="Falhou em um teste fora do painel de testes"
            >
              Falha · +{impetoPerFailure(coreRank)}
            </button>
            {impetoDiceOptions(coreRank).map(({ cost, sides }) => (
              <button
                key={sides}
                type="button"
                onClick={() => buyDie(cost, sides)}
                disabled={profile.impeto < cost}
                className={`${smallButton} text-black border-transparent`}
                style={{ backgroundColor: color }}
                title={`Apaga ${cost} espaço(s): +1d${sides} no próximo teste`}
              >
                −{cost} · +1d{sides}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setChoosingBoost((v) => !v)}
              disabled={profile.impeto < IMPETO_BIG_COST}
              className={smallButton}
              style={{ borderColor: color, color }}
              title="Apaga 3 espaços: um atributo sobe um passo até o fim da cena"
            >
              −3 · Atributo
            </button>
            <button
              type="button"
              onClick={() => {
                const spent = spendImpeto(profile, IMPETO_BIG_COST);
                if (spent) onChange(spent);
              }}
              disabled={profile.impeto < IMPETO_BIG_COST}
              className={smallButton}
              style={{ borderColor: color, color }}
              title="Apaga 3 espaços: uma ação extra em cena de conflito"
            >
              −3 · Ação extra
            </button>
          </div>

          {choosingBoost && (
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono text-white/60">Aumentar até o fim da cena:</span>
              {ATTRIBUTE_OPTIONS.map(({ key, label }) => (
                <button key={key} type="button" onClick={() => boost(key)} className={smallButton} style={{ borderColor: color, color }}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {knows('executor.carregar-impeto') && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-mono text-white/50">Carregar ímpeto:</span>
              <button
                type="button"
                onClick={() => payPD(2, (s) => fillImpeto(s, 1, coreRank))}
                disabled={pd < 2 || profile.impeto >= capacity}
                className={smallButton}
                style={{ borderColor: color, color }}
              >
                2 PD · +1
              </button>
              {knows('executor.carregar-impeto') === 'aprimorado' && (
                <button
                  type="button"
                  onClick={() => payPD(5, (s) => fillImpeto(s, 2, coreRank))}
                  disabled={pd < 5 || profile.impeto >= capacity}
                  className={smallButton}
                  style={{ borderColor: color, color }}
                >
                  5 PD · +2
                </button>
              )}
            </div>
          )}

          {profile.pendingBonusDice.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-mono text-white/60">Próximo teste:</span>
              {profile.pendingBonusDice.map((sides, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1 h-5 pl-1.5 pr-0.5 text-[10px] font-mono font-bold text-black"
                  style={{ backgroundColor: color }}
                >
                  +1d{sides}
                  <button type="button" onClick={() => refundDie(i)} title="Desistir (devolve o ímpeto)" className="hover:opacity-60">
                    <X size={10} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= ANALISTA: marcadores de análise ================= */}
      {profile.id === 'analista' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>
              Análise · {RANK_LABELS[coreRank ?? 'base']}
            </span>
            <span className="text-[10px] font-mono text-white/50">
              {profile.analysisMarkers}/{maxMarkers}
            </span>
          </div>
          <div ref={meterRef} className="analysis-markers flex gap-1.5 flex-wrap" role="meter" aria-valuenow={profile.analysisMarkers} aria-valuemax={maxMarkers} aria-label="Marcadores de análise">
            {Array.from({ length: maxMarkers }, (_, i) => {
              const filled = i < profile.analysisMarkers;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onChange({ ...profile, analysisMarkers: filled && i === profile.analysisMarkers - 1 ? i : i + 1 })}
                  className={`meter-slot ${filled ? 'is-filled' : ''} w-5 h-5 rotate-45 border-2 transition-colors`}
                  style={{
                    borderColor: color,
                    backgroundColor: filled ? color : 'transparent',
                    boxShadow: filled ? `0 0 10px ${color}aa` : undefined,
                  }}
                  title={`Ajustar marcadores para ${filled && i === profile.analysisMarkers - 1 ? i : i + 1}`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => onChange(gainAnalysis(profile, analysisPerAction(coreRank), coreRank))}
              disabled={profile.analysisMarkers >= maxMarkers}
              className={`${smallButton} text-black border-transparent`}
              style={{ backgroundColor: color }}
              title="Gasta uma ação para analisar"
            >
              Analisar · +{analysisPerAction(coreRank)}
            </button>
            {knows('analista.analise-rapida') && (
              <>
                <button
                  type="button"
                  onClick={() => payPD(1, (s) => gainAnalysis(s, 1, coreRank))}
                  disabled={pd < 1 || profile.analysisMarkers >= maxMarkers}
                  className={smallButton}
                  style={{ borderColor: color, color }}
                  title="Análise rápida (ação livre, uma vez por rodada)"
                >
                  Rápida · 1 PD · +1
                </button>
                {knows('analista.analise-rapida') === 'aprimorado' && (
                  <button
                    type="button"
                    onClick={() => payPD(3, (s) => gainAnalysis(s, 2, coreRank))}
                    disabled={pd < 3 || profile.analysisMarkers >= maxMarkers}
                    className={smallButton}
                    style={{ borderColor: color, color }}
                  >
                    3 PD · +2
                  </button>
                )}
              </>
            )}
          </div>
          <p className="text-[10px] font-mono text-white/40">Gaste os marcadores nos dados do resultado do teste (−1/+1).</p>
        </div>
      )}

      {/* ================= VIGILANTE: prontidão ================= */}
      {profile.id === 'vigilante' && (
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>
            Prontidão · {RANK_LABELS[coreRank ?? 'base']}
          </span>
          <p className="text-[10px] font-mono text-white/50">
            No resultado de um teste, use "Prontidão" ({PRONTIDAO_COST} PD) e escolha{' '}
            {coreRank === 'base' ? 'um dado' : 'um ou mais dados'} para re-rolar
            {coreRank === 'maximo' ? ', inclusive resultados 1.' : ' (resultados 1 não).'}
          </p>
        </div>
      )}

      {boosts.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {boosts.map(([attribute, steps]) => (
            <span key={attribute} className="text-[10px] font-mono border px-1" style={{ borderColor: color, color }}>
              {ATTRIBUTE_OPTIONS.find((a) => a.key === attribute)?.label} +{steps} passo · até o fim da cena
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
