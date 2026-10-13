import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { readFileSync } from 'fs';
import path from 'path';
import { closeDb, db } from '../db/connection';

const migrationsFolder = path.resolve(__dirname, '../../drizzle');
// Última migração que já estava aplicada nas BDs geridas com "drizzle-kit push"
const BASELINE_TAG = '0014_sturdy_gorilla_man';

/**
 * Se a BD foi criada com "drizzle-kit push" (sem tabela de controlo de migrações),
 * marca as migrações antigas como aplicadas para que só as novas corram.
 */
async function baselineIfNeeded() {
  const { rows } = await db.execute(sql`
    SELECT
      to_regclass('public.users') IS NOT NULL AS has_tables,
      to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS has_journal
  `);
  const { has_tables, has_journal } = rows[0] as { has_tables: boolean; has_journal: boolean };
  if (!has_tables || has_journal) return;

  const journal = JSON.parse(readFileSync(path.join(migrationsFolder, 'meta/_journal.json'), 'utf8'));
  const baseline = journal.entries.find((entry: { tag: string }) => entry.tag === BASELINE_TAG);

  console.info(`BD existente sem histórico de migrações: a marcar até ${BASELINE_TAG} como aplicada.`);
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS drizzle`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`);
  await db.execute(sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('baseline', ${baseline.when})`);
}

async function main() {
  await baselineIfNeeded();
  await migrate(db, { migrationsFolder });
  console.info('Migrações aplicadas.');
}

main()
  .catch((error) => {
    console.error('Falha nas migrações:', error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
