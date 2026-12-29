// Blocos grandes da bancada para uma proteção (catálogo e inventário).
import { ARMOR_PART_LABEL, ARMOR_TRAITS, type ArmorStats } from '@/utils/armor';

export function armorBenchStats(armor: ArmorStats) {
  return [
    { label: 'armadura', value: String(armor.points), big: true },
    { label: 'parte', value: ARMOR_PART_LABEL[armor.part] },
    ...armor.traits.map((t) => ({ label: ARMOR_TRAITS[t].name, value: ARMOR_TRAITS[t].effect })),
  ];
}
