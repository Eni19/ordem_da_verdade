import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from './sqlite.js';
import { sheetToRows, CHARACTER_SCHEMA_VERSION } from './characterMapper.js';
import {
  createCharacterRepository,
  RevisionConflictError,
  InvalidCharacterDataError,
  MAX_SNAPSHOTS,
  SNAPSHOT_MIN_INTERVAL_MS,
  type CharacterRepository,
} from './characterRepository.js';
import { fullSheet, legacySheet } from './fixtures.js';

const withVersion = (sheet: object) => ({ schemaVersion: CHARACTER_SCHEMA_VERSION, ...sheet });

describe('characterMapper (sem banco)', () => {
  it('ida e volta da ficha atual é sem perdas', () => {
    const rows = sheetToRows(fullSheet());
    expect(rows.lists.pericias).toHaveLength(3);
    expect(rows.ritualVersions).toHaveLength(2);
  });
});

describe('characterRepository', () => {
  let db: DatabaseSync;
  let repo: CharacterRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    repo = createCharacterRepository(db);
  });
  afterEach(() => {
    vi.useRealTimers();
    db.close();
  });

  it('salva e lê a ficha atual sem perder nada', () => {
    const created = repo.create(fullSheet());
    expect(created.revision).toBe(1);
    expect(repo.get(created.id)!.data).toEqual(withVersion(fullSheet()));
  });

  it('guarda as partes estáveis em colunas de verdade', () => {
    const { id } = repo.create(fullSheet());
    const weapon = db.prepare('SELECT * FROM weapons WHERE character_id = ?').get(id)!;
    expect(weapon.damage_dice_sides).toBe(4);
    expect(weapon.is_active).toBe(1);
    expect(weapon.extra).toBeNull();
    const item = db.prepare("SELECT extra FROM inventory_items WHERE character_id = ? AND id = '1700000000100'").get(id)!;
    expect(JSON.parse(String(item.extra))).toEqual({ icon: 'armas_brancas/faca.png' });
    const hp = db.prepare("SELECT * FROM character_resources WHERE character_id = ? AND resource = 'hp'").get(id)!;
    expect([hp.current, hp.max]).toEqual([14, 20]);
  });

  it('preserva fichas em formatos antigos (o cliente converte ao carregar)', () => {
    const { id } = repo.create(legacySheet());
    expect(repo.get(id)!.data).toEqual(withVersion(legacySheet()));
  });

  it('campos novos da ficha são salvos sem migração (coluna extra)', () => {
    const sheet = { ...fullSheet(), nex: 15, perfil: { nome: 'Analista' }, pericias: [{ id: '1', name: 'Luta', training: 6, especializacao: 'Facas' }] };
    const { id } = repo.create(sheet);
    expect(repo.get(id)!.data).toEqual(withVersion(sheet));
  });

  it('mochila livre: posição e ângulo de cada item e o modo do inventário voltam iguais', () => {
    const base = fullSheet();
    const sheet = {
      ...base,
      inventoryMode: 'livre',
      inventory: base.inventory.map((item, i) => ({ ...item, freePosition: { x: 1.25 + i, y: 2.5, angle: 37.5 }, equippedSlot: 'acessorio' })),
      weapons: base.weapons.map((w) => ({ ...w, hand: 'mao2' })),
    };
    const { id } = repo.create(sheet);
    expect(repo.get(id)!.data).toEqual(withVersion(sheet));
  });

  it('tipos inesperados não quebram nem se perdem', () => {
    const sheet = {
      name: 'Estranha',
      attributes: { físico: 'd8' },
      hp: 'muito',
      hope: null,
      skills: [{ id: 1, name: 'id numérico' }],
      pericias: [{ id: 'a', name: 'x', training: 'veterano' }],
      halfMarker: null,
      rituals: [{ id: 'r', versions: [] }],
    };
    const { id } = repo.create(sheet);
    expect(repo.get(id)!.data).toEqual(withVersion(sheet));
  });

  it('distingue lista vazia de lista ausente', () => {
    const { id } = repo.create({ name: 'A', skills: [] });
    const data = repo.get(id)!.data;
    expect(data.skills).toEqual([]);
    expect('pericias' in data).toBe(false);
  });

  it('ids iguais em fichas diferentes não colidem', () => {
    const a = repo.create(fullSheet());
    const b = repo.create(fullSheet());
    expect(repo.get(a.id)!.data).toEqual(repo.get(b.id)!.data);
  });

  it('atualiza tudo, sobe a revisão e usa o nome enviado pela API', () => {
    const { id } = repo.create(fullSheet());
    const next = { ...fullSheet(), weapons: [], hope: 5 };
    const updated = repo.update(id, next, { name: 'Novo nome' })!;
    expect(updated.revision).toBe(2);
    expect(updated.name).toBe('Novo nome');
    expect(updated.data).toEqual(withVersion({ ...next, name: 'Novo nome' }));
    expect(db.prepare('SELECT count(*) n FROM weapons WHERE character_id = ?').get(id)!.n).toBe(0);
  });

  it('recusa escrita com revisão desatualizada', () => {
    const { id } = repo.create(fullSheet());
    repo.update(id, fullSheet(), { expectedRevision: 1 });
    expect(() => repo.update(id, fullSheet(), { expectedRevision: 1 })).toThrow(RevisionConflictError);
    expect(repo.get(id)!.revision).toBe(2);
  });

  it('rejeita dados que não são objeto', () => {
    expect(() => repo.create([1, 2])).toThrow(InvalidCharacterDataError);
  });

  it('erro no meio da escrita não deixa a ficha pela metade', () => {
    const { id } = repo.create(fullSheet());
    const circular: Record<string, unknown> = { name: 'x' };
    circular.self = circular;
    expect(() => repo.update(id, circular)).toThrow();
    expect(repo.get(id)!.data).toEqual(withVersion(fullSheet()));
  });

  it('guarda histórico com intervalo mínimo e limite', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'));
    const { id } = repo.create(fullSheet());
    repo.update(id, { ...fullSheet(), hope: 1 });
    repo.update(id, { ...fullSheet(), hope: 2 }); // menos de 10 min depois: sem nova cópia
    expect(repo.listSnapshots(id)).toHaveLength(1);

    for (let i = 0; i < MAX_SNAPSHOTS + 5; i++) {
      vi.advanceTimersByTime(SNAPSHOT_MIN_INTERVAL_MS + 1);
      repo.update(id, { ...fullSheet(), hope: i });
    }
    expect(repo.listSnapshots(id)).toHaveLength(MAX_SNAPSHOTS);
  });

  it('apagar é recuperável pelo histórico', () => {
    const { id } = repo.create(fullSheet());
    expect(repo.delete(id)).toBe(true);
    expect(repo.get(id)).toBeNull();
    expect(repo.list()).toHaveLength(0);
    const [snap] = repo.listSnapshots(id);
    expect(snap.reason).toBe('delete');
    const restored = repo.restoreSnapshot(id, snap.id)!;
    expect(restored.data).toEqual(withVersion(fullSheet()));
    expect(repo.list()).toHaveLength(1);
  });

  it('lista fichas da mais recente para a mais antiga', () => {
    const a = repo.create({ name: 'A' }, { createdAt: '2026-01-01T00:00:00.000Z' });
    const b = repo.create({ name: 'B' }, { createdAt: '2026-02-01T00:00:00.000Z' });
    expect(repo.list().map((c) => c.id)).toEqual([b.id, a.id]);
  });

  it('migrações são idempotentes', async () => {
    const { runMigrations } = await import('./sqlite.js');
    expect(runMigrations(db)).toEqual([]);
  });

  it('registra a versão do formato da ficha', () => {
    const { id } = repo.create(fullSheet());
    expect(repo.get(id)!.schema_version).toBe(CHARACTER_SCHEMA_VERSION);
    const v2 = repo.create({ ...fullSheet(), schemaVersion: 2 });
    expect(repo.get(v2.id)!.schema_version).toBe(2);
  });
});
