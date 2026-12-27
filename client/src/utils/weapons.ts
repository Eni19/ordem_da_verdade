/**
 * Regras de armas (docs/regras/engenharia-reversa/06 e 07), decididas com o autor em 2026-12-11:
 * - Dano = RA + bônus de dano da arma. RA = maior dado do teste (atributo, perícia, dados bônus
 *   e Pavor abraçado; o d20 de presságio fica de fora; dado anulado pelo Pavor vale 0).
 * - Crítico continua no d20 de presságio (20; 19–20 com Ameaçadora) e não muda o dano.
 * - Rajada (Automática) soma a RB (menor dado) em vez da RA.
 */
import {
  WEAPON_CATALOG,
  WEAPON_SPECIAL_TRAIT_IDS,
  WEAPON_TRAIT_IDS,
  type WeaponCatalogEntry,
  type WeaponGroup,
  type WeaponRange,
  type WeaponReach,
  type WeaponSpecialTraitId,
  type WeaponTraitId,
} from '@/data/weapons';

export interface WeaponTag {
  id: string;
  name: string;
  description: string;
}

export interface Weapon {
  id: string;
  name: string;
  /** Arma do catálogo de onde veio (só informativo). */
  catalogId?: string;
  group: WeaponGroup;
  range: WeaponRange;
  /** Alcance das armas à distância. */
  reach?: WeaponReach;
  /** Arma de fogo (aceita Mira telescópica). */
  firearm?: boolean;
  /** Custo base em espaços de compra (sem os traços especiais). */
  baseCost: number;
  /** Bônus de dano somado à RA (sem Afiada/Cruel). */
  damageBonus: number;
  traits: WeaponTraitId[];
  specialTraits: WeaponSpecialTraitId[];
  /** Dado de Munição atual (4–12); 0 = munição acabou; ausente = pacote novo. */
  ammoDie?: number;
  skill: string;
  attribute: string;
  hasExtraEffect: boolean;
  extraEffect?: string;
  isActive?: boolean;
  /** Mão em que a arma foi equipada pelo painel (só conta quando é a única arma de uma mão). */
  hand?: 'mao1' | 'mao2';
  /** Modificações livres (texto), sem efeito automático. */
  tags: WeaponTag[];
}

export const MAX_SPECIAL_TRAITS = 3;
export const BASE_CRITICAL_THRESHOLD = 20;
export const AMMO_DICE = [4, 6, 8, 10, 12] as const;
export const BASE_AMMO_DIE = 8;

const REACH_ORDER: WeaponReach[] = ['curto', 'medio', 'longo'];

const hasTrait = (w: Pick<Weapon, 'traits'>, t: WeaponTraitId) => w.traits.includes(t);
const hasSpecial = (w: Pick<Weapon, 'specialTraits'>, t: WeaponSpecialTraitId) => w.specialTraits.includes(t);

export function defaultSkillForRange(range: WeaponRange): string {
  return range === 'ranged' ? 'Pontaria' : 'Luta';
}

/** Arma nova vinda do catálogo (ou em branco, sem catálogo). */
export function createWeapon(id: string, entry?: WeaponCatalogEntry): Weapon {
  const range = entry?.range ?? 'melee';
  return {
    id,
    name: entry?.name ?? 'Nova Arma',
    catalogId: entry?.id,
    group: entry?.group ?? 'simples',
    range,
    reach: range === 'ranged' ? entry?.reach ?? 'curto' : undefined,
    firearm: entry?.firearm ?? false,
    baseCost: entry?.cost ?? 0,
    damageBonus: entry?.damageBonus ?? 0,
    traits: [...(entry?.traits ?? [])],
    specialTraits: [],
    skill: defaultSkillForRange(range),
    attribute: 'físico',
    hasExtraEffect: false,
    extraEffect: '',
    isActive: false,
    tags: [],
  };
}

export function findCatalogEntry(id: string | undefined): WeaponCatalogEntry | undefined {
  return id ? WEAPON_CATALOG.find((e) => e.id === id) : undefined;
}

const simplify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function findCatalogEntryByName(name: string | undefined): WeaponCatalogEntry | undefined {
  if (!name) return undefined;
  const target = simplify(name);
  return WEAPON_CATALOG.find((e) => simplify(e.name) === target);
}

// ---------- traços ----------

/** Bônus de dano com Afiada (+1) ou Afiada + Cruel (+2). */
export function getDamageBonus(w: Pick<Weapon, 'damageBonus' | 'specialTraits'>): number {
  const sharp = hasSpecial(w, 'afiada') ? (hasSpecial(w, 'cruel') ? 2 : 1) : 0;
  return (w.damageBonus || 0) + sharp;
}

/** Bônus na rolagem de ataque: Certeira (+1) ou Certeira + Precisa (+2). */
export function getAttackModifier(w: Pick<Weapon, 'specialTraits'>): number {
  return hasSpecial(w, 'certeira') ? (hasSpecial(w, 'precisa') ? 2 : 1) : 0;
}

/** Valor mínimo do d20 de presságio para o crítico (Ameaçadora: 19). */
export function getCriticalThreshold(w: Pick<Weapon, 'specialTraits'>): number {
  return hasSpecial(w, 'ameacadora') ? BASE_CRITICAL_THRESHOLD - 1 : BASE_CRITICAL_THRESHOLD;
}

/** Alcance efetivo (Mira telescópica sobe um passo, até longo). */
export function getEffectiveReach(w: Pick<Weapon, 'range' | 'reach' | 'specialTraits'>): WeaponReach | undefined {
  if (w.range !== 'ranged') return undefined;
  const base = REACH_ORDER.indexOf(w.reach ?? 'curto');
  const bonus = hasSpecial(w, 'mira_telescopica') ? 1 : 0;
  return REACH_ORDER[Math.min(REACH_ORDER.length - 1, base + bonus)];
}

/** Custo total em espaços de compra: base + 1 por traço especial. */
export function getWeaponCost(w: Pick<Weapon, 'baseCost' | 'specialTraits'>): number {
  return (w.baseCost || 0) + w.specialTraits.length;
}

export function isTwoHanded(w: Pick<Weapon, 'traits'>): boolean {
  return hasTrait(w, 'grande');
}

/** Quantos itens a arma conta no peso (Grande = 2; Leve volta para 1). */
export function getWeaponWeight(w: Pick<Weapon, 'traits' | 'specialTraits'>): number {
  return hasTrait(w, 'grande') && !hasSpecial(w, 'leve') ? 2 : 1;
}

/** Traços especiais que entram no limite de 3 (Munição extra fica no pacote). */
export function countLimitedSpecialTraits(w: Pick<Weapon, 'specialTraits'>): number {
  return w.specialTraits.filter((t) => t !== 'municao_extra').length;
}

/** Motivo pelo qual o traço especial não pode ser adicionado, ou null se pode. */
export function specialTraitBlockReason(
  w: Pick<Weapon, 'specialTraits' | 'traits' | 'range' | 'firearm'>,
  trait: WeaponSpecialTraitId,
): string | null {
  if (hasSpecial(w, trait)) return 'Já tem este traço.';
  if (trait !== 'municao_extra' && countLimitedSpecialTraits(w) >= MAX_SPECIAL_TRAITS) {
    return `Máximo de ${MAX_SPECIAL_TRAITS} traços especiais.`;
  }
  if (trait === 'cruel' && !hasSpecial(w, 'afiada')) return 'Requer Afiada.';
  if (trait === 'precisa' && !hasSpecial(w, 'certeira')) return 'Requer Certeira.';
  if (trait === 'leve' && !hasTrait(w, 'grande')) return 'Só em armas Grandes.';
  if (trait === 'mira_telescopica' && !(w.range === 'ranged' && w.firearm)) return 'Só em armas de fogo.';
  if (trait === 'municao_extra' && !hasTrait(w, 'requer_municao')) return 'Só em armas que usam munição.';
  return null;
}

/**
 * Se o traço especial faz sentido para esta arma (independe do que já foi escolhido):
 * Leve só em Grandes, Mira telescópica só em armas de fogo, Munição extra só com munição.
 * A bancada de montagem esconde os que não se aplicam.
 */
export function specialTraitApplies(
  w: Pick<Weapon, 'traits' | 'range' | 'firearm'>,
  trait: WeaponSpecialTraitId,
): boolean {
  if (trait === 'leve') return hasTrait(w, 'grande');
  if (trait === 'mira_telescopica') return w.range === 'ranged' && !!w.firearm;
  if (trait === 'municao_extra') return hasTrait(w, 'requer_municao');
  return true;
}

/**
 * Liga ou desliga um traço especial na montagem: tirar leva junto os que dependem dele;
 * pôr respeita o limite e os pré-requisitos (`blocked` diz por que não entrou).
 */
export function toggleSpecialTrait(
  w: Pick<Weapon, 'specialTraits' | 'traits' | 'range' | 'firearm'>,
  trait: WeaponSpecialTraitId,
): { specialTraits: WeaponSpecialTraitId[]; blocked: string | null } {
  if (hasSpecial(w, trait)) return { specialTraits: removeSpecialTrait(w.specialTraits, trait), blocked: null };
  const blocked = specialTraitBlockReason(w, trait);
  if (blocked) return { specialTraits: w.specialTraits, blocked };
  return { specialTraits: [...w.specialTraits, trait], blocked: null };
}

/**
 * Tira um traço especial e os que dependem dele (Cruel sem Afiada, Precisa sem Certeira).
 */
export function removeSpecialTrait(list: WeaponSpecialTraitId[], trait: WeaponSpecialTraitId): WeaponSpecialTraitId[] {
  let next = list.filter((t) => t !== trait);
  if (trait === 'afiada') next = next.filter((t) => t !== 'cruel');
  if (trait === 'certeira') next = next.filter((t) => t !== 'precisa');
  return next;
}

/**
 * Remove traços especiais que deixaram de valer depois de mudar a arma
 * (tirou Grande, virou corpo a corpo, deixou de ser de fogo, deixou de usar munição).
 */
export function pruneSpecialTraits(w: Weapon): WeaponSpecialTraitId[] {
  const kept: WeaponSpecialTraitId[] = [];
  for (const t of w.specialTraits) {
    const probe = { ...w, specialTraits: kept };
    if (specialTraitBlockReason(probe, t) === null) kept.push(t);
  }
  return kept;
}

const REACH_LABEL: Record<WeaponReach, string> = { curto: 'curto', medio: 'médio', longo: 'longo' };

/** Resumo de uma linha da arma: dano, ataque, alcance e crítico. */
export function describeWeaponStats(w: Weapon): string[] {
  const bonus = getDamageBonus(w);
  const stats = [`Dano RA ${bonus >= 0 ? '+' : ''}${bonus}`];
  const attack = getAttackModifier(w);
  if (attack) stats.push(`Ataque +${attack}`);
  const reach = getEffectiveReach(w);
  stats.push(reach ? `Alcance ${REACH_LABEL[reach]}` : 'Corpo a corpo');
  const crit = getCriticalThreshold(w);
  if (crit < BASE_CRITICAL_THRESHOLD) stats.push(`Crítico ${crit}–20`);
  return stats;
}

// ---------- dano ----------

export interface TestDie {
  sides: number;
  /** Valor que conta no teste (0 se anulado pelo Pavor). */
  value: number;
}

/** RA: maior resultado entre os dados do teste. */
export function getRA(dice: TestDie[]): number {
  return dice.reduce((max, d) => Math.max(max, d.value), 0);
}

/** RB: menor resultado entre os dados do teste. */
export function getRB(dice: TestDie[]): number {
  if (dice.length === 0) return 0;
  return dice.reduce((min, d) => Math.min(min, d.value), Number.POSITIVE_INFINITY);
}

/** Explosivo: um dado extra do mesmo tamanho para cada dado do teste no valor máximo. */
export function getExplosionDice(dice: TestDie[]): number[] {
  return dice.filter((d) => d.sides > 0 && d.value === d.sides).map((d) => d.sides);
}

export interface DamageResult {
  /** RA (ou RB na rajada). */
  base: number;
  bonus: number;
  explosionSides: number[];
  explosionRolls: number[];
  total: number;
}

export function computeWeaponDamage(params: {
  dice: TestDie[];
  damageBonus: number;
  explosive: boolean;
  burst?: boolean;
  /** Dados somados à RA (Ímpeto controlado aprimorado). Não mexe na RB. */
  raBonus?: number;
  rollDie: (sides: number) => number;
}): DamageResult {
  const { dice, damageBonus, explosive, burst = false, raBonus = 0, rollDie } = params;
  const base = burst ? getRB(dice) : getRA(dice) + raBonus;
  const explosionSides = explosive ? getExplosionDice(dice) : [];
  const explosionRolls = explosionSides.map((s) => rollDie(s));
  const total = base + damageBonus + explosionRolls.reduce((a, b) => a + b, 0);
  return { base, bonus: damageBonus, explosionSides, explosionRolls, total };
}

/** O que o painel de dados precisa saber da arma para o dano depois do teste. */
export interface WeaponAttackInfo {
  name: string;
  /** Bônus de dano já com Afiada/Cruel. */
  damageBonus: number;
  explosive: boolean;
  automatic: boolean;
  trespassante: boolean;
}

export function getWeaponAttackInfo(w: Weapon): WeaponAttackInfo {
  return {
    name: w.name || 'Arma sem nome',
    damageBonus: getDamageBonus(w),
    explosive: hasTrait(w, 'explosivo'),
    automatic: hasTrait(w, 'automatica'),
    trespassante: hasTrait(w, 'trespassante'),
  };
}

// ---------- munição ----------

export function getInitialAmmoDie(w: Pick<Weapon, 'specialTraits'>): number {
  return hasSpecial(w, 'municao_extra') ? 10 : BASE_AMMO_DIE;
}

export function getCurrentAmmoDie(w: Pick<Weapon, 'ammoDie' | 'specialTraits'>): number {
  return w.ammoDie === undefined ? getInitialAmmoDie(w) : w.ammoDie;
}

/** Sobe/desce o Dado de Munição em passos; abaixo de d4 vira 0 (acabou), acima de d12 fica d12. */
export function shiftAmmoDie(die: number, steps: number): number {
  const idx = AMMO_DICE.indexOf(die as (typeof AMMO_DICE)[number]);
  const from = die <= 0 ? -1 : idx === -1 ? AMMO_DICE.indexOf(BASE_AMMO_DIE) : idx;
  const next = from + steps;
  if (next < 0) return 0;
  return AMMO_DICE[Math.min(AMMO_DICE.length - 1, next)];
}

/** Fim de cena em que usou munição: rolou 1 → desce um passo. */
export function ammoAfterSceneRoll(die: number, roll: number): number {
  if (die <= 0) return 0;
  return roll === 1 ? shiftAmmoDie(die, -1) : die;
}

// ---------- mãos ----------

/**
 * Equipa ou desequipa a arma. Duas mãos no total: arma Grande ocupa as duas;
 * se não couber, solta as armas equipadas mais antigas.
 */
export function toggleWeaponEquipped<T extends Pick<Weapon, 'id' | 'isActive' | 'traits'>>(weapons: T[], id: string): T[] {
  const target = weapons.find((w) => w.id === id);
  if (!target) return weapons;
  if (target.isActive) return weapons.map((w) => (w.id === id ? { ...w, isActive: false } : w));

  const handsNeeded = isTwoHanded(target) ? 2 : 1;
  const equipped = weapons.filter((w) => w.isActive);
  let used = equipped.reduce((sum, w) => sum + (isTwoHanded(w) ? 2 : 1), 0);
  const toDrop = new Set<string>();
  for (const w of equipped) {
    if (used + handsNeeded <= 2) break;
    toDrop.add(w.id);
    used -= isTwoHanded(w) ? 2 : 1;
  }
  return weapons.map((w) => {
    if (w.id === id) return { ...w, isActive: true };
    if (toDrop.has(w.id)) return { ...w, isActive: false };
    return w;
  });
}

// ---------- fichas antigas ----------

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Converte uma arma salva (formato novo ou o antigo, com categoria, dados de dano
 * e crítico/multiplicador) para o formato atual. Armas antigas com nome do
 * catálogo pegam bônus e traços de lá; as outras ficam com bônus 0.
 */
export function normalizeWeapon(raw: unknown, normalizeAttribute: (a: unknown) => string): Weapon {
  const r = isRecord(raw) ? raw : {};
  const id = typeof r.id === 'string' || typeof r.id === 'number' ? String(r.id) : String(Date.now());
  const name = typeof r.name === 'string' ? r.name : 'Arma';
  const isNewFormat = typeof r.damageBonus === 'number' || Array.isArray(r.traits);
  const catalog = findCatalogEntry(typeof r.catalogId === 'string' ? r.catalogId : undefined)
    ?? (isNewFormat ? undefined : findCatalogEntryByName(name));

  const range: WeaponRange = r.range === 'ranged' || r.range === 'melee' ? r.range : catalog?.range ?? 'melee';
  const traits = Array.isArray(r.traits)
    ? (r.traits.filter((t) => WEAPON_TRAIT_IDS.includes(t as WeaponTraitId)) as WeaponTraitId[])
    : [...(catalog?.traits ?? [])];
  const specialTraits = Array.isArray(r.specialTraits)
    ? (r.specialTraits.filter((t) => WEAPON_SPECIAL_TRAIT_IDS.includes(t as WeaponSpecialTraitId)) as WeaponSpecialTraitId[])
    : [];
  const reach: WeaponReach | undefined =
    range === 'ranged'
      ? r.reach === 'curto' || r.reach === 'medio' || r.reach === 'longo'
        ? r.reach
        : catalog?.reach ?? 'curto'
      : undefined;
  const tags = Array.isArray(r.tags)
    ? r.tags.filter(isRecord).map((t, i) => ({
        id: typeof t.id === 'string' ? t.id : `${id}-tag-${i}`,
        name: typeof t.name === 'string' ? t.name : '',
        description: typeof t.description === 'string' ? t.description : '',
      }))
    : [];

  const weapon: Weapon = {
    id,
    name,
    catalogId: catalog?.id,
    group: r.group === 'marcial' || r.group === 'simples' ? r.group : catalog?.group ?? 'simples',
    range,
    reach,
    firearm: typeof r.firearm === 'boolean' ? r.firearm : catalog?.firearm ?? false,
    baseCost: typeof r.baseCost === 'number' ? r.baseCost : catalog?.cost ?? 0,
    damageBonus: typeof r.damageBonus === 'number' ? r.damageBonus : catalog?.damageBonus ?? 0,
    traits,
    specialTraits,
    skill: typeof r.skill === 'string' && r.skill ? r.skill : defaultSkillForRange(range),
    attribute: normalizeAttribute(r.attribute),
    hasExtraEffect: Boolean(r.hasExtraEffect),
    extraEffect: typeof r.extraEffect === 'string' ? r.extraEffect : '',
    isActive: Boolean(r.isActive),
    tags,
  };
  if (typeof r.ammoDie === 'number') weapon.ammoDie = r.ammoDie;
  if (r.hand === 'mao1' || r.hand === 'mao2') weapon.hand = r.hand;
  weapon.specialTraits = pruneSpecialTraits(weapon);
  return weapon;
}
