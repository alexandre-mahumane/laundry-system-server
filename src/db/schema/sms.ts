import { integer, pgTable, uuid } from 'drizzle-orm/pg-core';
import { laundries } from './laundries';
import { users } from './users';

// Carteira de SMS do admin (cliente do SaaS). O staff carrega saldo,
// o admin distribui pelas lavandarias.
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
