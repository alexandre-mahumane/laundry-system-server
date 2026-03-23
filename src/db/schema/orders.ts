import {
  date,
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
]);
export const paymentStatus = pgEnum('payment_status', ['not_paid', 'paid']);
export const orders = pgTable('orders', {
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
  status: orderStatusEnum('status').default('in_processing'),
  description: varchar('description'),
  value: numeric('value', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  paymentStatus: paymentStatus('payment_status').default('not_paid'),
  orderDate: timestamp('order_date').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const orderService = pgTable('order_service', {
  id: serial('id').primaryKey(),
  orderId: uuid('order_id')
    .references(() => orders.id)
    .notNull(),
  serviceId: uuid('service_id')
    .references(() => laundryService.id)
    .notNull(),
  quantity: numeric('quantity', {
    mode: 'number',
  }).notNull(),
  price: numeric('price', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  description: text('description'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow(),
});

export const ordersDailyHistoric = pgTable('orders_daily_historic', {
  id: serial('id').primaryKey(),
  date: varchar('date').notNull(),
  totalServices: numeric('total_service', {
    mode: 'number',
  }).notNull(),
  totalGain: numeric('total_gain', {
    mode: 'number',
  }).notNull(),
  laundryId: uuid('laundry_id')
    .references(() => laundries.id)
    .notNull(),
});
