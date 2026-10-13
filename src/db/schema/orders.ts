import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { clients } from './clients';
import { laundries, laundryService } from './laundries';
import { users } from './users';

export const orderStatusEnum = pgEnum('order_status', [
  'in_processing',
  'ready',
  'delivered',
  'cancelled',
]);
export const paymentStatus = pgEnum('payment_status', ['not_paid', 'partial', 'paid']);
export const orderPaymentMethodEnum = pgEnum('order_payment_method', [
  'cash',
  'mpesa',
  'emola',
  'mkesh',
  'card',
  'bank_transfer',
  'other',
]);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: varchar('order_number').notNull(),
    clientId: uuid('client_id')
      .references(() => clients.id)
      .notNull(),
    laundryId: uuid('laundry_id')
      .references(() => laundries.id)
      .notNull(),
    operatorId: uuid('operator_id')
      .references(() => users.id)
      .notNull(),
    status: orderStatusEnum('status').default('in_processing').notNull(),
    description: varchar('description'),
    // Valor total do pedido = soma de order_service.total
    value: numeric('value', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    paymentStatus: paymentStatus('payment_status').default('not_paid').notNull(),
    // Soma dos pagamentos válidos (order_payments); mantida em transação
    paidAmount: numeric('paid_amount', { mode: 'number', precision: 10, scale: 2 }).default(0).notNull(),
    // Data prometida ao cliente
    dueDate: timestamp('due_date', { withTimezone: true }),
    pieceCount: integer('piece_count'),
    damageNotes: text('damage_notes'),
    orderDate: timestamp('order_date', { withTimezone: true }).defaultNow().notNull(),
    // Datas usadas nos relatórios: receita conta na data do pagamento, não do pedido.
    paidAt: timestamp('paid_at', { withTimezone: true }),
    readyAt: timestamp('ready_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('orders_laundry_date_idx').on(t.laundryId, t.orderDate),
    index('orders_laundry_paid_idx').on(t.laundryId, t.paidAt),
    index('orders_client_idx').on(t.clientId),
  ],
);

export const orderService = pgTable(
  'order_service',
  {
    id: serial('id').primaryKey(),
    orderId: uuid('order_id')
      .references(() => orders.id)
      .notNull(),
    serviceId: uuid('service_id')
      .references(() => laundryService.id)
      .notNull(),
    quantity: numeric('quantity', { mode: 'number' }).notNull(),
    // Preço unitário
    price: numeric('price', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    // quantidade x preço unitário
    total: numeric('total', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('order_service_order_idx').on(t.orderId)],
);

export const orderPayments = pgTable(
  'order_payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .references(() => orders.id)
      .notNull(),
    laundryId: uuid('laundry_id')
      .references(() => laundries.id)
      .notNull(),
    amount: numeric('amount', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    method: orderPaymentMethodEnum('method').notNull(),
    reference: varchar('reference', { length: 100 }),
    receivedBy: uuid('received_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    // Pagamentos anulados não contam, mas ficam registados
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    voidedBy: uuid('voided_by').references(() => users.id),
  },
  (t) => [index('order_payments_order_idx').on(t.orderId), index('order_payments_laundry_date_idx').on(t.laundryId, t.createdAt)],
);

/** Histórico de tudo o que acontece a um pedido (auditoria). */
export const orderEvents = pgTable(
  'order_events',
  {
    id: serial('id').primaryKey(),
    orderId: uuid('order_id')
      .references(() => orders.id)
      .notNull(),
    userId: uuid('user_id').references(() => users.id),
    type: varchar('type', { length: 40 }).notNull(),
    details: jsonb('details'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('order_events_order_idx').on(t.orderId)],
);

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    laundryId: uuid('laundry_id')
      .references(() => laundries.id)
      .notNull(),
    orderId: uuid('order_id')
      .references(() => orders.id)
      .unique()
      .notNull(),
    number: varchar('number', { length: 30 }).notNull(),
    clientName: varchar('client_name', { length: 100 }).notNull(),
    clientNuit: varchar('client_nuit', { length: 20 }),
    clientPhone: varchar('client_phone', { length: 15 }),
    vatRate: numeric('vat_rate', { mode: 'number', precision: 5, scale: 2 }).notNull(),
    subtotal: numeric('subtotal', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    vat: numeric('vat', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    total: numeric('total', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    issuedBy: uuid('issued_by').references(() => users.id),
    issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('invoices_laundry_number_idx').on(t.laundryId, t.number)],
);

export const expenseCategoryEnum = pgEnum('expense_category', [
  'detergents',
  'water',
  'electricity',
  'rent',
  'salaries',
  'maintenance',
  'transport',
  'other',
]);

export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    laundryId: uuid('laundry_id')
      .references(() => laundries.id)
      .notNull(),
    category: expenseCategoryEnum('category').notNull(),
    amount: numeric('amount', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    description: varchar('description', { length: 255 }),
    // Despesa paga com dinheiro da gaveta (entra no fecho de caixa)
    paidFromCash: boolean('paid_from_cash').default(false).notNull(),
    expenseDate: date('expense_date').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('expenses_laundry_date_idx').on(t.laundryId, t.expenseDate)],
);

export const cashClosings = pgTable(
  'cash_closings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    laundryId: uuid('laundry_id')
      .references(() => laundries.id)
      .notNull(),
    closingDate: date('closing_date').notNull(),
    expectedCash: numeric('expected_cash', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    countedCash: numeric('counted_cash', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    difference: numeric('difference', { mode: 'number', precision: 10, scale: 2 }).notNull(),
    notes: text('notes'),
    closedBy: uuid('closed_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('cash_closings_laundry_date_idx').on(t.laundryId, t.closingDate)],
);
