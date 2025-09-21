import {
  boolean,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const laundryStatus = pgEnum('laundry_status', ['active', 'inactive']);
export const laundries = pgTable('laundry', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 155 }),
  phone: varchar('phone', { length: 15 }).unique().notNull(),
  adminId: uuid('admin_id').notNull(),
  location: varchar('location', { length: 255 }).notNull(),
  hasBilling: boolean('has_billing').default(false),
  hasEmailService: boolean('has_email_service').default(false),
  hasSmSService: boolean('has_sms_service').default(false),
  isDeleted: boolean('is_deleted').default(false),
  status: laundryStatus('status').default('active'),

  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const laundryService = pgTable('laundry_service', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name').notNull(),
  price: numeric('price', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  laundryId: uuid('laundry_id')
    .notNull()
    .references(() => laundries.id),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const topServices = pgTable('top_services', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: varchar('date').notNull(),
  laundryId: uuid('laundry_id')
    .references(() => laundries.id)
    .notNull(),
  serviceId: uuid('service_id')
    .references(() => laundryService.id)
    .notNull(),
  totalServices: numeric('total_services', {
    mode: 'number',
  }).notNull(),
  name: varchar('name').notNull(),
  price: numeric('price', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  totalGain: numeric('total_gain', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  totalPaid: numeric('total_paid', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  totalNotPaid: numeric('total_not_paid', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
});

export const monthReport = pgTable('monthly_report', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: varchar('date').notNull(),
  laundryId: uuid('laundry_id')
    .references(() => laundries.id)
    .notNull(),
  totalGain: numeric('total_gain', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
  totalServices: numeric('total_services', {
    mode: 'number',
    precision: 10,
    scale: 2,
  }).notNull(),
});
