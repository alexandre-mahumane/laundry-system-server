import 'dotenv/config';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

import * as schema from '../db/schemasPath';
console.log('Database URL:', process.env.DATABASE_URL);
const pool = new Pool({
  connectionString: `${process.env.DATABASE_URL}`,
});

export const db = drizzle(pool, { schema });
