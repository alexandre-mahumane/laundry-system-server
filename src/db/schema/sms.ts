import { boolean, integer, numeric, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { laundries } from './laundries';
import { paymentMethodEnum } from './subscriptions';
import { users } from './users';

// Pacotes de SMS à venda. Os SMS do plano continuam a ser creditados na renovação;
// estes pacotes são a compra extra quando o saldo acaba.
export const smsPacks = pgTable('sms_packs', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  quantity: integer('quantity').notNull(),
  price: numeric('price', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Compra de um pacote pelo admin. O valor entra na mesma carteira dos SMS do plano.
export const smsPurchases = pgTable('sms_purchases', {
  id: uuid('id').defaultRandom().primaryKey(),
  adminId: uuid('admin_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  packId: uuid('pack_id')
    .references(() => smsPacks.id)
    .notNull(),
  quantity: integer('quantity').notNull(),
  amount: numeric('amount', { mode: 'number', precision: 10, scale: 2 }).notNull(),
  method: paymentMethodEnum('method').notNull(),
  reference: varchar('reference', { length: 100 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Carteira de SMS do admin (cliente do SaaS). Recebe os SMS do plano e os pacotes comprados.
// O admin distribui o saldo pelas lavandarias.
export const smsWalletCustomer = pgTable('sms_wallet_customer', {
  id: uuid('id').defaultRandom().primaryKey(),
  adminId: uuid('admin_id')
    .references(() => users.id)
    .unique()
    .notNull(),
  totalBalance: integer('total_balance').default(0).notNull(),
});

export const smsAllocation = pgTable('sms_allocation', {
  id: uuid('id').defaultRandom().primaryKey(),
  walletId: uuid('wallet_id')
    .references(() => smsWalletCustomer.id)
    .notNull(),
  companyId: uuid('company_id')
    .references(() => laundries.id)
    .unique()
    .notNull(),
  smsAllocated: integer('sms_allocated').default(0).notNull(),
  smsConsumed: integer('sms_consumed').default(0).notNull(),
});
