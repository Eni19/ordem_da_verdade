import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ITEM_CATALOG, ITEM_CATEGORIES, itemArt, parseItemShape } from '@/data/items';
import { catalogToInventoryItem, catalogToWeaponData, dropLegacyItemArt, findFreeSpot, freeArtScale, legacyVestToClothing, pocketItemToBag, slotArtScale } from './items';

const PUBLIC = path.resolve(__dirname, '../../public');
const ASSETS = path.resolve(__dirname, '../../../assets/itens');

describe('catálogo de itens', () => {
  it('ids únicos', () => {
    const ids = ITEM_CATALOG.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('toda categoria existe e todo item tem arte gerada', () => {
    const cats = new Set(ITEM_CATEGORIES.map((c) => c.id));
    for (const item of ITEM_CATALOG) {
      expect(cats.has(item.category)).toBe(true);
      expect(existsSync(path.join(PUBLIC, itemArt(item))), `${itemArt(item)} (rode pnpm itens:arte)`).toBe(true);
    }
  });

  it('toda arte original em assets/itens está no catálogo', () => {
    const ids = new Set(ITEM_CATALOG.map((i) => `${i.category}/${i.id}`));
    for (const cat of readdirSync(ASSETS)) {
      // equipamento/: artes de slot que não são itens (caderno do investigador); conferidas abaixo
      if (cat === 'equipamento') continue;
      for (const file of readdirSync(path.join(ASSETS, cat))) {
        expect(ids.has(`${cat}/${file.replace(/\.[^.]+$/, '')}`), `${cat}/${file} sem entrada em data/items.ts`).toBe(true);
      }
    }
  });

  it('artes de slot (equipamento/) têm o recorte gerado', () => {
    for (const file of readdirSync(path.join(ASSETS, 'equipamento'))) {
      const webp = path.join(PUBLIC, 'itens', 'equipamento', file.replace(/\.[^.]+$/, '.webp'));
      expect(existsSync(webp), `${file} sem recorte (pnpm itens:arte equipamento)`).toBe(true);
    }
  });

  it('formas retangulares e com pelo menos uma célula', () => {
    for (const item of ITEM_CATALOG) {
      const m = parseItemShape(item.shape);
      expect(m.every((row) => row.length === m[0].length)).toBe(true);
      expect(m.flat().some(Boolean)).toBe(true);
    }
  });
});

describe('catalogToInventoryItem', () => {
  const find = (id: string) => ITEM_CATALOG.find((i) => i.id === id)!;

  it('item comum', () => {
    const data = catalogToInventoryItem(find('lanterna'), 'pocket');
    expect(data).toMatchObject({ name: 'Lanterna', type: 'common', containerId: 'pocket', icon: '/itens/ferramentas/lanterna.webp' });
    expect(data.shape).toEqual([[true, true], [true, true]]);
  });

  it('arma traz os traços do catálogo', () => {
    const rifle = find('rifle-antigo');
    expect(catalogToInventoryItem(rifle).type).toBe('weapon');
    expect(catalogToWeaponData(rifle)).toMatchObject({
      range: 'ranged',
      reach: 'medio',
      firearm: true,
      damageBonus: 3,
      traits: ['grande', 'requer_municao'],
      specialTraits: [],
      skill: 'Pontaria',
    });
    expect(catalogToWeaponData(find('lanterna'))).toBeUndefined();
  });

  it('proteção traz bônus e tipo', () => {
    // colete balístico virou vestimenta (2026-12-14): item comum, vai no slot de vestimenta
    expect(catalogToInventoryItem(find('colete-balistico'))).toMatchObject({ type: 'common', icon: '/itens/vestimentas/colete-balistico.webp' });
  });
});

describe('dropLegacyItemArt', () => {
  it('tira só a arte antiga', () => {
    expect(dropLegacyItemArt({ name: 'a', icon: '/armas_png/comuns/celular.png' })).toEqual({ name: 'a' });
    expect(dropLegacyItemArt({ name: 'b', icon: '/itens/armas/sabre.webp' })).toEqual({ name: 'b', icon: '/itens/armas/sabre.webp' });
    // itens que passaram de Diversos para Extras
    expect(dropLegacyItemArt({ name: 'c', icon: '/itens/diversos/sanduiche.webp' })).toEqual({ name: 'c', icon: '/itens/extras/sanduiche.webp' });
  });
});

describe('findFreeSpot', () => {
  it('acha o primeiro buraco que cabe a forma', () => {
    const occupied = [{ shape: [[true, true]], position: { x: 0, y: 0 } }];
    expect(findFreeSpot(occupied, 4, 2, [[true, true]])).toEqual({ x: 2, y: 0 });
    expect(findFreeSpot(occupied, 3, 2, [[true, true]])).toEqual({ x: 0, y: 1 });
  });
  it('null quando não cabe', () => {
    expect(findFreeSpot([], 2, 2, [[true, true, true]])).toBeNull();
  });
});

describe('tamanho da arte na mochila livre', () => {
  it('itens grandes do catálogo crescem um pouco; o resto fica no padrão', () => {
    expect(freeArtScale('/itens/armas/machado.webp')).toBeGreaterThan(1);
    expect(freeArtScale('/itens/armas/machado.webp')).toBeLessThanOrEqual(1.4);
    expect(freeArtScale('/itens/armas/pistola.webp')).toBe(1);
    expect(freeArtScale(undefined)).toBe(1);
    expect(freeArtScale('/itens/nao-existe.webp')).toBe(1);
  });
});

describe('slotArtScale', () => {
  it('arma grande também cresce no slot, menos que na mochila', () => {
    const rifle = '/itens/armas/rifle-de-precisao.webp';
    expect(slotArtScale(rifle)).toBeGreaterThan(1.3);
    expect(slotArtScale(rifle)).toBeLessThan(freeArtScale(rifle));
    expect(slotArtScale(rifle, true)).toBeLessThan(slotArtScale(rifle));
    expect(slotArtScale(rifle, true)).toBeGreaterThan(1.2);
    expect(slotArtScale(rifle)).toBeGreaterThan(slotArtScale('/itens/armas/machado.webp'));
    expect(slotArtScale('/itens/armas/pistola.webp')).toBe(1);
    expect(slotArtScale(undefined)).toBe(1);
  });
});

describe('bolsos viram caderno', () => {
  it('item dos bolsos volta para a mochila; o resto fica igual', () => {
    expect(pocketItemToBag({ id: 'a', containerId: 'pocket', type: 'common' })).toEqual({ id: 'a', containerId: 'main', type: 'common' });
    expect(pocketItemToBag({ id: 'b', containerId: 'pocket', type: 'pocket' })).toEqual({ id: 'b', containerId: 'main', type: 'common' });
    const main = { id: 'c', containerId: 'main', type: 'weapon' };
    expect(pocketItemToBag(main)).toBe(main);
  });
});

describe('legacyVestToClothing', () => {
  it('colete salvo como proteção vira vestimenta; outras proteções ficam', () => {
    expect(legacyVestToClothing({ id: 'c', catalogId: 'colete-balistico', type: 'protection', defenseBonus: 1, protectionType: 'light' })).toEqual({
      id: 'c',
      catalogId: 'colete-balistico',
      type: 'common',
    });
    const custom = { id: 'x', type: 'protection', defenseBonus: 2 };
    expect(legacyVestToClothing(custom)).toBe(custom);
  });
});
