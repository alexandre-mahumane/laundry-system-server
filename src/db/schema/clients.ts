import { index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { laundries } from './laundries';

export const clients = pgTable(
  'clients',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    // Guardado normalizado: só dígitos, sem o indicativo 258 (ex: 841234567)
    phone: varchar('phone', { length: 15 }).notNull(),
    email: varchar('email', { length: 155 }),
    nuit: varchar('nuit', { length: 20 }),
    laundryId: uuid('laundry_id')
      .notNull()
      .references(() => laundries.id),
    operatorId: uuid('operator_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('clients_laundry_phone_idx').on(t.laundryId, t.phone)],
);
