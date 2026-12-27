import { describe, expect, it } from 'vitest';
import { canFire, dieBelow, getAmmoStock, lowerAmmo, raiseAmmo, type AmmoItem } from './ammo';
import type { WeaponSpecialTraitId, WeaponTraitId } from '@/data/weapons';

const pack = (id: string, extra: Partial<AmmoItem> = {}): AmmoItem => ({ id, catalogId: 'caixa-de-municao', containerId: 'main', ...extra });
const gun = { traits: ['requer_municao'] as WeaponTraitId[], specialTraits: [] as WeaponSpecialTraitId[] };
const knife = { traits: [] as WeaponTraitId[], specialTraits: [] as WeaponSpecialTraitId[] };
const die = (inv: AmmoItem[], weapons = [gun]) => getAmmoStock(inv, weapons).die;

describe('munição na mochila', () => {
  it('sem munição a arma que usa munição não atira; as outras atacam', () => {
    const none = getAmmoStock([{ id: 'l', catalogId: 'lanterna', containerId: 'main' }], [gun]);
    expect(none).toEqual({ die: 0, packs: 0, empty: 0 });
    expect(canFire(gun, none)).toBe(false);
    expect(canFire(knife, none)).toBe(true);
    expect(canFire(gun, getAmmoStock([pack('a')], [gun]))).toBe(true);
  });

  it('caixa e projétil valem igual: começam em d8', () => {
    expect(die([pack('a')])).toBe(8);
    expect(die([pack('a', { catalogId: 'projetil' })])).toBe(8);
  });

  it('munição fora da mochila não conta', () => {
    expect(die([pack('a', { outsideBag: true })])).toBe(0);
    expect(die([pack('a', { containerId: 'unassigned' })])).toBe(0);
  });

  it('cada pacote a mais sobe um passo do mesmo dado, até d12', () => {
    expect(die([pack('a'), pack('b')])).toBe(10);
    expect(die([pack('a'), pack('b'), pack('c')])).toBe(12);
    expect(die([pack('a'), pack('b'), pack('c'), pack('d')])).toBe(12);
  });

  it('desce um passo por vez e acaba abaixo de d4', () => {
    let inv = [pack('a')];
    const seen = [];
    for (let i = 0; i < 4; i++) {
      inv = lowerAmmo(inv, [gun]);
      seen.push(die(inv));
    }
    expect(seen).toEqual([6, 4, 0, 0]);
    expect(getAmmoStock(inv, [gun])).toEqual({ die: 0, packs: 0, empty: 1 });
    // pacote novo começa em d8, sem herdar o gasto do vazio
    expect(die([...inv, pack('b')])).toBe(8);
  });

  it('com pacotes de sobra o dado também desce', () => {
    const inv = lowerAmmo([pack('a'), pack('b'), pack('c'), pack('d'), pack('e')], [gun]);
    expect(die(inv)).toBe(10);
  });

  it('sobe um passo até d12, e um pacote vazio volta em d4', () => {
    expect(die(raiseAmmo([pack('a')], [gun]))).toBe(10);
    expect(die(raiseAmmo([pack('a', { ammoWear: -2 })], [gun]))).toBe(12);
    expect(die(raiseAmmo([pack('a', { ammoEmpty: true })], [gun]))).toBe(4);
    expect(raiseAmmo([], [gun])).toEqual([]);
  });

  it('Munição extra deixa o dado um passo maior, e ele ainda passa por d4 antes de acabar', () => {
    const extra = { ...gun, specialTraits: ['municao_extra'] as WeaponSpecialTraitId[] };
    let inv = [pack('a')];
    const seen = [die(inv, [extra])];
    for (let i = 0; i < 4; i++) {
      inv = lowerAmmo(inv, [extra]);
      seen.push(die(inv, [extra]));
    }
    expect(seen).toEqual([10, 8, 6, 4, 0]);
  });

  it('dado abaixo', () => {
    expect([12, 10, 8, 6, 4].map(dieBelow)).toEqual([10, 8, 6, 4, 0]);
  });
});
