// Slots do corpo no painel de equipamento: o que pode ir em cada slot e como equipar.
// Funções puras, sem React. As armas ficam nas mãos (isActive + ordem do array);
// vestimenta, ferramenta e acessório ficam no item (equippedSlot). A proteção vai no slot da
// sua parte (corpo, cabeça, escudo) e só dá pontos de armadura equipada (utils/armor).
import { findCatalogItem, type ItemCategory } from '@/data/items';
import { isTwoHanded, type Weapon } from './weapons';
import { armorOf, type ArmorPart, type ArmorStats } from './armor';

export type BodySlot =
  | 'acessorio'
  | 'mochila'
  | 'vestimenta'
  | 'mao1'
  | 'mao2'
  | 'ferramenta'
  | 'caderno';

/** Slots que guardam um item marcado com equippedSlot. */
export type WornSlot = 'vestimenta' | 'ferramenta' | 'acessorio';
export const WORN_SLOTS: WornSlot[] = ['vestimenta', 'ferramenta', 'acessorio'];

export interface EquippableItem {
  id: string;
  type: string;
  catalogId?: string;
  containerId?: string;
  armor?: ArmorStats;
  equippedSlot?: string;
  /** Deixado fora da mochila (mochila livre). */
  outsideBag?: boolean;
}

export const OUTSIDE_BAG_BLOCK = 'Item fora da mochila: guarde na mochila antes de equipar.';
/** O caderno do investigador (antes os bolsos) não guarda itens: é só para anotações. */
export const NOTEBOOK_BLOCK = 'O caderno é só para anotações: os itens ficam na mochila.';

const WORN_BY_CATEGORY: Partial<Record<ItemCategory, WornSlot>> = {
  vestimentas: 'vestimenta',
  ferramentas: 'ferramenta',
  medicina: 'ferramenta',
  comunicacao: 'ferramenta',
};

const WORN_BY_ARMOR: Record<ArmorPart, WornSlot> = { corpo: 'vestimenta', cabeca: 'acessorio', escudo: 'ferramenta' };

/** Slot de uso: proteção pela parte; o resto pela categoria do catálogo (sem categoria, acessório). */
export function wornSlotOf(item: EquippableItem): WornSlot {
  const armor = armorOf(item);
  if (armor) return WORN_BY_ARMOR[armor.part];
  const cat = findCatalogItem(item.catalogId)?.category;
  return (cat && WORN_BY_CATEGORY[cat]) || 'acessorio';
}

/** Se o item pode ser solto no slot (null = pode; texto = motivo). */
export function slotDropBlocker(item: EquippableItem, slot: BodySlot): string | null {
  // fora da mochila não equipa (mãos, proteção, uso): primeiro volta para a mochila
  if (item.outsideBag && slot !== 'caderno' && slot !== 'mochila') return OUTSIDE_BAG_BLOCK;
  switch (slot) {
    case 'mao1':
    case 'mao2':
      return item.type === 'weapon' ? null : 'Só armas vão nas mãos.';
    case 'caderno':
      return NOTEBOOK_BLOCK;
    case 'mochila':
      return 'A mochila se troca pelo catálogo.';
    default: {
      if (item.type === 'weapon' || item.type === 'backpack' || item.type === 'quick_draw') {
        return 'Este item não vai neste slot.';
      }
      const want = wornSlotOf(item);
      if (want === slot) return null;
      const label = { vestimenta: 'vestimenta', ferramenta: 'ferramenta', acessorio: 'acessório' }[want];
      return `Este item vai no slot de ${label}.`;
    }
  }
}

/**
 * Arma em cada mão: com duas armas, a primeira do array é a Mão 1; uma arma sozinha fica na
 * mão em que foi solta (`hand`); arma de duas mãos ocupa as duas.
 */
export function weaponsInHands<T extends Pick<Weapon, 'isActive' | 'traits' | 'hand'>>(weapons: T[]) {
  const active = weapons.filter((w) => w.isActive);
  if (active.length === 1 && !isTwoHanded(active[0]) && active[0].hand === 'mao2') {
    return { mao1: null, mao2: active[0], twoHanded: false };
  }
  const mao1 = active[0] ?? null;
  const mao2 = mao1 && isTwoHanded(mao1) ? null : active[1] ?? null;
  return { mao1, mao2, twoHanded: !!mao1 && isTwoHanded(mao1) };
}

/**
 * Equipa a arma na mão pedida. Arma de duas mãos tira as outras; arma de uma mão tira
 * quem estiver naquela mão (ou a de duas mãos). A ordem do array define a mão.
 */
export function equipWeaponInHand<T extends Pick<Weapon, 'id' | 'isActive' | 'traits' | 'hand'>>(
  weapons: T[],
  id: string,
  hand: 'mao1' | 'mao2',
): T[] {
  const target = weapons.find((w) => w.id === id);
  if (!target) return weapons;
  const hands = weaponsInHands(weapons);

  const keep = new Set<string>();
  if (!isTwoHanded(target) && !hands.twoHanded) {
    const occupant = hands[hand];
    const opposite = hand === 'mao1' ? hands.mao2 : hands.mao1;
    if (opposite && opposite.id !== id) keep.add(opposite.id);
    // a arma veio da outra mão: as duas trocam de lugar
    else if (opposite?.id === id && occupant) keep.add(occupant.id);
    // a outra mão está livre: quem estava aqui passa para ela
    else if (!opposite && occupant && occupant.id !== id) keep.add(occupant.id);
  }

  const otherHand = hand === 'mao1' ? 'mao2' : 'mao1';
  const next = weapons.map((w) => {
    if (w.id === id) return { ...w, isActive: true, hand };
    if (keep.has(w.id)) return { ...w, hand: otherHand };
    if (w.isActive && !keep.has(w.id)) return { ...w, isActive: false };
    return w;
  });

  // a ordem decide a mão: Mão 1 antes da outra arma equipada, Mão 2 depois
  const moved = next.find((w) => w.id === id)!;
  const rest = next.filter((w) => w.id !== id);
  const otherIdx = rest.findIndex((w) => w.isActive);
  if (otherIdx === -1) return [moved, ...rest];
  const at = hand === 'mao1' ? otherIdx : otherIdx + 1;
  return [...rest.slice(0, at), moved, ...rest.slice(at)];
}

/** Marca o item no slot de uso e tira o que estava lá antes. */
export function equipItemInSlot<T extends EquippableItem>(inventory: T[], id: string, slot: WornSlot): T[] {
  return inventory.map((i) => {
    if (i.id === id) return { ...i, equippedSlot: slot };
    if (i.equippedSlot === slot) {
      const { equippedSlot: _s, ...rest } = i;
      return rest as T;
    }
    return i;
  });
}
