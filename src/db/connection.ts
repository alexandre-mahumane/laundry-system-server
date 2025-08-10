import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

import * as schema from '../db/schemasPath';

const pool = new Pool({
  connectionString: 'postgresql://user:krawkpp1@localhost:5432/laundry',
});

export const db = drizzle(pool, { schema });
