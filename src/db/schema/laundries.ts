import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './users';

export const laundryStatus = pgEnum('laundry_status', ['active', 'inactive']);

export const laundries = pgTable('laundry', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 155 }),
  phone: varchar('phone', { length: 15 }).unique().notNull(),
  adminId: uuid('admin_id')
    .notNull()
    .references(() => users.id),
  location: varchar('location', { length: 255 }).notNull(),
  hasBilling: boolean('has_billing').default(false).notNull(),
  hasEmailService: boolean('has_email_service').default(false).notNull(),
  hasSmSService: boolean('has_sms_service').default(false).notNull(),
  isDeleted: boolean('is_deleted').default(false).notNull(),
  status: laundryStatus('status').default('active').notNull(),
  // Contador usado para gerar números de pedido sequenciais (PED-1000, PED-1001, ...)
  orderSeq: integer('order_seq').default(999).notNull(),
  // Faturação
  nuit: varchar('nuit', { length: 20 }),
  // Taxa de IVA em % (preços já incluem IVA). 0 = isento.
  vatRate: numeric('vat_rate', { mode: 'number', precision: 5, scale: 2 }).default(16).notNull(),
  invoiceSeq: integer('invoice_seq').default(0).notNull(),
  invoiceYear: integer('invoice_year'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const laundryService = pgTable(
  'laundry_service',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name').notNull(),
    price: numeric('price', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    laundryId: uuid('laundry_id')
      .notNull()
      .references(() => laundries.id),
    description: text('description'),
    // Serviços já usados em pedidos não podem ser apagados; ficam inativos.
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('laundry_service_laundry_idx').on(t.laundryId)],
);
