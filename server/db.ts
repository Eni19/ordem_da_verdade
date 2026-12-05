/**
 * Ponto de acesso ao banco usado pelas rotas (server/app.ts e api/).
 * O banco é um arquivo SQLite local (ver server/storage/).
 */
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase, resolveDatabasePath } from './storage/sqlite.js';
import { createCharacterRepository, type CharacterRepository } from './storage/characterRepository.js';

export {
  RevisionConflictError,
  InvalidCharacterDataError,
  type CharacterListItem,
  type StoredCharacter,
  type SnapshotListItem,
} from './storage/characterRepository.js';

let db: DatabaseSync | null = null;
let repository: CharacterRepository | null = null;
let initError: string | null = null;

export function getRepository(): CharacterRepository {
  if (repository) return repository;
  try {
    db = openDatabase();
    repository = createCharacterRepository(db);
    initError = null;
    console.log(`[db] SQLite aberto em ${resolveDatabasePath()}`);
    return repository;
  } catch (err) {
    initError = err instanceof Error ? err.message : String(err);
    console.error('[db] Falha ao abrir o SQLite:', initError);
    throw err;
  }
}

export function isDatabaseAvailable(): boolean {
  try {
    getRepository();
    return true;
  } catch {
    return false;
  }
}

export function getDatabaseError(): string | null {
  return initError;
}

export function closeDatabase(): void {
  db?.close();
  db = null;
  repository = null;
}

// Atalhos com a mesma assinatura (assíncrona) da versão Turso
export const listCharacters = async () => getRepository().list();
export const getCharacter = async (id: string) => getRepository().get(id);
export const createCharacter = async (data: unknown, name?: unknown) => getRepository().create(data, { name });
export const updateCharacter = async (id: string, data: unknown, name?: unknown, expectedRevision?: number) =>
  getRepository().update(id, data, { name, expectedRevision });
export const deleteCharacter = async (id: string) => getRepository().delete(id);
