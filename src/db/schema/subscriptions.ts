import {
  boolean,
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

export const subscriptionStatusEnum = pgEnum('subscription_status', [
  'trial',
  'active',
  'expired',
  'cancelled',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'mpesa',
  'emola',
  'mkesh',
  'bank_transfer',
  'cash',
  'other',
]);

export const subscriptionPlans = pgTable('subscription_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).unique().notNull(),
  description: text('description'),
  // Preço mensal em Meticais (MZN)
  monthlyPrice: numeric('monthly_price', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  maxLaundries: integer('max_laundries').notNull(),
  maxOperators: integer('max_operators').notNull(),
  // SMS oferecidos por cada mês pago (creditados na carteira)
  smsPerMonth: integer('sms_per_month').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Uma subscrição por admin (estado atual). O histórico fica em subscription_payments.
export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  adminId: uuid('admin_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .unique()
    .notNull(),
  planId: uuid('plan_id')
    .references(() => subscriptionPlans.id)
    .notNull(),
  status: subscriptionStatusEnum('status').default('trial').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  // Último aviso de expiração enviado (para não repetir SMS)
  lastReminderAt: timestamp('last_reminder_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptionPayments = pgTable('subscription_payments', {
  id: uuid('id').defaultRandom().primaryKey(),
  subscriptionId: uuid('subscription_id')
    .references(() => subscriptions.id, { onDelete: 'cascade' })
    .notNull(),
  planId: uuid('plan_id')
    .references(() => subscriptionPlans.id)
    .notNull(),
  // Nº do recibo emitido ao cliente (REC-2026-0001)
  receiptNumber: varchar('receipt_number', { length: 30 }).unique(),
  // Nº da fatura emitida ao cliente (FT-2026-0001) e taxa de IVA aplicada (preço com IVA incluído)
  invoiceNumber: varchar('invoice_number', { length: 30 }).unique(),
  vatRate: numeric('vat_rate', { mode: 'number', precision: 5, scale: 2 }).default(0).notNull(),
  amount: numeric('amount', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  months: integer('months').notNull(),
  method: paymentMethodEnum('method').notNull(),
  reference: varchar('reference', { length: 100 }),
  notes: text('notes'),
  periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
  periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Cotações emitidas antes do pagamento (COT-2026-0001). Não alteram a subscrição.
export const subscriptionQuotes = pgTable('subscription_quotes', {
  id: uuid('id').defaultRandom().primaryKey(),
  number: varchar('number', { length: 30 }).unique().notNull(),
  adminId: uuid('admin_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  planId: uuid('plan_id')
    .references(() => subscriptionPlans.id)
    .notNull(),
  months: integer('months').notNull(),
  amount: numeric('amount', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  vatRate: numeric('vat_rate', { mode: 'number', precision: 5, scale: 2 }).default(0).notNull(),
  validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
  notes: text('notes'),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
