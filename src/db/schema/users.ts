import { integer, pgEnum, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

// staff = super admin da plataforma (dono do SaaS)
export const userRoleEnum = pgEnum('user_role', ['admin', 'operator', 'staff']);
export const userStatus = pgEnum('user_status', ['active', 'inactive']);
export const adminTypeEnum = pgEnum('admin_type', ['single', 'multi', 'none']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: varchar('username', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  phone: varchar('phone', { length: 15 }).notNull().unique(),
  password: text('password').notNull(),
  status: userStatus('status').default('active').notNull(),
  adminType: adminTypeEnum('admin_type').default('none').notNull(),
  role: userRoleEnum('role').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  // Tokens emitidos antes desta data deixam de ser válidos (mudança/recuperação de senha)
  passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
});

export const passwordResets = pgTable('password_resets', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').default(0).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
