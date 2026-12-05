import { describe, expect, it } from 'vitest';
import { PROFILES, PROFILE_IDS, describeAbility, availableRanks } from '@/data/profiles';
import {
  abilityToSkillFields,
  adjustDieResult,
  analysisMax,
  analysisPerAction,
  boostAttributeForScene,
  boostedAttributeDie,
  canProntidaoReroll,
  createProfileState,
  fillImpeto,
  gainAnalysis,
  getCoreRank,
  impetoCapacity,
  impetoDiceOptions,
  impetoPerFailure,
  normalizeProfile,
  spendAnalysis,
  spendImpeto,
  startNewScene,
  swapCoreSkill,
} from './profiles';

const skill = (catalogId: string, rank: 'base' | 'aprimorado' | 'maximo' = 'base') => ({ id: catalogId, catalogId, rank });

describe('catálogo', () => {
  it('cada perfil tem habilidade de perfil com Máximo e 8 habilidades', () => {
    for (const id of PROFILE_IDS) {
      expect(PROFILES[id].core.maximo).toBeTruthy();
      expect(PROFILES[id].abilities).toHaveLength(8);
      expect(availableRanks(PROFILES[id].core)).toEqual(['base', 'aprimorado', 'maximo']);
      expect(availableRanks(PROFILES[id].abilities[0])).toEqual(['base', 'aprimorado']);
    }
  });

  it('o efeito acumula os textos até o rank', () => {
    const core = PROFILES.executor.core;
    expect(describeAbility(core, 'base')).not.toContain('Aprimorado');
    expect(describeAbility(core, 'maximo')).toContain('Aprimorado:');
    expect(describeAbility(core, 'maximo')).toContain('Máximo:');
  });
});

describe('Ímpeto (Executor)', () => {
  it('capacidade e preenchimento por falha seguem o rank', () => {
    expect([impetoCapacity('base'), impetoCapacity('aprimorado'), impetoCapacity('maximo')]).toEqual([3, 5, 7]);
    expect([impetoPerFailure('base'), impetoPerFailure('maximo')]).toEqual([1, 2]);
  });

  it('não passa da capacidade e não gasta o que não tem', () => {
    const full = fillImpeto(createProfileState('executor'), 10, 'base');
    expect(full.impeto).toBe(3);
    expect(spendImpeto(full, 4)).toBeNull();
    expect(spendImpeto(full, 1)!.impeto).toBe(2);
  });

  it('d8 por 2 espaços só com Aprimorado', () => {
    expect(impetoDiceOptions('base')).toEqual([{ cost: 1, sides: 4 }]);
    expect(impetoDiceOptions('aprimorado')).toContainEqual({ cost: 2, sides: 8 });
  });

  it('−3: atributo sobe um passo até o fim da cena, limitado a d12', () => {
    const s = fillImpeto(createProfileState('executor'), 3, 'base');
    const boosted = boostAttributeForScene(s, 'físico')!;
    expect(boosted.impeto).toBe(0);
    expect(boosted.sceneBoosts.físico).toBe(1);
    expect(boostAttributeForScene(boosted, 'físico')).toBeNull();
    expect(boostedAttributeDie(6, 1)).toBe(8);
    expect(boostedAttributeDie(12, 1)).toBe(12);
    expect(boostedAttributeDie(20, 1)).toBe(20);
  });
});

describe('Análise (Analista)', () => {
  it('ganho por ação e máximo seguem o rank', () => {
    expect([analysisPerAction('base'), analysisPerAction('aprimorado'), analysisPerAction('maximo')]).toEqual([2, 3, 4]);
    expect([analysisMax('base'), analysisMax('aprimorado'), analysisMax('maximo')]).toEqual([4, 6, 8]);
    expect(gainAnalysis(createProfileState('analista'), 9, 'base').analysisMarkers).toBe(4);
  });

  it('gastar marcador muda o dado entre 1 e o máximo', () => {
    const s = gainAnalysis(createProfileState('analista'), 2, 'base');
    expect(spendAnalysis(s)!.analysisMarkers).toBe(1);
    expect(spendAnalysis(createProfileState())).toBeNull();
    expect(adjustDieResult(6, 1, 6)).toBe(6);
    expect(adjustDieResult(1, -1, 6)).toBe(1);
    expect(adjustDieResult(3, 1, 8)).toBe(4);
  });
});

describe('Prontidão (Vigilante)', () => {
  it('resultado 1 só re-rola no Máximo', () => {
    expect(canProntidaoReroll(1, 'aprimorado')).toBe(false);
    expect(canProntidaoReroll(1, 'maximo')).toBe(true);
    expect(canProntidaoReroll(5, 'base')).toBe(true);
  });
});

describe('cena', () => {
  it('nova cena esvazia ímpeto, marcadores e aumentos', () => {
    const s = { ...createProfileState('executor'), impeto: 3, analysisMarkers: 2, sceneBoosts: { físico: 1 }, pendingBonusDice: [4] };
    const { state, applied } = startNewScene(s, []);
    expect(state).toEqual(createProfileState('executor'));
    expect(applied).toEqual([]);
  });

  it('aplica Ímpeto fervilhante e Análise instintiva', () => {
    expect(startNewScene(createProfileState('executor'), [skill('executor.impeto-fervilhante')]).state.impeto).toBe(1);
    expect(startNewScene(createProfileState('executor'), [skill('executor.impeto-fervilhante', 'aprimorado')]).state.impeto).toBe(2);
    expect(startNewScene(createProfileState('analista'), [skill('analista.analise-instintiva')]).state.analysisMarkers).toBe(2);
    // habilidade de outro perfil não vale
    expect(startNewScene(createProfileState('vigilante'), [skill('executor.impeto-fervilhante')]).state.impeto).toBe(0);
  });
});

describe('cartões de habilidade', () => {
  const make = (fields: ReturnType<typeof abilityToSkillFields>) => ({ id: fields.catalogId!, ...fields });

  it('trocar de perfil troca o cartão da habilidade de perfil', () => {
    const outra = { id: 'x', name: 'Minha', catalogId: undefined };
    let skills: Array<{ id: string; catalogId?: string; name?: string }> = [outra];
    skills = swapCoreSkill(skills, null, 'executor', make);
    expect(skills.map((s) => s.catalogId)).toEqual(['executor.impeto', undefined]);
    skills = swapCoreSkill(skills, 'executor', 'analista', make);
    expect(skills.map((s) => s.catalogId)).toEqual(['analista.analise', undefined]);
    skills = swapCoreSkill(skills, 'analista', null, make);
    expect(skills).toEqual([outra]);
  });

  it('rank da habilidade de perfil vem do cartão (Base se o cartão sumiu)', () => {
    const s = createProfileState('executor');
    expect(getCoreRank(s, [skill('executor.impeto', 'maximo')])).toBe('maximo');
    expect(getCoreRank(s, [])).toBe('base');
    expect(getCoreRank(createProfileState(), [])).toBeNull();
  });

  it('normaliza dados salvos', () => {
    expect(normalizeProfile(undefined)).toEqual(createProfileState());
    expect(normalizeProfile({ id: 'executor', impeto: 2.7, sceneBoosts: { físico: 1, mental: -1 }, pendingBonusDice: [4, 'x'] })).toEqual({
      id: 'executor', impeto: 2, analysisMarkers: 0, sceneBoosts: { físico: 1 }, pendingBonusDice: [4],
    });
    expect(normalizeProfile({ id: 'mago' }).id).toBeNull();
  });
});
