import { db } from './src/db/connection';
import { users } from './src/db/schemasPath';
import { Pool } from 'pg';

const UserSeed = async () => {
  try {
    return await db.insert(users).values({
      username: 'admin',
      email: 'admin@example.com',
      password: '$2a$10$EK6.kBrmFQtxoWxqd24kHO1H41hXnZ89UCnQUkwnklA3H08SF26T.',
      phone: '1234567890',
      status: 'active',
      adminType: 'none',
      role: 'staff',
    });
  } finally {
    process.exit(0);
  }
};

UserSeed();
