import {
  index,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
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
export const paymentStatus = pgEnum('payment_status', ['not_paid', 'paid']);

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
