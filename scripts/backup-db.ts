/**
 * Cópia consistente do banco (funciona com o servidor rodando).
 *
 *   pnpm db:backup              # data/backups/ordem_da_verdade-<data>.db
 *   pnpm db:backup caminho.db   # destino escolhido
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { openDatabase, resolveDatabasePath } from '../server/storage/sqlite.js';

const source = resolveDatabasePath();
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = process.argv[2] ?? path.join(path.dirname(source), 'backups', `ordem_da_verdade-${stamp}.db`);

if (fs.existsSync(target)) {
  console.error(`Destino já existe: ${target}`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });

const db = openDatabase(source);
db.prepare('VACUUM INTO ?').run(target);
db.close();
console.log(`Backup criado: ${target}`);
