import { describe, expect, it } from 'vitest';
import { WEAPON_CATALOG, type WeaponSpecialTraitId, type WeaponTraitId } from '@/data/weapons';
import {
  ammoAfterSceneRoll,
  computeWeaponDamage,
  createWeapon,
  findCatalogEntry,
  getAttackModifier,
  getCriticalThreshold,
  getCurrentAmmoDie,
  getDamageBonus,
  getEffectiveReach,
  getExplosionDice,
  getRA,
  getRB,
  getWeaponCost,
  getWeaponWeight,
  normalizeWeapon,
  pruneSpecialTraits,
  removeSpecialTrait,
  shiftAmmoDie,
  specialTraitBlockReason,
  toggleWeaponEquipped,
  specialTraitApplies,
  toggleSpecialTrait,
  type Weapon,
} from './weapons';

const fromCatalog = (id: string, extra: Partial<Weapon> = {}): Weapon => ({
  ...createWeapon(id, findCatalogEntry(id)),
  ...extra,
});
const attr = (a: unknown) => (typeof a === 'string' && a ? a : 'físico');

describe('catálogo', () => {
  it('tem as 18 armas das quatro tabelas', () => {
    expect(WEAPON_CATALOG).toHaveLength(18);
    expect(findCatalogEntry('sniper')).toMatchObject({ cost: 3, damageBonus: 3, reach: 'longo', firearm: true });
  });

  it('arma do catálogo usa Luta ou Pontaria conforme o alcance', () => {
    expect(fromCatalog('faca').skill).toBe('Luta');
    expect(fromCatalog('pistola').skill).toBe('Pontaria');
  });
});

describe('RA, RB e dano', () => {
  const dice = [
    { sides: 8, value: 5 },
    { sides: 6, value: 2 },
    { sides: 4, value: 0 },
  ];

  it('RA é o maior dado e RB o menor (anulado conta 0)', () => {
    expect(getRA(dice)).toBe(5);
    expect(getRB(dice)).toBe(0);
    expect(getRA([])).toBe(0);
    expect(getRB([])).toBe(0);
  });

  it('dano = RA + bônus; rajada usa RB', () => {
    const roll = () => 1;
    expect(computeWeaponDamage({ dice, damageBonus: 3, explosive: false, rollDie: roll }).total).toBe(8);
    expect(computeWeaponDamage({ dice, damageBonus: 3, explosive: false, burst: true, rollDie: roll }).total).toBe(3);
    // Ímpeto controlado aprimorado: soma na RA e não mexe na RB
    expect(computeWeaponDamage({ dice, damageBonus: 3, raBonus: 4, explosive: false, rollDie: roll }).total).toBe(12);
    expect(computeWeaponDamage({ dice, damageBonus: 3, raBonus: 4, explosive: false, burst: true, rollDie: roll }).total).toBe(3);
  });

  it('Explosivo rola um dado do mesmo tamanho por dado no máximo', () => {
    const maxed = [
      { sides: 8, value: 8 },
      { sides: 6, value: 6 },
      { sides: 10, value: 3 },
    ];
    expect(getExplosionDice(maxed)).toEqual([8, 6]);
    const result = computeWeaponDamage({ dice: maxed, damageBonus: 2, explosive: true, rollDie: (s) => s - 1 });
    expect(result.explosionRolls).toEqual([7, 5]);
    expect(result.total).toBe(8 + 2 + 7 + 5);
    expect(computeWeaponDamage({ dice: maxed, damageBonus: 2, explosive: false, rollDie: () => 1 }).total).toBe(10);
  });
});

describe('traços especiais', () => {
  it('Afiada +1, Cruel +2; Certeira +1, Precisa +2', () => {
    const w = fromCatalog('espada-longa');
    expect(getDamageBonus(w)).toBe(2);
    expect(getDamageBonus({ ...w, specialTraits: ['afiada'] })).toBe(3);
    expect(getDamageBonus({ ...w, specialTraits: ['afiada', 'cruel'] })).toBe(4);
    expect(getAttackModifier({ specialTraits: ['certeira'] })).toBe(1);
    expect(getAttackModifier({ specialTraits: ['certeira', 'precisa'] })).toBe(2);
    expect(getAttackModifier({ specialTraits: ['precisa'] })).toBe(0);
  });

  it('Ameaçadora crita no 19', () => {
    expect(getCriticalThreshold({ specialTraits: [] })).toBe(20);
    expect(getCriticalThreshold({ specialTraits: ['ameacadora'] })).toBe(19);
  });

  it('custo soma 1 por traço especial', () => {
    expect(getWeaponCost(fromCatalog('pistola', { specialTraits: ['certeira', 'afiada'] }))).toBe(3);
  });

  it('limite de 3 e pré-requisitos', () => {
    const w = fromCatalog('pistola');
    expect(specialTraitBlockReason(w, 'cruel')).toBe('Requer Afiada.');
    expect(specialTraitBlockReason(w, 'leve')).toBe('Só em armas Grandes.');
    expect(specialTraitBlockReason(w, 'mira_telescopica')).toBeNull();
    expect(specialTraitBlockReason(fromCatalog('arco-curto'), 'mira_telescopica')).toBe('Só em armas de fogo.');
    expect(specialTraitBlockReason(fromCatalog('faca'), 'municao_extra')).toBe('Só em armas que usam munição.');
    const full = { ...w, specialTraits: ['afiada', 'certeira', 'tatica'] as Weapon['specialTraits'] };
    expect(specialTraitBlockReason(full, 'ameacadora')).toMatch(/Máximo/);
    expect(specialTraitBlockReason(full, 'municao_extra')).toBeNull();
    expect(specialTraitBlockReason(full, 'afiada')).toBe('Já tem este traço.');
  });

  it('tirar Afiada tira Cruel; mudar a arma limpa traços que não valem mais', () => {
    expect(removeSpecialTrait(['afiada', 'cruel', 'tatica'], 'afiada')).toEqual(['tatica']);
    const w = fromCatalog('rifle-de-caca', { specialTraits: ['leve', 'mira_telescopica', 'municao_extra'] });
    expect(pruneSpecialTraits({ ...w, traits: [] })).toEqual(['mira_telescopica']);
    expect(pruneSpecialTraits({ ...w, firearm: false })).toEqual(['leve', 'municao_extra']);
    expect(pruneSpecialTraits(w)).toEqual(['leve', 'mira_telescopica', 'municao_extra']);
  });

  it('Mira telescópica sobe o alcance; Leve tira o peso dobrado', () => {
    expect(getEffectiveReach(fromCatalog('pistola', { specialTraits: ['mira_telescopica'] }))).toBe('medio');
    expect(getEffectiveReach(fromCatalog('sniper', { specialTraits: ['mira_telescopica'] }))).toBe('longo');
    expect(getEffectiveReach(fromCatalog('faca'))).toBeUndefined();
    expect(getWeaponWeight(fromCatalog('montante'))).toBe(2);
    expect(getWeaponWeight(fromCatalog('montante', { specialTraits: ['leve'] }))).toBe(1);
  });
});

describe('munição', () => {
  it('começa em d8 (d10 com Munição extra)', () => {
    expect(getCurrentAmmoDie(fromCatalog('pistola'))).toBe(8);
    expect(getCurrentAmmoDie(fromCatalog('pistola', { specialTraits: ['municao_extra'] }))).toBe(10);
    expect(getCurrentAmmoDie(fromCatalog('pistola', { ammoDie: 0 }))).toBe(0);
  });

  it('rolar 1 no fim da cena desce um passo; abaixo de d4 acaba', () => {
    expect(ammoAfterSceneRoll(8, 1)).toBe(6);
    expect(ammoAfterSceneRoll(8, 2)).toBe(8);
    expect(ammoAfterSceneRoll(4, 1)).toBe(0);
    expect(shiftAmmoDie(12, 1)).toBe(12);
    expect(shiftAmmoDie(0, 1)).toBe(4);
  });
});

describe('mãos', () => {
  const w = (id: string, isActive: boolean, grande = false) => ({ id, isActive, traits: grande ? ['grande' as const] : [] });

  it('duas armas de uma mão cabem; a terceira solta a mais antiga', () => {
    const result = toggleWeaponEquipped([w('a', true), w('b', true), w('c', false)], 'c');
    expect(result.filter((x) => x.isActive).map((x) => x.id)).toEqual(['b', 'c']);
  });

  it('arma Grande ocupa as duas mãos', () => {
    const result = toggleWeaponEquipped([w('a', true), w('b', true), w('g', false, true)], 'g');
    expect(result.filter((x) => x.isActive).map((x) => x.id)).toEqual(['g']);
    const back = toggleWeaponEquipped(result, 'a');
    expect(back.filter((x) => x.isActive).map((x) => x.id)).toEqual(['a']);
  });

  it('desequipar', () => {
    expect(toggleWeaponEquipped([w('a', true)], 'a')[0].isActive).toBe(false);
  });
});

describe('fichas antigas', () => {
  it('arma antiga com nome do catálogo pega bônus e traços de lá', () => {
    const old = {
      id: '1', name: 'Pistola', category: 'Arma de fogo', damageDiceCount: 2, damageDiceSides: 6,
      criticalThreshold: 18, criticalMultiplier: 2, skill: 'Pontaria', attribute: 'agilidade',
      range: 'ranged', isActive: true, hasExtraEffect: false, tags: [{ id: 't', name: 'Silenciador', description: '' }],
    };
    const w = normalizeWeapon(old, attr);
    expect(w).toMatchObject({ damageBonus: 2, catalogId: 'pistola', reach: 'curto', traits: ['requer_municao'], isActive: true, attribute: 'agilidade' });
    expect(w.tags).toHaveLength(1);
    expect(w).not.toHaveProperty('damageDiceCount');
    expect(w).not.toHaveProperty('category');
  });

  it('arma antiga sem catálogo fica com bônus 0 e sem traços', () => {
    const w = normalizeWeapon({ id: 2, name: 'Foice ritual', damageDiceCount: 1, damageDiceSides: 10 }, attr);
    expect(w).toMatchObject({ id: '2', damageBonus: 0, traits: [], specialTraits: [], range: 'melee', skill: 'Luta' });
  });

  it('formato novo volta igual', () => {
    const w = fromCatalog('espingarda', { specialTraits: ['afiada', 'cruel'], ammoDie: 6, isActive: true });
    expect(normalizeWeapon(JSON.parse(JSON.stringify(w)), attr)).toEqual(w);
  });
});

describe('montagem da arma (bancada do catálogo)', () => {
  const base = { traits: [] as WeaponTraitId[], range: 'melee' as const, firearm: false, specialTraits: [] as WeaponSpecialTraitId[] };

  it('specialTraitApplies esconde o que não serve para a arma', () => {
    expect(specialTraitApplies(base, 'leve')).toBe(false);
    expect(specialTraitApplies({ ...base, traits: ['grande'] }, 'leve')).toBe(true);
    expect(specialTraitApplies(base, 'mira_telescopica')).toBe(false);
    expect(specialTraitApplies({ ...base, range: 'ranged', firearm: true }, 'mira_telescopica')).toBe(true);
    expect(specialTraitApplies(base, 'municao_extra')).toBe(false);
    expect(specialTraitApplies(base, 'afiada')).toBe(true);
  });

  it('toggleSpecialTrait põe, tira com dependentes e respeita limite e pré-requisito', () => {
    expect(toggleSpecialTrait(base, 'cruel')).toEqual({ specialTraits: [], blocked: 'Requer Afiada.' });
    let w = { ...base, specialTraits: toggleSpecialTrait(base, 'afiada').specialTraits };
    w = { ...w, specialTraits: toggleSpecialTrait(w, 'cruel').specialTraits };
    expect(w.specialTraits).toEqual(['afiada', 'cruel']);
    expect(toggleSpecialTrait(w, 'afiada').specialTraits).toEqual([]);
    w = { ...w, specialTraits: toggleSpecialTrait(w, 'certeira').specialTraits };
    expect(toggleSpecialTrait(w, 'tatica').blocked).toMatch(/Máximo/);
  });
});
