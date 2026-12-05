/**
 * Conversão entre o JSON da ficha (o que o cliente envia/recebe) e as tabelas
 * do SQLite. Funções puras: não tocam no banco.
 *
 * Garantia: sheetFromRows(sheetToRows(ficha)) devolve a mesma ficha (mais o
 * campo `schemaVersion`). Qualquer coisa que o mapeamento não reconheça vai
 * para colunas `extra`, então nada é perdido quando a ficha ganha campos novos.
 */
import {
  decodeExtra,
  decodeObject,
  encodeExtra,
  encodeObject,
  isPlainObject,
  type FieldSpec,
  type JsonObject,
  type OutputRow,
  type Row,
} from './codec.js';

/** Versão atual do formato da ficha (JSON). Suba quando o cliente mudar o formato de forma incompatível. */
export const CHARACTER_SCHEMA_VERSION = 1;
export const DEFAULT_CHARACTER_NAME = 'Novo Personagem';

const f = (key: string, column: string, kind: FieldSpec['kind']): FieldSpec => ({ key, column, kind });

// ---------- especificações das tabelas ----------

const CHARACTER_SPECS = [
  f('vocation', 'vocation', 'text'),
  f('mainContainer', 'main_container', 'text'),
];

const VITALITY_SPECS = [
  f('halfMarker', 'half_marker', 'json'),
  f('pendingWoundChoices', 'pending_wound_choices', 'num'),
  f('injuryTestPending', 'injury_test_pending', 'bool'),
  f('terminal', 'terminal', 'bool'),
];

const RESOURCE_OBJECT_SPECS = [f('current', 'current', 'num'), f('max', 'max', 'num')];
const EVASION_SPECS = [
  f('defensiveCharges', 'current', 'num'),
  f('maxDefensiveCharges', 'max', 'num'),
];
const CONDITION_SPECS = [f('active', 'active', 'bool'), f('source', 'source', 'text')];

/** Recursos: cada linha de character_resources corresponde a UMA chave da ficha. */
const RESOURCES: Array<
  | { resource: string; key: string; type: 'object'; specs: FieldSpec[] }
  | { resource: string; key: string; type: 'scalar'; column: 'current' | 'die' }
> = [
  { resource: 'hp', key: 'hp', type: 'object', specs: RESOURCE_OBJECT_SPECS },
  { resource: 'sanity', key: 'sanity', type: 'object', specs: RESOURCE_OBJECT_SPECS },
  { resource: 'sanity_die', key: 'sanityDie', type: 'scalar', column: 'die' },
  { resource: 'hope', key: 'hope', type: 'scalar', column: 'current' },
  { resource: 'defensive_charges', key: 'evasion', type: 'object', specs: EVASION_SPECS },
];

const CONDITIONS = [{ condition: 'pavor', key: 'pavor' }];

/** Listas: chave na ficha → tabela. */
export const LISTS = [
  {
    key: 'pericias',
    table: 'pericias',
    specs: [f('name', 'name', 'text'), f('training', 'training', 'num'), f('isGeneric', 'is_generic', 'bool')],
  },
  {
    key: 'skills',
    table: 'skills',
    specs: [
      f('name', 'name', 'text'),
      f('origin', 'origin', 'text'),
      f('cost', 'cost', 'text'),
      f('effect', 'effect', 'text'),
    ],
  },
  {
    key: 'inventory',
    table: 'inventory_items',
    specs: [
      f('name', 'name', 'text'),
      f('description', 'description', 'text'),
      f('type', 'type', 'text'),
      f('containerId', 'container_id', 'text'),
      f('position', 'grid_position', 'json'),
      f('rotation', 'rotation', 'num'),
      f('shape', 'shape', 'json'),
    ],
  },
  {
    key: 'weapons',
    table: 'weapons',
    specs: [
      f('name', 'name', 'text'),
      f('category', 'category', 'text'),
      f('damageDiceCount', 'damage_dice_count', 'num'),
      f('damageDiceSides', 'damage_dice_sides', 'num'),
      f('criticalThreshold', 'critical_threshold', 'num'),
      f('criticalMultiplier', 'critical_multiplier', 'num'),
      f('skill', 'skill', 'text'),
      f('attribute', 'attribute', 'text'),
      f('range', 'range', 'text'),
      f('isActive', 'is_active', 'bool'),
      f('hasExtraEffect', 'has_extra_effect', 'bool'),
      f('extraEffect', 'extra_effect', 'text'),
      f('tags', 'tags', 'json'),
    ],
  },
  {
    key: 'insanities',
    table: 'insanities',
    specs: [
      f('name', 'name', 'text'),
      f('description', 'description', 'text'),
      f('type', 'type', 'text'),
      f('compulsoes', 'compulsoes', 'num'),
    ],
  },
  {
    key: 'paranormalPowers',
    table: 'paranormal_powers',
    specs: [f('name', 'name', 'text'), f('description', 'description', 'text')],
  },
  {
    key: 'rituals',
    table: 'rituals',
    specs: [f('activeVersion', 'active_version', 'num'), f('slotIndex', 'slot_index', 'num')],
  },
] as const;

const RITUAL_VERSION_SPECS = [
  f('name', 'name', 'text'),
  f('circle', 'circle', 'text'),
  f('cost', 'cost', 'text'),
  f('duration', 'duration', 'text'),
  f('resistance', 'resistance', 'num'),
  f('type', 'type', 'text'),
  f('description', 'description', 'text'),
  f('retained', 'retained', 'bool'),
];

export type ListTable = (typeof LISTS)[number]['table'];

/** Linhas de uma ficha, sem id/datas (preenchidos pelo repositório). */
export interface CharacterRows {
  character: Row; // name, vocation, main_container, collections, schema_version, extra
  attributes: Row[];
  resources: Row[];
  wounds: Row[];
  vitality: Row | null;
  conditions: Row[];
  lists: Record<ListTable, Row[]>;
  ritualVersions: Row[];
}

/** Linhas lidas do banco para montar uma ficha. */
export interface StoredCharacterRows {
  character: OutputRow;
  attributes: OutputRow[];
  resources: OutputRow[];
  wounds: OutputRow[];
  vitality: OutputRow | undefined;
  conditions: OutputRow[];
  lists: Record<ListTable, OutputRow[]>;
  ritualVersions: OutputRow[];
}

// ---------- ficha → linhas ----------

const isNumberRecord = (value: unknown): value is Record<string, number> =>
  isPlainObject(value) && Object.values(value).every((v) => typeof v === 'number' && Number.isFinite(v));

/** Lista válida para tabela: objetos com id texto único. Senão a lista inteira fica em `extra`. */
const isStorableList = (value: unknown): value is JsonObject[] => {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const item of value) {
    if (!isPlainObject(item) || typeof item.id !== 'string' || ids.has(item.id)) return false;
    ids.add(item.id);
  }
  return true;
};

const isStorableVersions = (value: unknown): value is JsonObject[] =>
  Array.isArray(value) && value.length > 0 && value.every(isPlainObject);

export function sheetToRows(sheet: JsonObject): CharacterRows {
  const handled = new Set<string>(['name', 'schemaVersion']);
  const topExtra: JsonObject = {};

  // characters
  const { columns, extra: charExtra } = encodeObject(sheet, CHARACTER_SPECS);
  CHARACTER_SPECS.forEach((s) => handled.add(s.key));
  Object.assign(topExtra, Object.fromEntries(Object.entries(charExtra).filter(([k]) => CHARACTER_SPECS.some((s) => s.key === k))));

  const name = typeof sheet.name === 'string' ? sheet.name : DEFAULT_CHARACTER_NAME;
  if (sheet.name !== undefined && typeof sheet.name !== 'string') topExtra.name = sheet.name;
  const schemaVersion =
    typeof sheet.schemaVersion === 'number' && Number.isInteger(sheet.schemaVersion)
      ? sheet.schemaVersion
      : CHARACTER_SCHEMA_VERSION;

  // atributos
  const attributes: Row[] = [];
  handled.add('attributes');
  if (isNumberRecord(sheet.attributes)) {
    Object.entries(sheet.attributes).forEach(([attribute, value], i) =>
      attributes.push({ attribute, value, sort_order: i })
    );
  } else if (sheet.attributes !== undefined) {
    topExtra.attributes = sheet.attributes;
  }

  // recursos
  const resources: Row[] = [];
  for (const def of RESOURCES) {
    handled.add(def.key);
    const value = sheet[def.key];
    if (value === undefined) continue;
    if (def.type === 'object' && isPlainObject(value)) {
      const enc = encodeObject(value, def.specs);
      resources.push({ resource: def.resource, current: null, max: null, die: null, ...enc.columns, extra: encodeExtra(enc.extra) });
    } else if (def.type === 'scalar' && typeof value === 'number' && Number.isFinite(value)) {
      resources.push({ resource: def.resource, current: null, max: null, die: null, [def.column]: value, extra: null });
    } else {
      topExtra[def.key] = value;
    }
  }

  // ferimentos
  const wounds: Row[] = [];
  handled.add('wounds');
  if (isNumberRecord(sheet.wounds)) {
    Object.entries(sheet.wounds).forEach(([attribute, count]) => wounds.push({ attribute, count }));
  } else if (sheet.wounds !== undefined) {
    topExtra.wounds = sheet.wounds;
  }

  // vitalidade (campos de topo da ficha)
  VITALITY_SPECS.forEach((s) => handled.add(s.key));
  const vitalityPresent = VITALITY_SPECS.some((s) => sheet[s.key] !== undefined);
  let vitality: Row | null = null;
  if (vitalityPresent) {
    const vitalitySource = Object.fromEntries(VITALITY_SPECS.map((s) => [s.key, sheet[s.key]]));
    const enc = encodeObject(vitalitySource, VITALITY_SPECS);
    Object.assign(topExtra, enc.extra); // tipos inesperados voltam para o topo
    vitality = { ...enc.columns, extra: null };
  }

  // condições
  const conditions: Row[] = [];
  for (const def of CONDITIONS) {
    handled.add(def.key);
    const value = sheet[def.key];
    if (value === undefined) continue;
    if (isPlainObject(value)) {
      const enc = encodeObject(value, CONDITION_SPECS);
      conditions.push({ condition: def.condition, ...enc.columns, extra: encodeExtra(enc.extra) });
    } else {
      topExtra[def.key] = value;
    }
  }

  // listas
  const lists = Object.fromEntries(LISTS.map((l) => [l.table, [] as Row[]])) as Record<ListTable, Row[]>;
  const ritualVersions: Row[] = [];
  const collections: string[] = [];
  for (const list of LISTS) {
    handled.add(list.key);
    const value = sheet[list.key];
    if (value === undefined) continue;
    if (!isStorableList(value)) {
      topExtra[list.key] = value;
      continue;
    }
    collections.push(list.key);
    value.forEach((item, sortOrder) => {
      const versions = list.key === 'rituals' ? item.versions : undefined;
      const storeVersions = isStorableVersions(versions);
      const enc = encodeObject(item, list.specs as unknown as FieldSpec[], storeVersions ? ['id', 'versions'] : ['id']);
      lists[list.table].push({ id: item.id as string, sort_order: sortOrder, ...enc.columns, extra: encodeExtra(enc.extra) });
      if (storeVersions) {
        versions.forEach((version, versionIndex) => {
          const venc = encodeObject(version, RITUAL_VERSION_SPECS);
          ritualVersions.push({ ritual_id: item.id as string, version_index: versionIndex, ...venc.columns, extra: encodeExtra(venc.extra) });
        });
      }
    });
  }

  // tudo que não foi reconhecido
  for (const [key, value] of Object.entries(sheet)) {
    if (!handled.has(key) && value !== undefined) topExtra[key] = value;
  }

  return {
    character: {
      name,
      ...columns,
      collections: JSON.stringify(collections),
      schema_version: schemaVersion,
      extra: encodeExtra(topExtra),
    },
    attributes,
    resources,
    wounds,
    vitality,
    conditions,
    lists,
    ritualVersions,
  };
}

// ---------- linhas → ficha ----------

const num = (value: unknown) => (typeof value === 'bigint' ? Number(value) : value);

export function sheetFromRows(rows: StoredCharacterRows): JsonObject {
  const c = rows.character;
  const sheet: JsonObject = {
    name: c.name,
    schemaVersion: num(c.schema_version),
    ...decodeObject({ ...c, extra: null }, CHARACTER_SPECS),
  };

  if (rows.attributes.length > 0) {
    const sorted = [...rows.attributes].sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
    sheet.attributes = Object.fromEntries(sorted.map((r) => [String(r.attribute), num(r.value)]));
  }

  for (const def of RESOURCES) {
    const row = rows.resources.find((r) => r.resource === def.resource);
    if (!row) continue;
    sheet[def.key] = def.type === 'object' ? decodeObject(row, def.specs) : num(row[def.column]);
  }

  if (rows.wounds.length > 0) {
    sheet.wounds = Object.fromEntries(rows.wounds.map((r) => [String(r.attribute), num(r.count)]));
  }

  if (rows.vitality) Object.assign(sheet, decodeObject(rows.vitality, VITALITY_SPECS));

  for (const def of CONDITIONS) {
    const row = rows.conditions.find((r) => r.condition === def.condition);
    if (row) sheet[def.key] = decodeObject(row, CONDITION_SPECS);
  }

  const collections = JSON.parse(String(c.collections ?? '[]')) as string[];
  for (const list of LISTS) {
    if (!collections.includes(list.key)) continue;
    const sorted = [...rows.lists[list.table]].sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
    sheet[list.key] = sorted.map((row) => {
      const item: JsonObject = { id: row.id, ...decodeObject(row, list.specs as unknown as FieldSpec[]) };
      if (list.key === 'rituals') {
        const versions = rows.ritualVersions
          .filter((v) => v.ritual_id === row.id)
          .sort((a, b) => Number(a.version_index) - Number(b.version_index));
        if (versions.length > 0) item.versions = versions.map((v) => decodeObject(v, RITUAL_VERSION_SPECS));
      }
      return item;
    });
  }

  return { ...sheet, ...decodeExtra(c.extra) };
}
