// Ações do perfil psicológico (ganhar/gastar ímpeto e análise), prontas para a interface.
// A regra fica em utils/profiles; aqui só se monta a lista de botões.

import { useMemo } from 'react';
import { findProfileAbility, type AbilityRank } from '@/data/profiles';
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
  markUsed,
  spendImpeto,
  startNewRound,
  wasUsed,
  type Limite,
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
  pv: number;
  onChange: (next: ProfileState) => void;
  onSpendPD: (amount: number) => boolean;
  onGainPD: (amount: number) => void;
  onSpendPV: (amount: number) => boolean;
}

/** Botão de uma habilidade aprendida: o que cobra, o limite de uso e o que faz no perfil. */
interface UsoHabilidade {
  slug: string; // id da habilidade no catálogo
  id?: string; // quando a habilidade tem mais de um botão
  label: string;
  cost: string;
  hint: string;
  pd?: number;
  pv?: number;
  ganhaPd?: number;
  limite?: Limite;
  cheio?: boolean; // o recurso já está no máximo
  apply?: (state: ProfileState) => ProfileState;
}

export function useProfileActions({ profile, coreRank, skills, pd, pv, onChange, onSpendPD, onGainPD, onSpendPV }: Options) {
  const capacity = impetoCapacity(coreRank);
  const maxMarkers = analysisMax(coreRank);

  const usar = (u: UsoHabilidade): ProfileAction => {
    const usada = !!u.limite && wasUsed(profile, u.slug);
    const nome = findProfileAbility(u.slug)?.name ?? u.label;
    return {
      id: u.id ?? u.slug,
      label: u.label,
      cost: usada ? 'usada' : u.cost,
      hint: `${nome}: ${usada ? `já usada nesta ${u.limite}` : u.hint}`,
      disabled: usada || u.cheio || pd < (u.pd ?? 0) || pv < (u.pv ?? 0),
      onSelect: () => {
        if (u.pd && !onSpendPD(u.pd)) return;
        if (u.pv && !onSpendPV(u.pv)) return;
        if (u.ganhaPd) onGainPD(u.ganhaPd);
        const next = u.apply?.(profile) ?? profile;
        onChange(u.limite ? markUsed(next, u.slug, u.limite) : next);
      },
    };
  };

  const actions: ProfileAction[] = useMemo(() => {
    const comDado = (sides: number) => (s: ProfileState) => ({ ...s, freeDice: [...s.freeDice, sides] });
    /** Junta os botões da habilidade, se a ficha a tem. */
    const da = (slug: string, montar: (aprimorada: boolean) => Array<Omit<UsoHabilidade, 'slug'>>): ProfileAction[] => {
      const rank = getAbilityRank(skills, slug);
      return rank ? montar(rank !== 'base').map((u) => usar({ ...u, slug })) : [];
    };
    if (profile.id === 'executor') {
      const list: ProfileAction[] = [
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
      const barraCheia = profile.impeto >= capacity;
      list.push(
        ...da('executor.carregar-impeto', (apr) => [
          { id: 'charge-1', label: 'Carregar', cost: '2 PD', pd: 2, limite: 'rodada', cheio: barraCheia, hint: 'gasta 2 PD para +1 ímpeto', apply: (s) => fillImpeto(s, 1, coreRank) },
          ...(apr
            ? [{ id: 'charge-2', label: 'Carregar +2', cost: '5 PD', pd: 5, limite: 'rodada' as const, cheio: barraCheia, hint: 'gasta 5 PD para +2 ímpeto', apply: (s: ProfileState) => fillImpeto(s, 2, coreRank) }]
            : []),
        ]),
        ...da('executor.incansavel', (apr) => [
          { label: 'Incansável', cost: '5 PV', pv: 5, limite: apr ? 'rodada' : 'cena', hint: 'gasta 5 PV para uma ação extra em cena de conflito' },
        ]),
        ...da('executor.estoico', (apr) => {
          const sides = apr ? 6 : 4;
          const recupera = apr ? 9 : 6;
          const primeira = !wasUsed(profile, 'executor.estoico');
          return [
            {
              label: 'Estóico',
              cost: primeira ? `+1d${sides} +${recupera} PD` : `+1d${sides}`,
              hint: `teste de trauma: +1d${sides}${primeira ? ` e recupera ${recupera} PD (primeiro da cena)` : ''}`,
              ganhaPd: primeira ? recupera : 0,
              // o dado vale sempre; só os PD são do primeiro teste da cena
              apply: (s) => markUsed(comDado(sides)(s), 'executor.estoico', 'cena'),
            },
          ];
        }),
        ...da('executor.tenacidade', (apr) => {
          const sides = apr ? 6 : 4;
          return [{ label: 'Tenacidade', cost: `+1d${sides}`, hint: `teste de lesão: +1d${sides}`, apply: comDado(sides) }];
        }),
        ...da('executor.forca-bruta', (apr) =>
          apr ? [{ label: 'Tentar de novo', cost: '3 PD', pd: 3, hint: 'desafio de acesso: gasta 3 PD para tentar de novo na mesma ação' }] : [],
        ),
      );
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
      const marcadoresCheios = profile.analysisMarkers >= maxMarkers;
      const ganhar = (n: number) => (s: ProfileState) => gainAnalysis(s, n, coreRank);
      list.push(
        ...da('analista.analise-rapida', (apr) => [
          { id: 'quick-1', label: 'Rápida', cost: '1 PD', pd: 1, limite: 'rodada', cheio: marcadoresCheios, hint: 'ação livre, 1 PD para +1 marcador', apply: ganhar(1) },
          ...(apr
            ? [{ id: 'quick-2', label: 'Rápida +2', cost: '3 PD', pd: 3, limite: 'rodada' as const, cheio: marcadoresCheios, hint: 'ação livre, 3 PD para +2 marcadores', apply: ganhar(2) }]
            : []),
        ]),
        ...da('analista.leitura-de-combate', (apr) => [
          { label: 'Defender-se', cost: apr ? '+2' : '+1', cheio: marcadoresCheios, hint: `gastou uma ação para se defender em combate: +${apr ? 2 : 1} marcador(es)`, apply: ganhar(apr ? 2 : 1) },
        ]),
        ...da('analista.amor-pela-descoberta', (apr) => [
          { label: 'Descoberta', cost: apr ? '+2 PD' : '+1 PD', ganhaPd: apr ? 2 : 1, hint: `informação nova em um ponto de interesse: recupera ${apr ? 2 : 1} PD` },
        ]),
        ...da('analista.olhar-infalivel', (apr) =>
          apr ? [] : [{ label: 'Olhar infalível', cost: '2 PD', pd: 2, hint: 'gasta 2 PD; depois toque no dado do teste de examinar para rolar de novo' }],
        ),
        ...da('analista.racionalidade-inflexivel', (apr) =>
          apr ? [{ label: 'Usar Mente', cost: '2 PD', pd: 2, hint: 'gasta 2 PD; ao rolar a perícia, escolha Mente como atributo' }] : [],
        ),
      );
      return list;
    }
    if (profile.id === 'vigilante') {
      return [
        usar({ slug: 'vigilante.prontidao', label: 'Prontidão', cost: `${PRONTIDAO_COST} PD`, pd: PRONTIDAO_COST, limite: 'rodada', hint: 'no teste de outro ser em alcance curto: gasta 2 PD e o dado é rolado de novo' }),
        ...da('vigilante.ecletico', (apr) => [
          { label: 'Eclético', cost: '1 PD', pd: 1, cheio: !apr && profile.pendingSteps > 0, hint: 'o dado da perícia do próximo teste sobe 1 passo, até o limite do patamar', apply: (s) => ({ ...s, pendingSteps: s.pendingSteps + 1 }) },
        ]),
        ...da('vigilante.aproveitar-brecha', (apr) => {
          const sides = apr ? 10 : 6;
          return [{ label: 'Brecha', cost: `+1d${sides}`, hint: `próximo teste contra quem errou o ataque: +1d${sides}`, apply: comDado(sides) }];
        }),
        ...da('vigilante.esquiva', (apr) =>
          apr ? [{ label: 'Esquiva', cost: '+1d6', limite: 'rodada', hint: 'soma 1d6 ao próximo teste; role Acrobacia contra o ataque', apply: comDado(6) }] : [],
        ),
        ...da('vigilante.guardiao', () => [
          { label: 'Guardião', cost: '2 PD', pd: 2, limite: 'rodada', hint: 'gasta 2 PD para ser o alvo no lugar de um aliado em alcance curto' },
        ]),
        ...da('vigilante.interrupcao-estrategica', (apr) => [
          { label: 'Interrupção', cost: '2 PD', pd: 2, limite: apr ? 'rodada' : 'cena', hint: 'gasta 2 PD para agir durante a ação de um inimigo' },
        ]),
        ...da('vigilante.antecipacao-tatica', (apr) =>
          apr ? [] : [{ label: 'Antecipação', cost: '2 PD', pd: 2, limite: 'cena', hint: 'no início do combate: gasta 2 PD para uma rodada antes de todos' }],
        ),
        ...da('vigilante.planejamento-defensivo', () => [
          { label: 'Planejamento', cost: '+1d6', hint: 'soma 1d6 ao próximo teste; confira na carta em quais testes vale', apply: comDado(6) },
        ]),
      ];
    }
    return [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, coreRank, pd, pv, skills, capacity, maxMarkers]);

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

  // Desiste do que uma habilidade somou ao próximo teste
  const dropFreeDie = (index: number) => onChange({ ...profile, freeDice: profile.freeDice.filter((_, i) => i !== index) });
  const refundStep = () => {
    if (profile.pendingSteps <= 0) return;
    onGainPD(1);
    onChange({ ...profile, pendingSteps: profile.pendingSteps - 1 });
  };
  const newRound = () => onChange(startNewRound(profile));

  const value = profile.id === 'executor' ? profile.impeto : profile.id === 'analista' ? profile.analysisMarkers : null;
  const max = profile.id === 'executor' ? capacity : profile.id === 'analista' ? maxMarkers : null;
  const setValue = (next: number) => {
    if (max === null) return;
    const clamped = Math.max(0, Math.min(max, next));
    onChange(profile.id === 'executor' ? { ...profile, impeto: clamped } : { ...profile, analysisMarkers: clamped });
  };

  return { actions, boost, refundDie, dropFreeDie, refundStep, newRound, value, max, setValue };
}
