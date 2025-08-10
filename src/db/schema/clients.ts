import { pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const clients = pgTable('clients', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 15 }).notNull().unique(),
  email: varchar('email', { length: 155 }).unique(),
  laundryId: uuid('laundry_id').notNull(),
  operatorId: uuid('operator_id').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
