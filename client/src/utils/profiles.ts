// Regras dos perfis psicológicos (Executor, Analista, Vigilante).
// Funções puras: recebem o estado do perfil e devolvem o novo estado.
//
// - O perfil escolhido fica em `profile.id`; os recursos de cena (ímpeto,
//   marcadores de análise, aumentos de atributo até o fim da cena) também.
// - O nível de cada habilidade (Base/Aprimorado/Máximo) fica no cartão da
//   habilidade na aba Habilidades (`skill.rank`); a ficha lê de lá.
// - "Nova cena" esvazia os recursos da cena anterior e aplica as habilidades
//   de início de cena (Ímpeto fervilhante, Análise instintiva).

import {
  PROFILES,
  describeAbility,
  findProfileAbility,
  isProfileId,
  type AbilityRank,
  type ProfileAbility,
  type ProfileId,
} from '@/data/profiles';
import { ATTRIBUTE_DICE, getAttributeStep } from '@/utils/dice';

export type ProfileAttribute = 'físico' | 'mental' | 'emoção';

export interface ProfileState {
  id: ProfileId | null;
  impeto: number; // Executor: espaços preenchidos
  analysisMarkers: number; // Analista: marcadores acumulados
  sceneBoosts: Partial<Record<ProfileAttribute, number>>; // passos extras até o fim da cena
  pendingBonusDice: number[]; // dados comprados (ímpeto) que entram no próximo teste
}

export interface ProfileSkillLike {
  catalogId?: string;
  rank?: AbilityRank;
}

export const createProfileState = (id: ProfileId | null = null): ProfileState => ({
  id,
  impeto: 0,
  analysisMarkers: 0,
  sceneBoosts: {},
  pendingBonusDice: [],
});

const nonNegativeInt = (value: unknown) => Math.max(0, Math.floor(Number(value) || 0));

export function normalizeProfile(raw: unknown): ProfileState {
  if (typeof raw !== 'object' || raw === null) return createProfileState();
  const r = raw as Record<string, unknown>;
  const boosts: ProfileState['sceneBoosts'] = {};
  if (typeof r.sceneBoosts === 'object' && r.sceneBoosts !== null) {
    for (const key of ['físico', 'mental', 'emoção'] as const) {
      const steps = nonNegativeInt((r.sceneBoosts as Record<string, unknown>)[key]);
      if (steps > 0) boosts[key] = steps;
    }
  }
  return {
    id: isProfileId(r.id) ? r.id : null,
    impeto: nonNegativeInt(r.impeto),
    analysisMarkers: nonNegativeInt(r.analysisMarkers),
    sceneBoosts: boosts,
    pendingBonusDice: Array.isArray(r.pendingBonusDice)
      ? r.pendingBonusDice.filter((d): d is number => typeof d === 'number' && d > 0)
      : [],
  };
}

// ---------- habilidades na aba Habilidades ----------

/** Rank da habilidade se a ficha a possui (null = não aprendida). */
export function getAbilityRank(skills: ProfileSkillLike[], abilityId: string): AbilityRank | null {
  const skill = skills.find((s) => s.catalogId === abilityId);
  return skill ? skill.rank ?? 'base' : null;
}

/** Rank da habilidade de perfil (núcleo). Com perfil escolhido, vale Base mesmo sem o cartão. */
export function getCoreRank(state: ProfileState, skills: ProfileSkillLike[]): AbilityRank | null {
  if (!state.id) return null;
  return getAbilityRank(skills, PROFILES[state.id].core.id) ?? 'base';
}

/** Campos de cartão de habilidade gerados a partir do catálogo. */
export function abilityToSkillFields(ability: ProfileAbility, rank: AbilityRank) {
  return {
    name: ability.name,
    origin: ability.core ? `Perfil · ${PROFILES[ability.profile].name}` : PROFILES[ability.profile].name,
    cost: ability.cost,
    effect: describeAbility(ability, rank),
    catalogId: ability.id,
    rank,
  };
}

/** Troca o perfil: tira o cartão da habilidade de perfil antiga e põe o da nova no começo. */
export function swapCoreSkill<T extends ProfileSkillLike & { id: string }>(
  skills: T[],
  previous: ProfileId | null,
  next: ProfileId | null,
  makeSkill: (fields: ReturnType<typeof abilityToSkillFields>) => T,
): T[] {
  const withoutOld = previous ? skills.filter((s) => s.catalogId !== PROFILES[previous].core.id) : skills;
  if (!next) return withoutOld;
  const core = PROFILES[next].core;
  if (withoutOld.some((s) => s.catalogId === core.id)) return withoutOld;
  return [makeSkill(abilityToSkillFields(core, 'base')), ...withoutOld];
}

export function isCatalogSkillValid(skill: ProfileSkillLike): boolean {
  return !!findProfileAbility(skill.catalogId);
}

// ---------- Executor: Ímpeto ----------

export const impetoCapacity = (rank: AbilityRank | null) => (rank === 'maximo' ? 7 : rank === 'aprimorado' ? 5 : 3);
export const impetoPerFailure = (rank: AbilityRank | null) => (rank === 'maximo' ? 2 : 1);

export function fillImpeto(state: ProfileState, amount: number, rank: AbilityRank | null): ProfileState {
  return { ...state, impeto: Math.max(0, Math.min(impetoCapacity(rank), state.impeto + amount)) };
}

/** Apaga espaços. null se não houver espaços suficientes. */
export function spendImpeto(state: ProfileState, amount: number): ProfileState | null {
  if (state.impeto < amount) return null;
  return { ...state, impeto: state.impeto - amount };
}

/** Opções de dado bônus pagas com ímpeto: −1 → d4; Aprimorado: −2 → d8. */
export function impetoDiceOptions(rank: AbilityRank | null): Array<{ cost: number; sides: number }> {
  return rank === 'aprimorado' || rank === 'maximo'
    ? [{ cost: 1, sides: 4 }, { cost: 2, sides: 8 }]
    : [{ cost: 1, sides: 4 }];
}

export const IMPETO_BIG_COST = 3; // aumento de atributo / ação extra

/** −3 ímpeto: +1 passo em um atributo até o fim da cena. */
export function boostAttributeForScene(state: ProfileState, attribute: ProfileAttribute): ProfileState | null {
  const spent = spendImpeto(state, IMPETO_BIG_COST);
  if (!spent) return null;
  return { ...spent, sceneBoosts: { ...spent.sceneBoosts, [attribute]: (spent.sceneBoosts[attribute] ?? 0) + 1 } };
}

/** Dado efetivo do atributo com os aumentos da cena (até d12; d20 só se já for d20). */
export function boostedAttributeDie(baseDie: number, steps = 0): number {
  if (steps <= 0) return baseDie;
  const cap = baseDie >= 20 ? ATTRIBUTE_DICE.length - 1 : ATTRIBUTE_DICE.indexOf(12);
  const index = Math.min(cap, getAttributeStep(baseDie) + steps);
  return Math.max(baseDie, ATTRIBUTE_DICE[index]);
}

// ---------- Analista: Análise ----------

export const analysisPerAction = (rank: AbilityRank | null) => (rank === 'maximo' ? 4 : rank === 'aprimorado' ? 3 : 2);
export const analysisMax = (rank: AbilityRank | null) => (rank === 'maximo' ? 8 : rank === 'aprimorado' ? 6 : 4);

export function gainAnalysis(state: ProfileState, amount: number, rank: AbilityRank | null): ProfileState {
  return {
    ...state,
    analysisMarkers: Math.max(0, Math.min(analysisMax(rank), state.analysisMarkers + amount)),
  };
}

export function spendAnalysis(state: ProfileState, amount = 1): ProfileState | null {
  if (state.analysisMarkers < amount) return null;
  return { ...state, analysisMarkers: state.analysisMarkers - amount };
}

/** Muda o resultado de um dado (marcador de análise): fica entre 1 e o máximo do dado. */
export function adjustDieResult(value: number, delta: number, sides: number): number {
  return Math.max(1, Math.min(sides, value + delta));
}

// ---------- Vigilante: Prontidão ----------

export const PRONTIDAO_COST = 2;

/** Dados com resultado 1 só podem ser re-rolados com Prontidão no Máximo. */
export function canProntidaoReroll(value: number, rank: AbilityRank | null): boolean {
  return value !== 1 || rank === 'maximo';
}

/** Com Aprimorado, uma mesma Prontidão re-rola vários dados. */
export const prontidaoAllowsMultiple = (rank: AbilityRank | null) => rank === 'aprimorado' || rank === 'maximo';

// ---------- Cena ----------

/**
 * Nova cena: o ímpeto se esvazia, os marcadores não usados se perdem e os
 * aumentos de atributo acabam. Depois aplica as habilidades de início de cena.
 */
export function startNewScene(state: ProfileState, skills: ProfileSkillLike[]): { state: ProfileState; applied: string[] } {
  let next: ProfileState = { ...state, impeto: 0, analysisMarkers: 0, sceneBoosts: {}, pendingBonusDice: [] };
  const applied: string[] = [];
  const coreRank = getCoreRank(state, skills);

  const fervilhante = getAbilityRank(skills, 'executor.impeto-fervilhante');
  if (state.id === 'executor' && fervilhante) {
    const amount = fervilhante === 'base' ? 1 : 2;
    next = fillImpeto(next, amount, coreRank);
    applied.push(`Ímpeto fervilhante: +${amount} ímpeto`);
  }
  const instintiva = getAbilityRank(skills, 'analista.analise-instintiva');
  if (state.id === 'analista' && instintiva) {
    next = gainAnalysis(next, 2, coreRank);
    applied.push('Análise instintiva: +2 marcadores');
  }
  return { state: next, applied };
}
