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
  ): Promise<User[]> {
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
  }

  async getById(id: string): Promise<User | null> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0] || null;
  }

  async getByPhone(phone: string): Promise<User | null> {
    const result =
      (await db.select().from(users).where(eq(users.phone, phone))) || null;

    return result[0] || null;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result[0] || null;
  }

  async create(dto: UserDto): Promise<User> {
    const result = await db.insert(users).values(dto).returning();

    return result[0];
  }

  async update(userId: string, dto: UserDto) {
    await db.update(users).set(dto).where(eq(users.id, userId));
  }

  async delete(userId: string) {
    await db.delete(users).where(eq(users.id, userId));
  }
}
