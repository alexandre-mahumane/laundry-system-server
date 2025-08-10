import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  dialect: 'postgresql',
  schema: './src/db/schema/*.ts',
  dbCredentials: {
    url: 'postgresql://user:krawkpp1@localhost:5432/laundry',
  },
});
