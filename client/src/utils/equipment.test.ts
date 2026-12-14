import { describe, expect, it } from 'vitest';
import { equipItemInSlot, equipWeaponInHand, slotDropBlocker, weaponsInHands, wornSlotOf } from './equipment';

const w = (id: string, isActive = false, grande = false) => ({
  id,
  isActive,
  traits: grande ? (['grande'] as const).slice() : [],
  hand: undefined as 'mao1' | 'mao2' | undefined,
});

describe('slotDropBlocker', () => {
  it('mãos só aceitam armas', () => {
    expect(slotDropBlocker({ id: 'a', type: 'weapon' }, 'mao2')).toBeNull();
    expect(slotDropBlocker({ id: 'a', type: 'common' }, 'mao1')).toMatch(/armas/);
  });
  it('proteção, caderno e mochila', () => {
    expect(slotDropBlocker({ id: 'a', type: 'protection' }, 'protecao')).toBeNull();
    expect(slotDropBlocker({ id: 'a', type: 'common' }, 'caderno')).toMatch(/anotações/);
    expect(slotDropBlocker({ id: 'a', type: 'backpack' }, 'caderno')).not.toBeNull();
    expect(slotDropBlocker({ id: 'a', type: 'common' }, 'mochila')).not.toBeNull();
  });
  it('item fora da mochila não equipa', () => {
    const fora = { id: 'a', type: 'weapon', outsideBag: true };
    expect(slotDropBlocker(fora, 'mao1')).toMatch(/fora da mochila/);
    expect(slotDropBlocker({ id: 'j', type: 'common', catalogId: 'jaqueta-de-couro', outsideBag: true }, 'vestimenta')).toMatch(/fora da mochila/);
    expect(slotDropBlocker({ id: 'p', type: 'protection', outsideBag: true }, 'protecao')).toMatch(/fora da mochila/);
    expect(slotDropBlocker({ id: 'c', type: 'common', outsideBag: true }, 'caderno')).toMatch(/anotações/);
  });
  it('slots de uso seguem a categoria do catálogo', () => {
    const jaqueta = { id: 'j', type: 'common', catalogId: 'jaqueta-de-couro' };
    expect(wornSlotOf(jaqueta)).toBe('vestimenta');
    expect(slotDropBlocker(jaqueta, 'vestimenta')).toBeNull();
    expect(slotDropBlocker(jaqueta, 'acessorio')).toMatch(/vestimenta/);
    // colete balístico é vestimenta desde 2026-12-14
    const colete = { id: 'c', type: 'common', catalogId: 'colete-balistico' };
    expect(slotDropBlocker(colete, 'vestimenta')).toBeNull();
    expect(slotDropBlocker(colete, 'protecao')).toMatch(/proteção/);
    expect(wornSlotOf({ id: 'l', type: 'common', catalogId: 'lanterna' })).toBe('ferramenta');
    expect(wornSlotOf({ id: 'm', type: 'common', catalogId: 'medalha-solar' })).toBe('acessorio');
    expect(wornSlotOf({ id: 'x', type: 'common' })).toBe('acessorio');
    expect(slotDropBlocker({ id: 'a', type: 'weapon' }, 'ferramenta')).not.toBeNull();
  });
});

describe('equipWeaponInHand', () => {
  const ids = (ws: { id: string; isActive: boolean }[]) => ws.filter((x) => x.isActive).map((x) => x.id);

  it('mão vazia: equipa e respeita a mão pedida', () => {
    const ws = [w('a', true), w('b')];
    const next = equipWeaponInHand(ws, 'b', 'mao1');
    expect(ids(next)).toEqual(['b', 'a']);
    expect(weaponsInHands(next).mao1?.id).toBe('b');
    expect(ids(equipWeaponInHand(ws, 'b', 'mao2'))).toEqual(['a', 'b']);
  });

  it('mão ocupada: troca só a arma daquela mão', () => {
    const ws = [w('a', true), w('b', true), w('c')];
    expect(ids(equipWeaponInHand(ws, 'c', 'mao2'))).toEqual(['a', 'c']);
    expect(ids(equipWeaponInHand(ws, 'c', 'mao1'))).toEqual(['c', 'b']);
  });

  it('duas mãos tira as outras; uma mão tira a de duas mãos', () => {
    const ws = [w('a', true), w('b', true), w('g', false, true)];
    expect(ids(equipWeaponInHand(ws, 'g', 'mao2'))).toEqual(['g']);
    const two = [w('g', true, true), w('a')];
    expect(ids(equipWeaponInHand(two, 'a', 'mao2'))).toEqual(['a']);
  });

  it('arma sozinha fica na mão em que foi solta', () => {
    const next = equipWeaponInHand([w('a')], 'a', 'mao2');
    expect(weaponsInHands(next)).toMatchObject({ mao1: null, mao2: { id: 'a' } });
    expect(weaponsInHands(equipWeaponInHand(next, 'a', 'mao1')).mao1?.id).toBe('a');
  });

  it('arma da outra mão solta na mão vazia muda de mão', () => {
    const ws = [w('a', true), w('b', true)];
    expect(ids(equipWeaponInHand(ws, 'a', 'mao2'))).toEqual(['b', 'a']);
  });
});

describe('equipItemInSlot', () => {
  it('marca o novo e solta o anterior do mesmo slot', () => {
    const inv = [
      { id: 'a', type: 'common', equippedSlot: 'vestimenta' },
      { id: 'b', type: 'common' },
      { id: 'c', type: 'common', equippedSlot: 'ferramenta' },
    ];
    const next = equipItemInSlot(inv, 'b', 'vestimenta');
    expect(next.map((i) => i.equippedSlot)).toEqual([undefined, 'vestimenta', 'ferramenta']);
    expect('equippedSlot' in next[0]).toBe(false);
  });
});
