// Munição (regra do autor, 2026-12-27; docs/regras/engenharia-reversa/06-equipamento-e-riqueza.md).
// A munição é um item da mochila e representa o Dado de Munição (começa em d8). Por enquanto
// toda munição do catálogo é do mesmo tipo: os pacotes formam um dado só, um passo maior por
// pacote a mais, e servem para qualquer arma com "Requer munição". Funções puras, sem React.
import { findCatalogItem } from '@/data/items';
import type { Weapon } from './weapons';

export const AMMO_DICE = [4, 6, 8, 10, 12] as const;
const BASE_INDEX = 2; // d8
const MAX_INDEX = AMMO_DICE.length - 1;

export const NO_AMMO_MESSAGE = 'Sem munição na mochila: a arma não atira.';

export interface AmmoItem {
  id: string;
  catalogId?: string;
  containerId?: string;
  outsideBag?: boolean;
  /** Passos que este pacote já perdeu (negativo = subiu à mão). */
  ammoWear?: number;
  /** Pacote que acabou: fica na mochila até o jogador tirar, mas não conta. */
  ammoEmpty?: boolean;
}

type AmmoWeapon = Pick<Weapon, 'traits' | 'specialTraits'>;

export interface AmmoStock {
  /** Faces do Dado de Munição; 0 = sem munição. */
  die: number;
  /** Pacotes que contam (na mochila e com munição). */
  packs: number;
  /** Pacotes vazios que ainda estão na mochila. */
  empty: number;
}

export const isAmmo = (item: Pick<AmmoItem, 'catalogId'>): boolean => !!findCatalogItem(item.catalogId)?.ammo;
export const needsAmmo = (w: Pick<Weapon, 'traits'>): boolean => w.traits.includes('requer_municao');

const inBag = (i: AmmoItem) => isAmmo(i) && !i.outsideBag && i.containerId !== 'unassigned';
const counts = (i: AmmoItem) => inBag(i) && !i.ammoEmpty;

/** Traço Munição extra em alguma arma que usa munição: o dado fica um passo maior. */
const extraStep = (weapons: AmmoWeapon[]) =>
  weapons.some((w) => needsAmmo(w) && w.specialTraits.includes('municao_extra')) ? 1 : 0;

/** Posição do dado em AMMO_DICE; -1 = sem munição. */
function dieIndex(inventory: AmmoItem[], weapons: AmmoWeapon[]): number {
  const packs = inventory.filter(counts);
  if (!packs.length) return -1;
  const wear = packs.reduce((sum, i) => sum + (i.ammoWear ?? 0), 0);
  return Math.max(0, Math.min(MAX_INDEX, BASE_INDEX + packs.length - 1 + extraStep(weapons) - wear));
}

export function getAmmoStock(inventory: AmmoItem[], weapons: AmmoWeapon[]): AmmoStock {
  const idx = dieIndex(inventory, weapons);
  return {
    die: idx < 0 ? 0 : AMMO_DICE[idx],
    packs: inventory.filter(counts).length,
    empty: inventory.filter((i) => inBag(i) && i.ammoEmpty).length,
  };
}

/** Se a arma pode atirar: não usa munição ou há munição na mochila. */
export const canFire = (w: Pick<Weapon, 'traits'>, stock: AmmoStock): boolean => !needsAmmo(w) || stock.die > 0;

/** Um passo abaixo do dado (0 = acabou). */
export const dieBelow = (die: number): number => AMMO_DICE[AMMO_DICE.indexOf(die as (typeof AMMO_DICE)[number]) - 1] ?? 0;

/** Muda o desgaste de um pacote: gastando, o menos gasto; subindo, o mais gasto. */
function shiftWear<T extends AmmoItem>(inventory: T[], delta: 1 | -1): T[] {
  const packs = inventory.filter(counts);
  const target = packs.reduce((a, b) => (((b.ammoWear ?? 0) - (a.ammoWear ?? 0)) * delta < 0 ? b : a));
  return inventory.map((i) => (i.id === target.id ? { ...i, ammoWear: (i.ammoWear ?? 0) + delta } : i));
}

/** O dado desce um passo; abaixo de d4 a munição acaba e os pacotes ficam vazios. */
export function lowerAmmo<T extends AmmoItem>(inventory: T[], weapons: AmmoWeapon[]): T[] {
  const idx = dieIndex(inventory, weapons);
  if (idx < 0) return inventory;
  if (idx === 0) return inventory.map((i) => (counts(i) ? { ...i, ammoWear: undefined, ammoEmpty: true } : i));
  let next = inventory;
  // com pacotes além do d12, desce até o dado mudar de verdade
  while (dieIndex(next, weapons) >= idx) next = shiftWear(next, 1);
  return next;
}

/** O dado sobe um passo (até d12); com tudo vazio, um pacote volta em d4. */
export function raiseAmmo<T extends AmmoItem>(inventory: T[], weapons: AmmoWeapon[]): T[] {
  const idx = dieIndex(inventory, weapons);
  if (idx === MAX_INDEX) return inventory;
  if (idx < 0) {
    const empty = inventory.find((i) => inBag(i) && i.ammoEmpty);
    if (!empty) return inventory;
    return inventory.map((i) => (i.id === empty.id ? { ...i, ammoEmpty: undefined, ammoWear: BASE_INDEX + extraStep(weapons) } : i));
  }
  let next = inventory;
  while (dieIndex(next, weapons) <= idx) next = shiftWear(next, -1);
  return next;
}
