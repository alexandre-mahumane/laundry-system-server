import { pgEnum, pgTable, text, uuid, varchar } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['admin', 'operator', 'staff']);
export const userStatus = pgEnum('user_status', ['active', 'inactive']);
export const adminTypeEnum = pgEnum('admin_type', ['single', 'multi', 'none']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: varchar('username', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  phone: varchar('phone', { length: 15 }).notNull().unique(),
  password: text('password').notNull(),
  status: userStatus('status').default('active'),
  adminType: adminTypeEnum('admin_type').default('none'),
  role: userRoleEnum('role').notNull(),
});
