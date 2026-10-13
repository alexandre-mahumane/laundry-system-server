import { Pool } from 'pg';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { env } from '../config/env';
import * as schema from './schemasPath';

const pool = new Pool({ connectionString: env.DATABASE_URL, max: env.DB_POOL_MAX });

pool.on('error', (error) => {
  console.error('[db] erro inesperado no pool:', error.message);
});

export const db = drizzle(pool, { schema });

export type Database = NodePgDatabase<typeof schema>;
// Tipo aceite pelos repositórios: a ligação normal ou uma transação.
export type DbClient = Database | Parameters<Parameters<Database['transaction']>[0]>[0];

export const closeDb = () => pool.end();
