import { describe, expect, it } from 'vitest';
import { armorSummary, legacyProtectionToArmor, repairArmor, restoreArmorPoint, spendArmorPoint, type ArmorItem } from './armor';

const colete: ArmorItem = { id: 'colete', catalogId: 'colete-balistico', equippedSlot: 'vestimenta' };
const capacete: ArmorItem = {
  id: 'capacete',
  type: 'protection',
  equippedSlot: 'acessorio',
  armor: { part: 'cabeca', points: 1, traits: ['bloqueia_visao'] },
};

describe('pontos de armadura', () => {
  it('só conta o que está equipado', () => {
    expect(armorSummary([colete, capacete])).toMatchObject({ current: 3, max: 3 });
    expect(armorSummary([{ ...colete, equippedSlot: undefined }]).max).toBe(0);
    expect(armorSummary([{ ...colete, outsideBag: true }]).max).toBe(0);
    expect(armorSummary([{ id: 'x', catalogId: 'lanterna', equippedSlot: 'ferramenta' }]).max).toBe(0);
  });

  it('gasta primeiro do corpo, depois da cabeça, e para em zero', () => {
    let inv: ArmorItem[] = [capacete, colete];
    inv = spendArmorPoint(spendArmorPoint(inv));
    expect(inv.find((i) => i.id === 'colete')?.armorSpent).toBe(2);
    inv = spendArmorPoint(inv);
    expect(armorSummary(inv).current).toBe(0);
    expect(spendArmorPoint(inv)).toBe(inv);
  });

  it('o surto temporal devolve só 1 ponto', () => {
    const gasto = spendArmorPoint(spendArmorPoint([colete]));
    const volta = restoreArmorPoint(gasto);
    expect(armorSummary(volta).current).toBe(1);
    const cheio = restoreArmorPoint(volta);
    expect(armorSummary(cheio).current).toBe(2);
    expect(restoreArmorPoint(cheio)).toBe(cheio);
  });

  it('consertar devolve os pontos da peça', () => {
    const gasto = spendArmorPoint([colete]);
    expect(armorSummary(repairArmor(gasto, 'colete')).current).toBe(2);
  });

  it('converte a proteção antiga e descarta o bônus de Evasão', () => {
    expect(legacyProtectionToArmor({ type: 'protection', defenseBonus: 2, protectionType: 'heavy' })).toEqual({
      type: 'protection',
      armor: { part: 'corpo', points: 3, traits: ['barulhenta', 'pesada'] },
    });
    expect(legacyProtectionToArmor({ type: 'common', defenseBonus: 0 })).toEqual({ type: 'common' });
  });
});
