// Painel do perfil psicológico (fica no lugar onde antes era a defesa):
// Executor = barra de ímpeto, Analista = marcadores de análise, Vigilante = prontidão.
// A escolha do perfil fica no topo da ficha (ProfileSelect).
// Visual: fundo padrão dos cartões da ficha e interface limpa (contador, segmentos, botão branco).

import { useCallback, useMemo, useState } from 'react';
import { ArrowBigUp, ArrowLeft, Clapperboard, Dices, Flame, Search, Zap, X, FastForward, BatteryCharging } from 'lucide-react';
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
import ActionWheel, { type WheelAction } from '@/components/ActionWheel';

const ATTRIBUTE_OPTIONS: Array<{ key: ProfileAttribute; label: string; short: string }> = [
  { key: 'físico', label: 'Físico', short: 'FÍS' },
  { key: 'mental', label: 'Mental', short: 'MEN' },
  { key: 'emoção', label: 'Emoção', short: 'EMO' },
];

// ---------- Seletor no topo da ficha ----------

export function ProfileSelect({
  profileId,
  onSelectProfile,
}: {
  profileId: ProfileId | null;
  onSelectProfile: (id: ProfileId | null) => void;
}) {
  const color = profileId ? PROFILES[profileId].color : undefined;
  return (
    <select
      value={profileId ?? ''}
      onChange={(e) => onSelectProfile((e.target.value || null) as ProfileId | null)}
      aria-label="Perfil psicológico"
      title={profileId ? PROFILES[profileId].motto : 'Escolha o perfil psicológico'}
      className="input-occult text-lg md:text-2xl font-display uppercase bg-black border-b-2 border-primary focus:border-primary min-w-0 px-2 py-1 cursor-pointer"
      style={color ? { color, borderColor: color } : undefined}
    >
      <option value="" className="text-primary">Perfil</option>
      {PROFILE_IDS.map((id) => (
        <option key={id} value={id} style={{ color: PROFILES[id].color }}>
          {PROFILES[id].name}
        </option>
      ))}
    </select>
  );
}

interface ProfilePanelProps {
  profile: ProfileState;
  coreRank: AbilityRank | null;
  skills: ProfileSkillLike[];
  pd: number; // Determinação atual (PD)
  onChange: (next: ProfileState) => void;
  onSpendPD: (amount: number) => boolean;
  onNewScene: () => void;
}

export default function ProfilePanel({ profile, coreRank, skills, pd, onChange, onSpendPD, onNewScene }: ProfilePanelProps) {
  const definition = profile.id ? PROFILES[profile.id] : null;
  const color = definition?.color ?? '#ff1744';
  const rank = coreRank ?? 'base';
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelMode, setWheelMode] = useState<'main' | 'boost'>('main');
  const knows = (abilityId: string) => getAbilityRank(skills, abilityId);

  const setOpen = useCallback((open: boolean) => {
    setWheelOpen(open);
    if (!open) setWheelMode('main');
  }, []);

  const capacity = impetoCapacity(coreRank);
  const maxMarkers = analysisMax(coreRank);
  const boosts = Object.entries(profile.sceneBoosts).filter(([, steps]) => (steps ?? 0) > 0);

  const payPD = (amount: number, apply: (state: ProfileState) => ProfileState) => {
    if (pd < amount || !onSpendPD(amount)) return;
    onChange(apply(profile));
  };

  // Devolve o ímpeto de um dado comprado e ainda não usado
  const refundDie = (index: number) => {
    const sides = profile.pendingBonusDice[index];
    const cost = impetoDiceOptions('aprimorado').find((o) => o.sides === sides)?.cost ?? 1;
    const rest = profile.pendingBonusDice.filter((_, i) => i !== index);
    onChange(fillImpeto({ ...profile, pendingBonusDice: rest }, cost, coreRank));
  };

  const actions: WheelAction[] = useMemo(() => {
    if (profile.id === 'executor') {
      if (wheelMode === 'boost') {
        return [
          ...ATTRIBUTE_OPTIONS.map(({ key, label, short }) => ({
            id: `boost-${key}`,
            label: short,
            sub: '+1 passo',
            hint: `${label} sobe um passo até o fim da cena (−3 ímpeto)`,
            onSelect: () => {
              const next = boostAttributeForScene(profile, key);
              if (next) onChange(next);
            },
          })),
          { id: 'back', label: 'Voltar', hint: 'Voltar às ações', icon: ArrowLeft, onSelect: () => (setWheelMode('main'), 'keep' as const) },
        ];
      }
      const list: WheelAction[] = [
        {
          id: 'fail',
          label: `+${impetoPerFailure(coreRank)}`,
          sub: 'falha',
          icon: Flame,
          hint: `Falhou num teste fora do painel de testes: +${impetoPerFailure(coreRank)} ímpeto`,
          disabled: profile.impeto >= capacity,
          onSelect: () => onChange(fillImpeto(profile, impetoPerFailure(coreRank), coreRank)),
        },
        ...impetoDiceOptions(coreRank).map(({ cost, sides }) => ({
          id: `die-${sides}`,
          label: `1d${sides}`,
          sub: `−${cost}`,
          icon: Dices,
          hint: `Apaga ${cost} espaço(s): +1d${sides} no próximo teste`,
          disabled: profile.impeto < cost,
          onSelect: () => {
            const spent = spendImpeto(profile, cost);
            if (spent) onChange({ ...spent, pendingBonusDice: [...spent.pendingBonusDice, sides] });
          },
        })),
        {
          id: 'boost',
          label: 'Atr',
          sub: `−${IMPETO_BIG_COST}`,
          icon: ArrowBigUp,
          hint: 'Apaga 3 espaços: um atributo sobe um passo até o fim da cena',
          disabled: profile.impeto < IMPETO_BIG_COST,
          onSelect: () => (setWheelMode('boost'), 'keep' as const),
        },
        {
          id: 'extra',
          label: 'Ação',
          sub: `−${IMPETO_BIG_COST}`,
          icon: FastForward,
          hint: 'Apaga 3 espaços: uma ação extra em cena de conflito',
          disabled: profile.impeto < IMPETO_BIG_COST,
          onSelect: () => {
            const spent = spendImpeto(profile, IMPETO_BIG_COST);
            if (spent) onChange(spent);
          },
        },
      ];
      const charge = knows('executor.carregar-impeto');
      if (charge) {
        list.push({
          id: 'charge-1',
          label: '2 PD',
          sub: '+1',
          icon: BatteryCharging,
          hint: 'Carregar ímpeto: gasta 2 PD para +1 ímpeto',
          disabled: pd < 2 || profile.impeto >= capacity,
          onSelect: () => payPD(2, (s) => fillImpeto(s, 1, coreRank)),
        });
        if (charge === 'aprimorado') {
          list.push({
            id: 'charge-2',
            label: '5 PD',
            sub: '+2',
            icon: BatteryCharging,
            hint: 'Carregar ímpeto: gasta 5 PD para +2 ímpeto',
            disabled: pd < 5 || profile.impeto >= capacity,
            onSelect: () => payPD(5, (s) => fillImpeto(s, 2, coreRank)),
          });
        }
      }
      return list;
    }
    if (profile.id === 'analista') {
      const list: WheelAction[] = [
        {
          id: 'analyze',
          label: `+${analysisPerAction(coreRank)}`,
          sub: 'ação',
          icon: Search,
          hint: `Gasta uma ação para analisar: +${analysisPerAction(coreRank)} marcadores`,
          disabled: profile.analysisMarkers >= maxMarkers,
          onSelect: () => onChange(gainAnalysis(profile, analysisPerAction(coreRank), coreRank)),
        },
      ];
      const quick = knows('analista.analise-rapida');
      if (quick) {
        list.push({
          id: 'quick-1',
          label: '1 PD',
          sub: '+1',
          icon: Zap,
          hint: 'Análise rápida (ação livre, uma vez por rodada): 1 PD para +1 marcador',
          disabled: pd < 1 || profile.analysisMarkers >= maxMarkers,
          onSelect: () => payPD(1, (s) => gainAnalysis(s, 1, coreRank)),
        });
        if (quick === 'aprimorado') {
          list.push({
            id: 'quick-2',
            label: '3 PD',
            sub: '+2',
            icon: Zap,
            hint: 'Análise rápida aprimorada: 3 PD para +2 marcadores',
            disabled: pd < 3 || profile.analysisMarkers >= maxMarkers,
            onSelect: () => payPD(3, (s) => gainAnalysis(s, 2, coreRank)),
          });
        }
      }
      return list;
    }
    return [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, coreRank, wheelMode, pd, skills, capacity, maxMarkers]);

  // ---------- Sem perfil ----------
  if (!definition) {
    return (
      <div className="profile-ui card-occult relative flex-1 p-0 min-h-[112px]">
        <div className="relative flex flex-col justify-center gap-1.5 h-full p-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Perfil</span>
          <p className="text-[11px] leading-snug text-primary/50">
            Escolha um perfil no topo da ficha, ao lado da vocação, para ver o ímpeto ou a análise aqui.
          </p>
        </div>
      </div>
    );
  }

  const meterName = definition.core.name; // Ímpeto / Análise / Prontidão
  const value = profile.id === 'executor' ? profile.impeto : profile.id === 'analista' ? profile.analysisMarkers : null;
  const max = profile.id === 'executor' ? capacity : profile.id === 'analista' ? maxMarkers : null;
  const setValue = (next: number) =>
    onChange(profile.id === 'executor' ? { ...profile, impeto: next } : { ...profile, analysisMarkers: next });

  return (
    <div className="profile-ui card-occult relative flex-1 p-0 min-h-[112px]" style={{ '--profile-color': color } as React.CSSProperties}>

      <div className="relative flex flex-col gap-2 h-full p-3">
        {/* Cabeçalho */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{meterName}</span>
          {/* Dados comprados e aumentos ficam no cabeçalho, para o painel não crescer
              e continuar alinhado com a caixa da vitalidade */}
          {profile.pendingBonusDice.length > 0 || boosts.length > 0 ? (
            <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto [scrollbar-width:none]">
              {profile.pendingBonusDice.map((sides, i) => (
                <span key={`d${i}`} className="flex-shrink-0 flex items-center gap-0.5 h-4 pl-1.5 pr-0.5 rounded-full bg-primary text-black text-[9px] font-semibold" title="Somado ao próximo teste">
                  +d{sides}
                  <button type="button" onClick={() => refundDie(i)} title="Desistir (devolve o ímpeto)" aria-label={`Desistir do d${sides}`} className="hover:opacity-60">
                    <X size={9} />
                  </button>
                </span>
              ))}
              {boosts.map(([attribute, steps]) => (
                <span key={attribute} className="flex-shrink-0 rounded-full border border-primary/60 h-4 px-1.5 flex items-center text-[9px] text-primary" title="Aumento até o fim da cena">
                  {ATTRIBUTE_OPTIONS.find((a) => a.key === attribute)?.short} +{steps}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-[10px] text-primary/50">{RANK_LABELS[rank]}</span>
          )}
          <button
            type="button"
            onClick={onNewScene}
            className="ml-auto w-6 h-6 rounded-full flex items-center justify-center border border-primary/40 text-primary/70 hover:bg-primary hover:text-black transition-colors"
            title="Nova cena: esvazia o ímpeto, perde marcadores, encerra aumentos de atributo e aplica habilidades de início de cena"
            aria-label="Nova cena"
          >
            <Clapperboard size={12} />
          </button>
        </div>

        {/* Contador + medidor · roda */}
        <div className="flex items-center gap-3 flex-1">
          <div className="flex-1 min-w-0 space-y-2">
            {value !== null && max !== null ? (
              <>
                <div className="flex items-baseline gap-1 text-primary leading-none">
                  <span className="text-4xl font-light tabular-nums">{value}</span>
                  <span className="text-sm text-primary/50 tabular-nums">/ {max}</span>
                </div>
                {/* Segmentos (ímpeto) ou pontos (análise); clique ajusta o valor */}
                <div
                  className={`flex ${profile.id === 'executor' ? 'gap-1' : 'gap-1.5 flex-wrap'}`}
                  role="meter"
                  aria-valuenow={value}
                  aria-valuemax={max}
                  aria-label={profile.id === 'executor' ? 'Barra de ímpeto' : 'Marcadores de análise'}
                >
                  {Array.from({ length: max }, (_, i) => {
                    const filled = i < value;
                    const isLast = filled && i === value - 1;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setValue(isLast ? i : i + 1)}
                        className={`meter-pip ${profile.id === 'executor' ? 'is-segment flex-1' : 'is-dot'} ${filled ? 'is-filled' : ''}`}
                        title={`Ajustar para ${isLast ? i : i + 1}`}
                      />
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-[11px] leading-snug text-primary/70">
                No resultado de um teste, use <strong className="text-primary">Prontidão</strong> ({PRONTIDAO_COST} PD) e escolha{' '}
                {coreRank === 'base' || !coreRank ? 'um dado' : 'um ou mais dados'} para re-rolar
                {coreRank === 'maximo' ? ', inclusive resultados 1.' : ' (resultados 1 não).'}
              </p>
            )}
          </div>

          {actions.length > 0 && (
            <ActionWheel
              actions={actions}
              open={wheelOpen}
              onOpenChange={setOpen}
              label={profile.id === 'executor' ? 'Usar ímpeto' : 'Analisar / usar análise'}
            />
          )}
        </div>

      </div>
    </div>
  );
}
