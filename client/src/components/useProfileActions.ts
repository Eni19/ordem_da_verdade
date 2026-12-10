// Ações do perfil psicológico (ganhar/gastar ímpeto e análise), prontas para a interface.
// A regra fica em utils/profiles; aqui só se monta a lista de botões.

import { useMemo } from 'react';
import { type AbilityRank } from '@/data/profiles';
import {
  IMPETO_BIG_COST,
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

export const ATTRIBUTE_OPTIONS: Array<{ key: ProfileAttribute; label: string; short: string }> = [
  { key: 'físico', label: 'Físico', short: 'FÍS' },
  { key: 'mental', label: 'Mental', short: 'MEN' },
  { key: 'emoção', label: 'Emoção', short: 'EMO' },
];

export interface ProfileAction {
  id: string;
  label: string;
  cost?: string; // ex.: "−1", "+2"
  hint: string;
  disabled?: boolean;
  /** "boost" abre a escolha do atributo em vez de agir na hora. */
  opensBoost?: boolean;
  onSelect: () => void;
}

interface Options {
  profile: ProfileState;
  coreRank: AbilityRank | null;
  skills: ProfileSkillLike[];
  pd: number;
  onChange: (next: ProfileState) => void;
  onSpendPD: (amount: number) => boolean;
}

export function useProfileActions({ profile, coreRank, skills, pd, onChange, onSpendPD }: Options) {
  const capacity = impetoCapacity(coreRank);
  const maxMarkers = analysisMax(coreRank);

  const payPD = (amount: number, apply: (state: ProfileState) => ProfileState) => {
    if (pd < amount || !onSpendPD(amount)) return;
    onChange(apply(profile));
  };

  const actions: ProfileAction[] = useMemo(() => {
    const knows = (abilityId: string) => getAbilityRank(skills, abilityId);
    if (profile.id === 'executor') {
      const list: ProfileAction[] = [
        {
          id: 'fail',
          label: 'Falhou',
          cost: `+${impetoPerFailure(coreRank)}`,
          hint: `Falhou num teste fora do painel de testes: +${impetoPerFailure(coreRank)} ímpeto`,
          disabled: profile.impeto >= capacity,
          onSelect: () => onChange(fillImpeto(profile, impetoPerFailure(coreRank), coreRank)),
        },
        ...impetoDiceOptions(coreRank).map(({ cost, sides }) => ({
          id: `die-${sides}`,
          label: `+1d${sides}`,
          cost: `−${cost}`,
          hint: `Apaga ${cost} espaço(s): +1d${sides} no próximo teste`,
          disabled: profile.impeto < cost,
          onSelect: () => {
            const spent = spendImpeto(profile, cost);
            if (spent) onChange({ ...spent, pendingBonusDice: [...spent.pendingBonusDice, sides] });
          },
        })),
        {
          id: 'boost',
          label: 'Atributo',
          cost: `−${IMPETO_BIG_COST}`,
          hint: 'Apaga 3 espaços: um atributo sobe um passo até o fim da cena',
          disabled: profile.impeto < IMPETO_BIG_COST,
          opensBoost: true,
          onSelect: () => {},
        },
        {
          id: 'extra',
          label: 'Ação extra',
          cost: `−${IMPETO_BIG_COST}`,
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
          label: 'Carregar',
          cost: '2 PD',
          hint: 'Carregar ímpeto: gasta 2 PD para +1 ímpeto',
          disabled: pd < 2 || profile.impeto >= capacity,
          onSelect: () => payPD(2, (s) => fillImpeto(s, 1, coreRank)),
        });
        if (charge === 'aprimorado') {
          list.push({
            id: 'charge-2',
            label: 'Carregar +2',
            cost: '5 PD',
            hint: 'Carregar ímpeto: gasta 5 PD para +2 ímpeto',
            disabled: pd < 5 || profile.impeto >= capacity,
            onSelect: () => payPD(5, (s) => fillImpeto(s, 2, coreRank)),
          });
        }
      }
      return list;
    }
    if (profile.id === 'analista') {
      const list: ProfileAction[] = [
        {
          id: 'analyze',
          label: 'Analisar',
          cost: `+${analysisPerAction(coreRank)}`,
          hint: `Gasta uma ação para analisar: +${analysisPerAction(coreRank)} marcadores`,
          disabled: profile.analysisMarkers >= maxMarkers,
          onSelect: () => onChange(gainAnalysis(profile, analysisPerAction(coreRank), coreRank)),
        },
      ];
      const quick = knows('analista.analise-rapida');
      if (quick) {
        list.push({
          id: 'quick-1',
          label: 'Rápida',
          cost: '1 PD',
          hint: 'Análise rápida (ação livre, uma vez por rodada): 1 PD para +1 marcador',
          disabled: pd < 1 || profile.analysisMarkers >= maxMarkers,
          onSelect: () => payPD(1, (s) => gainAnalysis(s, 1, coreRank)),
        });
        if (quick === 'aprimorado') {
          list.push({
            id: 'quick-2',
            label: 'Rápida +2',
            cost: '3 PD',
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
  }, [profile, coreRank, pd, skills, capacity, maxMarkers]);

  const boost = (attribute: ProfileAttribute) => {
    const next = boostAttributeForScene(profile, attribute);
    if (next) onChange(next);
  };

  // Devolve o ímpeto de um dado comprado e ainda não usado
  const refundDie = (index: number) => {
    const sides = profile.pendingBonusDice[index];
    const cost = impetoDiceOptions('aprimorado').find((o) => o.sides === sides)?.cost ?? 1;
    const rest = profile.pendingBonusDice.filter((_, i) => i !== index);
    onChange(fillImpeto({ ...profile, pendingBonusDice: rest }, cost, coreRank));
  };

  const value = profile.id === 'executor' ? profile.impeto : profile.id === 'analista' ? profile.analysisMarkers : null;
  const max = profile.id === 'executor' ? capacity : profile.id === 'analista' ? maxMarkers : null;
  const setValue = (next: number) => {
    if (max === null) return;
    const clamped = Math.max(0, Math.min(max, next));
    onChange(profile.id === 'executor' ? { ...profile, impeto: clamped } : { ...profile, analysisMarkers: clamped });
  };

  return { actions, boost, refundDie, value, max, setValue };
}
