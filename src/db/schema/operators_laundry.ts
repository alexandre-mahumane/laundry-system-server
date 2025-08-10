import {
  check,
  pgTable,
  primaryKey,
  serial,
  text,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { laundries } from './laundries';

import { sql } from 'drizzle-orm';

export const operatorsLaundries = pgTable('operators_laundries', {
  id: serial('id').primaryKey(),
  operatorId: uuid('operator_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .unique()
    .notNull(),
  laundryId: uuid('laundry_id')
    .references(() => laundries.id, { onDelete: 'cascade' })
    .notNull(),
});
