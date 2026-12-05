/**
 * Codificação sem perdas entre objetos da ficha (JSON) e linhas do SQLite.
 *
 * Cada tabela declara os campos "conhecidos" (que viram colunas). Todo o resto
 * do objeto vai para a coluna `extra` (JSON). Se um campo conhecido chegar com
 * um tipo inesperado, ele também vai para `extra` em vez de ser convertido.
 * Resultado: decode(encode(x)) devolve exatamente x, e campos novos da ficha
 * são salvos sem precisar de migração.
 */
import type { SQLInputValue, SQLOutputValue } from 'node:sqlite';

export type FieldKind = 'text' | 'num' | 'bool' | 'json';

export interface FieldSpec {
  key: string; // nome do campo no JSON da ficha
  column: string; // nome da coluna no SQLite
  kind: FieldKind;
}

export type Row = Record<string, SQLInputValue>;
export type OutputRow = Record<string, SQLOutputValue>;
export type JsonObject = Record<string, unknown>;

export const isPlainObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const matchesKind = (kind: FieldKind, value: unknown): boolean => {
  switch (kind) {
    case 'text':
      return typeof value === 'string';
    case 'num':
      return typeof value === 'number' && Number.isFinite(value);
    case 'bool':
      return typeof value === 'boolean';
    case 'json':
      return true;
  }
};

const encodeValue = (kind: FieldKind, value: unknown): SQLInputValue => {
  switch (kind) {
    case 'bool':
      return value ? 1 : 0;
    case 'json':
      return JSON.stringify(value);
    default:
      return value as SQLInputValue;
  }
};

const decodeValue = (kind: FieldKind, value: SQLOutputValue): unknown => {
  switch (kind) {
    case 'bool':
      return Number(value) === 1;
    case 'json':
      return JSON.parse(String(value));
    case 'num':
      return typeof value === 'bigint' ? Number(value) : value;
    default:
      return value;
  }
};

export const encodeExtra = (extra: JsonObject): string | null =>
  Object.keys(extra).length > 0 ? JSON.stringify(extra) : null;

export const decodeExtra = (value: SQLOutputValue | undefined): JsonObject =>
  value == null ? {} : (JSON.parse(String(value)) as JsonObject);

/** Objeto da ficha → colunas (+ `extra`). `null`/ausente viram NULL; campos json distinguem null de ausente. */
export function encodeObject(
  obj: JsonObject,
  specs: FieldSpec[],
  skipKeys: string[] = []
): { columns: Row; extra: JsonObject } {
  const columns: Row = {};
  const extra: JsonObject = {};
  const known = new Set(specs.map((s) => s.key));

  for (const spec of specs) {
    const value = obj[spec.key];
    columns[spec.column] = null;
    if (value === undefined) continue;
    if (value !== null && matchesKind(spec.kind, value)) {
      columns[spec.column] = encodeValue(spec.kind, value);
    } else if (spec.kind === 'json') {
      columns[spec.column] = encodeValue('json', value); // 'null' explícito
    } else {
      extra[spec.key] = value;
    }
  }
  for (const [key, value] of Object.entries(obj)) {
    if (!known.has(key) && !skipKeys.includes(key) && value !== undefined) extra[key] = value;
  }
  return { columns, extra };
}

/** Linha do SQLite → objeto da ficha (colunas NULL são omitidas, `extra` é mesclado). */
export function decodeObject(row: OutputRow, specs: FieldSpec[]): JsonObject {
  const obj: JsonObject = {};
  for (const spec of specs) {
    const value = row[spec.column];
    if (value === null || value === undefined) continue;
    obj[spec.key] = decodeValue(spec.kind, value);
  }
  return { ...obj, ...decodeExtra(row.extra) };
}
