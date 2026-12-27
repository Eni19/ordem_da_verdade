import { describe, expect, it } from 'vitest';
import { PROFILES, PROFILE_IDS, abilityCost, availableRanks, describeAbility, trechosHabilidade } from '@/data/profiles';
import {
  abilityToSkillFields,
  adjustDieResult,
  analysisStep,
  applyPericiaSteps,
  markUsed,
  retaliate,
  spendAnalysisOnTest,
  startNewRound,
  wasUsed,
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

  it('cada nível tem o texto completo, sem marcas, e mostra o que mudou', () => {
    for (const id of PROFILE_IDS) {
      for (const ability of [PROFILES[id].core, ...PROFILES[id].abilities]) {
        const ranks = availableRanks(ability);
        const textos = ranks.map((rank) => describeAbility(ability, rank));
        expect(new Set(textos).size, ability.id).toBe(ranks.length);
        for (const texto of textos) expect(texto, ability.id).not.toMatch(/\*|Aprimorado:|Máximo:/);
        for (const rank of ranks) {
          expect(trechosHabilidade(ability, rank).some((t) => t.novo), `${ability.id} ${rank}`).toBe(rank !== 'base');
          // asteriscos sempre em pares
          expect((ability[rank] ?? '').split('*').length % 2, ability.id).toBe(1);
        }
      }
    }
  });

  it('o custo acompanha o nível', () => {
    const carregar = PROFILES.executor.abilities[0];
    expect(abilityCost(carregar, 'base')).toBe('2 PD');
    expect(abilityCost(carregar, 'aprimorado')).toBe('2 ou 5 PD');
    expect(abilityToSkillFields(carregar, 'aprimorado').cost).toBe('2 ou 5 PD');
    expect(abilityCost(PROFILES.executor.core, 'maximo')).toBe('Espaços de ímpeto');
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

describe('limites por rodada e cena', () => {
  const retaliacao = (rank: 'base' | 'aprimorado') => [skill('executor.retaliacao', rank)];

  it('Retaliação preenche uma vez por rodada', () => {
    let s = retaliate(createProfileState('executor'), retaliacao('base'), 'pv');
    expect(s.impeto).toBe(1);
    s = retaliate(s, retaliacao('base'), 'pv');
    expect(s.impeto).toBe(1);
    expect(retaliate(startNewRound(s), retaliacao('base'), 'pv').impeto).toBe(2);
  });

  it('Retaliação: PD só com a aprimorada, e só para o Executor', () => {
    expect(retaliate(createProfileState('executor'), retaliacao('base'), 'pd').impeto).toBe(0);
    expect(retaliate(createProfileState('executor'), retaliacao('aprimorado'), 'pd').impeto).toBe(1);
    expect(retaliate(createProfileState('analista'), retaliacao('base'), 'pv').impeto).toBe(0);
    expect(retaliate(createProfileState('executor'), [], 'pv').impeto).toBe(0);
  });

  it('nova rodada não libera o que é uma vez por cena; nova cena libera tudo', () => {
    const s = markUsed(markUsed(createProfileState('executor'), 'a', 'rodada'), 'b', 'cena');
    const rodada = startNewRound(s);
    expect([wasUsed(rodada, 'a'), wasUsed(rodada, 'b')]).toEqual([false, true]);
    expect(wasUsed(startNewScene(s, []).state, 'b')).toBe(false);
  });
});

describe('Análise instintiva aprimorada', () => {
  it('marcador vale 2 só no primeiro teste da cena em que são gastos', () => {
    const skills = [skill('analista.analise-instintiva', 'aprimorado')];
    const s = gainAnalysis(createProfileState('analista'), 3, 'base');
    expect(analysisStep(s, skills, 10)).toBe(2);
    expect(analysisStep(s, [skill('analista.analise-instintiva')], 10)).toBe(1);
    const gasto = spendAnalysisOnTest(s, 10)!;
    expect(gasto.analysisMarkers).toBe(2);
    expect([analysisStep(gasto, skills, 10), analysisStep(gasto, skills, 11)]).toEqual([2, 1]);
  });
});

describe('Eclético (Vigilante)', () => {
  it('sobe até o limite do patamar e devolve o que sobrou', () => {
    expect(applyPericiaSteps(4, 1, 8)).toEqual({ die: 6, sobra: 0 });
    expect(applyPericiaSteps(6, 3, 8)).toEqual({ die: 8, sobra: 2 });
    expect(applyPericiaSteps(10, 1, 8)).toEqual({ die: 10, sobra: 1 });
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
      ...createProfileState('executor'), impeto: 2, sceneBoosts: { físico: 1 }, pendingBonusDice: [4],
    });
    expect(normalizeProfile({ id: 'mago' }).id).toBeNull();
  });
});
