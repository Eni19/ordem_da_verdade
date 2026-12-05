/**
 * Repositório de fichas sobre SQLite.
 *
 * - Toda escrita é uma transação: a ficha inteira (linhas de todas as tabelas)
 *   é substituída de uma vez.
 * - `revision` sobe a cada alteração. Se o cliente mandar `expectedRevision`
 *   diferente da atual, a escrita é recusada (RevisionConflictError).
 * - Antes de alterar/apagar, guarda uma cópia em `character_snapshots`
 *   (no máximo uma a cada SNAPSHOT_MIN_INTERVAL_MS, mantendo MAX_SNAPSHOTS).
 * - Apagar é lógico (`deleted_at`); a ficha some da lista mas pode ser recuperada.
 */
import type { DatabaseSync, SQLInputValue, StatementSync } from 'node:sqlite';
import { nanoid } from 'nanoid';
import { isPlainObject, type JsonObject, type OutputRow, type Row } from './codec.js';
import {
  CHARACTER_SCHEMA_VERSION,
  LISTS,
  sheetFromRows,
  sheetToRows,
  type ListTable,
  type StoredCharacterRows,
} from './characterMapper.js';
import { transaction } from './sqlite.js';

export const SNAPSHOT_MIN_INTERVAL_MS = 10 * 60 * 1000;
export const MAX_SNAPSHOTS = 50;

export interface CharacterListItem {
  id: string;
  name: string;
  revision: number;
  updated_at: string;
}

export interface StoredCharacter {
  id: string;
  name: string;
  revision: number;
  schema_version: number;
  created_at: string;
  updated_at: string;
  data: JsonObject;
}

export interface SnapshotListItem {
  id: number;
  revision: number;
  reason: string;
  created_at: string;
}

export class RevisionConflictError extends Error {
  constructor(public readonly current: StoredCharacter) {
    super(`A ficha foi alterada em outro lugar (revisão atual ${current.revision}).`);
    this.name = 'RevisionConflictError';
  }
}

export class InvalidCharacterDataError extends Error {
  constructor() {
    super('Os dados da ficha devem ser um objeto JSON.');
    this.name = 'InvalidCharacterDataError';
  }
}

const CHILD_TABLES = [
  'ritual_versions',
  ...LISTS.map((l) => l.table),
  'character_attributes',
  'character_resources',
  'character_wounds',
  'character_vitality',
  'character_conditions',
] as const;

const now = () => new Date().toISOString();

export function createCharacterRepository(db: DatabaseSync) {
  const statements = new Map<string, StatementSync>();
  const stmt = (sql: string) => {
    let s = statements.get(sql);
    if (!s) {
      s = db.prepare(sql);
      statements.set(sql, s);
    }
    return s;
  };

  const insert = (table: string, row: Row) => {
    const cols = Object.keys(row);
    stmt(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(
      ...cols.map((c) => row[c] as SQLInputValue)
    );
  };

  const byCharacter = (table: string, id: string) =>
    stmt(`SELECT * FROM ${table} WHERE character_id = ?`).all(id) as OutputRow[];

  const readRows = (id: string): StoredCharacterRows | null => {
    const character = stmt('SELECT * FROM characters WHERE id = ? AND deleted_at IS NULL').get(id) as
      | OutputRow
      | undefined;
    if (!character) return null;
    return {
      character,
      attributes: byCharacter('character_attributes', id),
      resources: byCharacter('character_resources', id),
      wounds: byCharacter('character_wounds', id),
      vitality: byCharacter('character_vitality', id)[0],
      conditions: byCharacter('character_conditions', id),
      lists: Object.fromEntries(LISTS.map((l) => [l.table, byCharacter(l.table, id)])) as Record<
        ListTable,
        OutputRow[]
      >,
      ritualVersions: byCharacter('ritual_versions', id),
    };
  };

  const toStored = (rows: StoredCharacterRows): StoredCharacter => {
    const c = rows.character;
    return {
      id: String(c.id),
      name: String(c.name),
      revision: Number(c.revision),
      schema_version: Number(c.schema_version),
      created_at: String(c.created_at),
      updated_at: String(c.updated_at),
      data: sheetFromRows(rows),
    };
  };

  const prepareSheet = (data: unknown, name?: unknown): JsonObject => {
    if (!isPlainObject(data)) throw new InvalidCharacterDataError();
    return typeof name === 'string' ? { ...data, name } : data;
  };

  const writeChildren = (id: string, sheet: JsonObject) => {
    const rows = sheetToRows(sheet);
    for (const table of CHILD_TABLES) stmt(`DELETE FROM ${table} WHERE character_id = ?`).run(id);
    const withId = (row: Row) => ({ character_id: id, ...row });
    rows.attributes.forEach((r) => insert('character_attributes', withId(r)));
    rows.resources.forEach((r) => insert('character_resources', withId(r)));
    rows.wounds.forEach((r) => insert('character_wounds', withId(r)));
    if (rows.vitality) insert('character_vitality', withId(rows.vitality));
    rows.conditions.forEach((r) => insert('character_conditions', withId(r)));
    for (const list of LISTS) rows.lists[list.table].forEach((r) => insert(list.table, withId(r)));
    rows.ritualVersions.forEach((r) => insert('ritual_versions', withId(r)));
    return rows.character;
  };

  const snapshot = (current: StoredCharacter, reason: string, force: boolean) => {
    if (!force) {
      const last = stmt(
        'SELECT created_at FROM character_snapshots WHERE character_id = ? ORDER BY id DESC LIMIT 1'
      ).get(current.id) as OutputRow | undefined;
      if (last && Date.now() - Date.parse(String(last.created_at)) < SNAPSHOT_MIN_INTERVAL_MS) return;
    }
    insert('character_snapshots', {
      character_id: current.id,
      revision: current.revision,
      schema_version: current.schema_version,
      reason,
      data: JSON.stringify(current.data),
      created_at: now(),
    });
    stmt(
      `DELETE FROM character_snapshots WHERE character_id = ? AND id NOT IN (
         SELECT id FROM character_snapshots WHERE character_id = ? ORDER BY id DESC LIMIT ?)`
    ).run(current.id, current.id, MAX_SNAPSHOTS);
  };

  const get = (id: string): StoredCharacter | null => {
    const rows = readRows(id);
    return rows ? toStored(rows) : null;
  };

  const update = (
    id: string,
    data: unknown,
    options: { name?: unknown; expectedRevision?: number; reason?: string; forceSnapshot?: boolean } = {}
  ): StoredCharacter | null => {
    const sheet = prepareSheet(data, options.name);
    return transaction(db, () => {
      const current = get(id);
      if (!current) return null;
      if (options.expectedRevision !== undefined && options.expectedRevision !== current.revision) {
        throw new RevisionConflictError(current);
      }
      snapshot(current, options.reason ?? 'auto', options.forceSnapshot ?? false);
      const character = writeChildren(id, sheet);
      stmt(
        `UPDATE characters SET name = ?, vocation = ?, main_container = ?, collections = ?, schema_version = ?,
           extra = ?, revision = revision + 1, updated_at = ? WHERE id = ?`
      ).run(
        character.name as SQLInputValue,
        character.vocation as SQLInputValue,
        character.main_container as SQLInputValue,
        character.collections as SQLInputValue,
        character.schema_version as SQLInputValue,
        character.extra as SQLInputValue,
        now(),
        id
      );
      return get(id);
    });
  };

  return {
    list(): CharacterListItem[] {
      return (
        stmt(
          'SELECT id, name, revision, updated_at FROM characters WHERE deleted_at IS NULL ORDER BY updated_at DESC'
        ).all() as OutputRow[]
      ).map((r) => ({
        id: String(r.id),
        name: String(r.name),
        revision: Number(r.revision),
        updated_at: String(r.updated_at),
      }));
    },

    get,

    create(
      data: unknown,
      options: { name?: unknown; id?: string; createdAt?: string; updatedAt?: string } = {}
    ): StoredCharacter {
      const sheet = prepareSheet(data, options.name);
      const id = options.id ?? nanoid(12);
      const createdAt = options.createdAt ?? now();
      return transaction(db, () => {
        const rows = sheetToRows(sheet);
        insert('characters', {
          id,
          ...rows.character,
          revision: 1,
          created_at: createdAt,
          updated_at: options.updatedAt ?? createdAt,
        });
        writeChildren(id, sheet);
        return get(id)!;
      });
    },

    update,

    /** Apagar lógico: guarda uma cópia e marca deleted_at. */
    delete(id: string): boolean {
      return transaction(db, () => {
        const current = get(id);
        if (!current) return false;
        snapshot(current, 'delete', true);
        stmt('UPDATE characters SET deleted_at = ? WHERE id = ?').run(now(), id);
        return true;
      });
    },

    exists(id: string, includeDeleted = true): boolean {
      const sql = includeDeleted
        ? 'SELECT 1 FROM characters WHERE id = ?'
        : 'SELECT 1 FROM characters WHERE id = ? AND deleted_at IS NULL';
      return stmt(sql).get(id) !== undefined;
    },

    listSnapshots(id: string): SnapshotListItem[] {
      return (
        stmt(
          'SELECT id, revision, reason, created_at FROM character_snapshots WHERE character_id = ? ORDER BY id DESC'
        ).all(id) as OutputRow[]
      ).map((r) => ({
        id: Number(r.id),
        revision: Number(r.revision),
        reason: String(r.reason),
        created_at: String(r.created_at),
      }));
    },

    /** Volta a ficha para uma cópia do histórico (a versão atual também vira cópia). */
    restoreSnapshot(id: string, snapshotId: number): StoredCharacter | null {
      const snap = stmt('SELECT data FROM character_snapshots WHERE id = ? AND character_id = ?').get(
        snapshotId,
        id
      ) as OutputRow | undefined;
      if (!snap) return null;
      // Restaurar também recupera uma ficha apagada
      stmt('UPDATE characters SET deleted_at = NULL WHERE id = ?').run(id);
      return update(id, JSON.parse(String(snap.data)), { reason: 'restore', forceSnapshot: true });
    },
  };
}

export type CharacterRepository = ReturnType<typeof createCharacterRepository>;
export { CHARACTER_SCHEMA_VERSION };
