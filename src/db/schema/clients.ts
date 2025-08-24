import {
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { laundries } from './laundries';

export const clients = pgTable('clients', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 15 }).notNull().unique(),
  email: varchar('email', { length: 155 }).unique(),
  laundryId: uuid('laundry_id').notNull(),
  operatorId: uuid('operator_id').notNull(),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow(),
});

export const topMonthlyClients = pgTable('top_monthly_clients', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: varchar('date').notNull(),
  laundryId: uuid('laundry_id')
    .references(() => laundries.id)
    .notNull(),
  clientId: uuid('client_id')
    .references(() => clients.id)
    .notNull(),
  totalServices: numeric('total_service', {
    mode: 'number',
  }).notNull(),
  name: varchar('name').notNull(),
  phone: varchar('phone').notNull(),
  totalSpent: numeric('total_spent', {
    mode: 'number',
  }).notNull(),
});
