import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  dialect: 'postgresql',
  schema: './src/db/schemasPath.ts',
  dbCredentials: {
    url: `${process.env.DATABASE_URL}`,
  },
});
