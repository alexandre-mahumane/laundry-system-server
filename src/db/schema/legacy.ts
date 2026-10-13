// Tabelas antigas de relatórios pré-calculados. Já não são usadas: os relatórios
// são agora calculados em tempo real a partir dos pedidos. Mantidas apenas para
// não perder os dados existentes; podem ser removidas numa migração futura.
import { numeric, pgTable, serial, uuid, varchar } from 'drizzle-orm/pg-core';
import { laundries, laundryService } from './laundries';
import { clients } from './clients';

export const topMonthlyClients = pgTable('top_monthly_clients', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: varchar('date').notNull(),
  laundryId: uuid('laundry_id').references(() => laundries.id).notNull(),
  clientId: uuid('client_id').references(() => clients.id).notNull(),
  totalServices: numeric('total_service', { mode: 'number' }).notNull(),
  name: varchar('name').notNull(),
  phone: varchar('phone').notNull(),
  totalSpent: numeric('total_spent', { mode: 'number' }).notNull(),
});

export const topServices = pgTable('top_services', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: varchar('date').notNull(),
  laundryId: uuid('laundry_id').references(() => laundries.id).notNull(),
  serviceId: uuid('service_id').references(() => laundryService.id).notNull(),
  totalServices: numeric('total_services', { mode: 'number' }).notNull(),
  name: varchar('name').notNull(),
  price: numeric('price', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  totalGain: numeric('total_gain', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  totalPaid: numeric('total_paid', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  totalNotPaid: numeric('total_not_paid', { mode: 'number', precision: 10, scale: 2 }).notNull(),
});

export const monthReport = pgTable('monthly_report', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: varchar('date').notNull(),
  laundryId: uuid('laundry_id').references(() => laundries.id).notNull(),
  totalGain: numeric('total_gain', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  totalServices: numeric('total_services', { mode: 'number', precision: 10, scale: 2 }).notNull(),
});

export const ordersDailyHistoric = pgTable('orders_daily_historic', {
  id: serial('id').primaryKey(),
  date: varchar('date').notNull(),
  totalServices: numeric('total_service', { mode: 'number' }).notNull(),
  totalGain: numeric('total_gain', { mode: 'number' }).notNull(),
  laundryId: uuid('laundry_id').references(() => laundries.id).notNull(),
});

export const addons = pgTable('addons', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name').unique().notNull(),
  price: numeric('price', { mode: 'number', precision: 10, scale: 2 }).notNull(),
});
