import { and, eq, ilike, InferSelectModel } from 'drizzle-orm';
import { UserDto } from '../../types/user.dto';
import { db } from '../../db/connection';
import { users } from '../../db/schemasPath';

export type User = InferSelectModel<typeof users>;

export class UsersRepository {
  async getAll(
    page: number = 1,
    limit: number = 10,
    status?: 'active' | 'inactive',
    username?: string,
  ) {
    try {
      const offset = (page - 1) * limit;

      const conditions = [];

      if (status) {
        conditions.push(eq(users.status, status));
      }

      if (username) {
        conditions.push(ilike(users.username, `%${username}%`));
      }

      return await db
        .select()
        .from(users)
        .where(conditions.length ? and(...conditions) : undefined)
        .limit(limit)
        .offset(offset);
    } catch (error) {
      console.error(error);
    }
  }

  async getById(id: string) {
    try {
      const result = await db.select().from(users).where(eq(users.id, id));
      return result[0] || null;
    } catch (error) {
      console.error(error);
    }
  }

  async getByPhone(phone: string, tx?: any) {
    try {
      const dbClient = tx || db;
      const result =
        (await dbClient.select().from(users).where(eq(users.phone, phone))) || null;

      return result[0] || null;
    } catch (error) {
      console.error(error);
      throw error;
    }
  }

  async getUserByEmail(email: string, tx?: any) {
    try {
      const dbClient = tx || db;
      const result = await dbClient.select().from(users).where(eq(users.email, email));
      return result[0] || null;
    } catch (error) {
      console.error(error);
      throw error;
    }
  }

  async create(dto: UserDto, tx?: any) {
    try {
      const dbClient = tx || db;
      const result = await dbClient.insert(users).values(dto).returning();

      return result[0];
    } catch (error) {
      console.error(error);
      throw error;
    }
  }

  async update(userId: string, dto: UserDto) {
    try {
      await db.update(users).set(dto).where(eq(users.id, userId));
    } catch (error) {
      console.error(error);
    }
  }

  async delete(userId: string) {
    try {
      await db.delete(users).where(eq(users.id, userId));
    } catch (error) {
      console.error(error);
    }
  }
}
