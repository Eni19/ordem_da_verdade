/**
 * Importa fichas antigas para o SQLite.
 *
 *   pnpm db:import --turso                    # copia todas as fichas do Turso (usa TURSO_* do .env)
 *   pnpm db:import --json fichas/ ficha.json  # arquivos exportados pelo botão JSON (pasta ou arquivos)
 *   pnpm db:import --turso --overwrite        # substitui fichas que já existem com o mesmo id
 *
 * Fichas do Turso mantêm id, nome e datas. Fichas de JSON ganham id novo.
 * Os dados são gravados como estão; a conversão de formatos antigos continua
 * sendo feita pelo cliente ao abrir a ficha.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDatabase, getRepository } from '../server/db.js';
import { resolveDatabasePath } from '../server/storage/sqlite.js';

const args = process.argv.slice(2);
const overwrite = args.includes('--overwrite');

/** Turso gravava datetime('now') = "YYYY-MM-DD HH:MM:SS" em UTC. */
export function toIsoTimestamp(value: unknown): string | undefined {
  if (typeof value !== 'string' || value === '') return undefined;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

const stats = { imported: 0, replaced: 0, skipped: 0, failed: 0 };

function importOne(source: string, data: unknown, meta: { id?: string; name?: string; createdAt?: string; updatedAt?: string }) {
  const repo = getRepository();
  try {
    if (meta.id && repo.exists(meta.id)) {
      if (!overwrite) {
        stats.skipped++;
        console.log(`  = ${source}: já existe (use --overwrite para substituir)`);
        return;
      }
      const current = repo.get(meta.id);
      if (current) {
        repo.update(meta.id, data, { name: meta.name, reason: 'import', forceSnapshot: true });
        stats.replaced++;
        console.log(`  ~ ${source}: substituída`);
        return;
      }
      console.log(`  ! ${source}: id existe como ficha apagada; importando com id novo`);
      meta = { ...meta, id: undefined };
    }
    const created = repo.create(data, { name: meta.name, id: meta.id, createdAt: meta.createdAt, updatedAt: meta.updatedAt });
    stats.imported++;
    console.log(`  + ${source}: "${created.name}" (${created.id})`);
  } catch (err) {
    stats.failed++;
    console.error(`  x ${source}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function importFromTurso() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) throw new Error('Defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN no .env para importar do Turso.');
  const { createClient } = await import('@libsql/client');
  const client = createClient({ url, authToken });
  const result = await client.execute('SELECT id, name, data, created_at, updated_at FROM characters');
  console.log(`Turso: ${result.rows.length} ficha(s) encontradas`);
  for (const row of result.rows) {
    const id = String(row.id);
    let data: unknown;
    try {
      data = JSON.parse(String(row.data));
    } catch {
      stats.failed++;
      console.error(`  x turso:${id}: campo data não é JSON válido`);
      continue;
    }
    importOne(`turso:${id}`, data, {
      id,
      name: row.name == null ? undefined : String(row.name),
      createdAt: toIsoTimestamp(row.created_at),
      updatedAt: toIsoTimestamp(row.updated_at),
    });
  }
  client.close();
}

function collectJsonFiles(targets: string[]): string[] {
  return targets.flatMap((target) => {
    const stat = fs.statSync(target);
    if (!stat.isDirectory()) return [target];
    return fs
      .readdirSync(target)
      .filter((f) => f.toLowerCase().endsWith('.json'))
      .map((f) => path.join(target, f));
  });
}

function importFromJson(targets: string[]) {
  const files = collectJsonFiles(targets);
  console.log(`JSON: ${files.length} arquivo(s)`);
  for (const file of files) {
    let data: unknown;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      stats.failed++;
      console.error(`  x ${file}: não é JSON válido`);
      continue;
    }
    importOne(file, data, {});
  }
}

async function main() {
  const jsonIndex = args.indexOf('--json');
  const useTurso = args.includes('--turso');
  const jsonTargets = jsonIndex >= 0 ? args.slice(jsonIndex + 1).filter((a) => !a.startsWith('--')) : [];
  if (!useTurso && jsonTargets.length === 0) {
    console.log('Uso: pnpm db:import --turso | --json <arquivo-ou-pasta...> [--overwrite]');
    process.exit(1);
  }
  console.log(`Banco de destino: ${resolveDatabasePath()}`);
  if (useTurso) await importFromTurso();
  if (jsonTargets.length > 0) importFromJson(jsonTargets);
  closeDatabase();
  console.log(
    `\nImportadas: ${stats.imported} · substituídas: ${stats.replaced} · ignoradas: ${stats.skipped} · falhas: ${stats.failed}`
  );
  if (stats.failed > 0) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
