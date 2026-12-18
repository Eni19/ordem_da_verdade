// Do catálogo para a ficha: monta os dados de um item novo do inventário (e da arma, se for
// arma) a partir de uma entrada de data/items.ts. Funções puras, sem React.
import { ITEM_CATALOG, itemArt, parseItemShape, type CatalogItem } from '@/data/items';
import { defaultSkillForRange, type Weapon } from './weapons';

export interface NewInventoryItemData {
  name: string;
  description: string;
  type: 'common' | 'weapon' | 'protection';
  shape: boolean[][];
  icon: string;
  catalogId: string;
  containerId: 'main' | 'pocket';
  defenseBonus?: number;
  protectionType?: 'light' | 'heavy';
}

/** Dados do item novo; `destino` diz se vai para a mochila ou para os bolsos. */
export function catalogToInventoryItem(entry: CatalogItem, destino: 'main' | 'pocket' = 'main'): NewInventoryItemData {
  return {
    name: entry.name,
    description: entry.description,
    type: entry.weapon ? 'weapon' : entry.protection ? 'protection' : 'common',
    shape: parseItemShape(entry.shape),
    icon: itemArt(entry),
    catalogId: entry.id,
    containerId: destino,
    ...(entry.protection ?? {}),
  };
}

/** Estatísticas iniciais da arma criada a partir do item (traços do catálogo, sem especiais). */
export function catalogToWeaponData(entry: CatalogItem): Partial<Weapon> | undefined {
  const w = entry.weapon;
  if (!w) return undefined;
  return {
    name: entry.name,
    catalogId: entry.id,
    group: w.group,
    range: w.range,
    reach: w.reach,
    firearm: w.firearm,
    baseCost: w.baseCost,
    damageBonus: w.damageBonus,
    traits: [...w.traits],
    specialTraits: [],
    skill: defaultSkillForRange(w.range),
  };
}

/** Arte antiga (pasta armas_png, removida em 2026-12-12): some ao carregar a ficha. */
/** Artes que mudaram de pasta (categoria): caminho antigo → novo. */
const MOVED_ART: Record<string, string> = {
  '/itens/diversos/disco.webp': '/itens/extras/disco.webp',
  '/itens/diversos/maco-de-cigarros.webp': '/itens/extras/maco-de-cigarros.webp',
  '/itens/diversos/sanduiche.webp': '/itens/extras/sanduiche.webp',
  '/itens/protecao/colete-balistico.webp': '/itens/vestimentas/colete-balistico.webp',
};

export function dropLegacyItemArt<T extends { icon?: string }>(item: T): T {
  if (item.icon && MOVED_ART[item.icon]) return { ...item, icon: MOVED_ART[item.icon] };
  if (item.icon && item.icon.startsWith('/armas_png/')) {
    const { icon: _icon, ...rest } = item;
    return rest as T;
  }
  return item;
}

/**
 * Primeira posição livre (da esquerda para a direita, de cima para baixo) onde a forma cabe
 * num grid cols×rows, sem sobrepor as células já ocupadas. null se não couber.
 */
export function findFreeSpot(
  occupied: Array<{ shape: boolean[][]; position: { x: number; y: number } | null }>,
  cols: number,
  rows: number,
  shape: boolean[][],
): { x: number; y: number } | null {
  const taken = new Set<string>();
  for (const it of occupied) {
    if (!it.position) continue;
    it.shape.forEach((row, r) => row.forEach((on, c) => on && taken.add(`${it.position!.x + c},${it.position!.y + r}`)));
  }
  const h = shape.length;
  const w = shape[0]?.length ?? 0;
  for (let y = 0; y + h <= rows; y++) {
    for (let x = 0; x + w <= cols; x++) {
      const fits = shape.every((row, r) => row.every((on, c) => !on || !taken.has(`${x + c},${y + r}`)));
      if (fits) return { x, y };
    }
  }
  return null;
}

/**
 * Tamanho da arte na mochila livre: o item ocupa w×h do formato vezes a escala do catálogo
 * (freeScale), achada pela arte (as fichas guardam o caminho da arte). Sem escala, 1.
 */
export function freeArtScale(icon?: string): number {
  if (!icon) return 1;
  return ITEM_CATALOG.find((entry) => itemArt(entry) === icon)?.freeScale ?? 1;
}

/** Quanto da escala da mochila livre vale no quadro do corpo, onde há menos espaço. */
const SLOT_SCALE_SHARE = 0.45;
/** No celular o quadro é menor ainda: cresce menos, para não cobrir a figura. */
const SLOT_SCALE_SHARE_SMALL = 0.3;

/** Tamanho da arte equipada no quadro do corpo: segue a escala da mochila livre, amenizada. */
export function slotArtScale(icon?: string, small = false): number {
  return 1 + (freeArtScale(icon) - 1) * (small ? SLOT_SCALE_SHARE_SMALL : SLOT_SCALE_SHARE);
}

/**
 * Os bolsos deram lugar ao caderno do investigador (2026-12-14): item que estava nos bolsos
 * volta para a mochila ao carregar a ficha. Sem posição, a mochila livre acha um lugar para
 * ele ou o deixa "fora da mochila"; nada se perde.
 */
export function pocketItemToBag<T extends { containerId?: string; type?: string }>(item: T): T {
  if (item.containerId !== 'pocket' && item.type !== 'pocket') return item;
  return {
    ...item,
    containerId: item.containerId === 'pocket' ? 'main' : item.containerId,
    type: item.type === 'pocket' ? 'common' : item.type,
  };
}

/**
 * O colete balístico do catálogo virou vestimenta (2026-12-14, sem slot de proteção): o colete
 * salvo como proteção numa ficha antiga vira item comum ao carregar e passa a ir no slot
 * Vestimenta. Outras proteções (feitas à mão no editor) ficam como estão.
 */
export function legacyVestToClothing<T extends { catalogId?: string; type?: string; defenseBonus?: number; protectionType?: string }>(item: T): T {
  if (item.catalogId !== 'colete-balistico' || item.type !== 'protection') return item;
  const { defenseBonus: _bonus, protectionType: _kind, ...rest } = item;
  return { ...rest, type: 'common' } as T;
}
