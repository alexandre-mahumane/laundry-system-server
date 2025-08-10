import { numeric, pgTable, uuid, varchar } from 'drizzle-orm/pg-core';

export const addons = pgTable('addons', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name').unique().notNull(),
  price: numeric('price', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
});
