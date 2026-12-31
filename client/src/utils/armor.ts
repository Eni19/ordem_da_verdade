// Pontos de armadura (ver docs/regras, 06-equipamento e 07-traços). Cada proteção equipada dá
// uma quantidade de pontos; gastar 1 (ação livre) reduz um dano em 10, e consertar no interlúdio
// devolve todos. A conta é por item (`armorSpent`), para o desgaste acompanhar a peça.
// Funções puras, sem React.
import { findCatalogItem } from '@/data/items';

/** Quanto dano cada ponto de armadura tira. */
export const DAMAGE_PER_ARMOR_POINT = 10;

/** Onde a proteção é usada. Uma por parte: é o slot do corpo que limita. */
export type ArmorPart = 'corpo' | 'cabeca' | 'escudo';

export type ArmorTraitId = 'barulhenta' | 'bloqueia_visao' | 'pesada' | 'seguro';

export interface ArmorStats {
  part: ArmorPart;
  points: number;
  traits: ArmorTraitId[];
}

export const ARMOR_PART_LABEL: Record<ArmorPart, string> = { corpo: 'Corpo', cabeca: 'Cabeça', escudo: 'Escudo' };

/** Os traços são só lembrete: a ficha ainda não reduz os passos das perícias. */
export const ARMOR_TRAITS: Record<ArmorTraitId, { name: string; effect: string }> = {
  barulhenta: { name: 'Barulhenta', effect: '−1 passo em Furtividade' },
  bloqueia_visao: { name: 'Bloqueia a visão', effect: '−1 passo em Percepção' },
  pesada: { name: 'Pesada', effect: '−1 passo em Atletismo e Acrobacia' },
  seguro: { name: 'Seguro', effect: 'Falhou num ataque oposto somando 7 ou mais: reduz a sua RB do dano' },
};

/** Modelos modernos para montar uma proteção à mão (pontos e traços da tabela do livro). */
export const ARMOR_PRESETS: Array<ArmorStats & { name: string }> = [
  { name: 'Roupa resistente', part: 'corpo', points: 1, traits: [] },
  { name: 'Colete balístico', part: 'corpo', points: 2, traits: ['barulhenta'] },
  { name: 'Colete tático com placas', part: 'corpo', points: 3, traits: ['barulhenta', 'pesada'] },
  { name: 'Capacete balístico', part: 'cabeca', points: 1, traits: ['bloqueia_visao'] },
  { name: 'Escudo tático', part: 'escudo', points: 0, traits: ['seguro'] },
];

export interface ArmorItem {
  id: string;
  type?: string;
  catalogId?: string;
  equippedSlot?: string;
  outsideBag?: boolean;
  armor?: ArmorStats;
  /** Pontos já gastos desta peça. */
  armorSpent?: number;
}

/** Proteção do item: a definida nele ou, se não tiver, a do catálogo. */
export function armorOf(item: ArmorItem): ArmorStats | null {
  return item.armor ?? findCatalogItem(item.catalogId)?.armor ?? null;
}

const remainingOf = (item: ArmorItem, stats: ArmorStats) =>
  Math.max(0, stats.points - Math.max(0, item.armorSpent ?? 0));

/** Só conta o que está equipado (num slot do corpo) e dentro do alcance, nunca fora da mochila. */
const isWorn = (item: ArmorItem) => !!item.equippedSlot && !item.outsideBag;

export interface ArmorPiece<T> {
  item: T;
  stats: ArmorStats;
  current: number;
}

export interface ArmorSummary<T> {
  current: number;
  max: number;
  /** Peças equipadas, na ordem em que os pontos são gastos (corpo, cabeça, escudo). */
  pieces: ArmorPiece<T>[];
}

const PART_ORDER: ArmorPart[] = ['corpo', 'cabeca', 'escudo'];

export function armorSummary<T extends ArmorItem>(inventory: T[]): ArmorSummary<T> {
  const pieces: ArmorPiece<T>[] = [];
  for (const item of inventory) {
    const stats = isWorn(item) ? armorOf(item) : null;
    if (stats) pieces.push({ item, stats, current: remainingOf(item, stats) });
  }
  pieces.sort((a, b) => PART_ORDER.indexOf(a.stats.part) - PART_ORDER.indexOf(b.stats.part));
  return {
    current: pieces.reduce((n, p) => n + p.current, 0),
    max: pieces.reduce((n, p) => n + p.stats.points, 0),
    pieces,
  };
}

/** Gasta 1 ponto da primeira peça que ainda tiver. Sem ponto, devolve o mesmo inventário. */
export function spendArmorPoint<T extends ArmorItem>(inventory: T[]): T[] {
  const piece = armorSummary(inventory).pieces.find((p) => p.current > 0);
  if (!piece) return inventory;
  return inventory.map((i) =>
    i.id === piece.item.id ? { ...i, armorSpent: piece.stats.points - piece.current + 1 } : i,
  );
}

/** Devolve 1 ponto à primeira peça gasta (Surto temporal). Sem peça gasta, devolve o mesmo inventário. */
export function restoreArmorPoint<T extends ArmorItem>(inventory: T[]): T[] {
  const piece = armorSummary(inventory).pieces.find((p) => p.current < p.stats.points);
  if (!piece) return inventory;
  return inventory.map((i) =>
    i.id === piece.item.id ? { ...i, armorSpent: piece.stats.points - piece.current - 1 } : i,
  );
}

/** Consertar item (interlúdio): a peça volta com todos os pontos. */
export function repairArmor<T extends ArmorItem>(inventory: T[], id: string): T[] {
  return inventory.map((i) => {
    if (i.id !== id) return i;
    const { armorSpent: _spent, ...rest } = i;
    return rest as T;
  });
}

/**
 * Proteção salva no formato antigo (bônus de Evasão, "leve" ou "pesada"): vira pontos de
 * armadura no corpo, 1 para a leve e 3 para a pesada. O bônus antigo é descartado.
 */
export function legacyProtectionToArmor<
  T extends { type?: string; armor?: ArmorStats; defenseBonus?: number; protectionType?: string },
>(item: T): T {
  const { defenseBonus: _bonus, protectionType, ...rest } = item;
  if (item.type !== 'protection' || item.armor) return rest as T;
  const heavy = protectionType === 'heavy';
  return {
    ...rest,
    armor: { part: 'corpo', points: heavy ? 3 : 1, traits: heavy ? ['barulhenta', 'pesada'] : [] },
  } as unknown as T;
}
