import { and, asc, eq, ilike, inArray, ne, sql } from 'drizzle-orm';
import { db, DbClient } from '../../db/connection';
import { laundries, operatorsLaundries, users } from '../../db/schemasPath';
import { AuthUser } from '../../middleware/auth.middleware';
import { ConflictError, ForbiddenError } from '../../helpers/errors';
import { paginate } from '../../helpers/pagination';
import { access } from '../access/access.service';
import { SubscriptionService } from '../subscription/subscription.service';
import { LaundryInput } from './laundry.schemas';

const subscriptions = new SubscriptionService();

export class LaundryService {
  /** Lavandarias do utilizador autenticado, com nº de operadores. */
  async mine(auth: AuthUser) {
    const ids = await access.laundryIds(auth);
    if (ids === null) throw new ForbiddenError('Use a listagem geral de lavandarias.');
    if (ids.length === 0) return [];

    return db
      .select({
        ...this.publicColumns(),
        operators: sql<number>`(SELECT COUNT(*)::int FROM operators_laundries ol WHERE ol.laundry_id = "laundry"."id")`,
      })
      .from(laundries)
      .where(inArray(laundries.id, ids))
      .orderBy(asc(laundries.createdAt));
  }

  async listAll(page: number, limit: number, search?: string) {
    const where = and(eq(laundries.isDeleted, false), search ? ilike(laundries.name, `%${search}%`) : undefined);
    const rows = await db
      .select({ ...this.publicColumns(), adminName: users.username, adminEmail: users.email })
      .from(laundries)
      .innerJoin(users, eq(users.id, laundries.adminId))
      .where(where)
      .orderBy(asc(laundries.name))
      .limit(limit)
      .offset((page - 1) * limit);
    const [{ total }] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(laundries).where(where);
    return paginate(rows, total, page, limit);
  }

  async create(adminId: string, input: LaundryInput, client: DbClient = db) {
    await this.assertUnique(adminId, input, undefined, client);
    const [created] = await client.insert(laundries).values({ ...input, adminId }).returning();
    return created;
  }

  async createForAdmin(auth: AuthUser, input: LaundryInput) {
    await subscriptions.assertWithinLimit(auth.id, 'laundries');
    return this.create(auth.id, input);
  }

  async update(auth: AuthUser, laundryId: string, input: Partial<LaundryInput>) {
    const laundry = await access.laundry(auth, laundryId);
    await this.assertUnique(laundry.adminId, input, laundry.id);
    const [updated] = await db
      .update(laundries)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(laundries.id, laundryId))
      .returning();
    return updated;
  }

  async remove(auth: AuthUser, laundryId: string) {
    await access.laundry(auth, laundryId);
    await db.transaction(async (tx) => {
      await tx.update(laundries).set({ isDeleted: true, status: 'inactive', updatedAt: new Date() }).where(eq(laundries.id, laundryId));
      // Operadores desta lavandaria são desativados (deixam de poder entrar) e desassociados
      const linked = await tx
        .delete(operatorsLaundries)
        .where(eq(operatorsLaundries.laundryId, laundryId))
        .returning({ operatorId: operatorsLaundries.operatorId });
      if (linked.length > 0) {
        await tx.update(users).set({ status: 'inactive' }).where(inArray(users.id, linked.map((l) => l.operatorId)));
      }
    });
  }

  private async assertUnique(adminId: string, input: Partial<LaundryInput>, exceptId?: string, client: DbClient = db) {
    if (input.phone) {
      const [taken] = await client
        .select({ id: laundries.id })
        .from(laundries)
        .where(and(eq(laundries.phone, input.phone), exceptId ? ne(laundries.id, exceptId) : undefined));
      if (taken) throw new ConflictError('Já existe uma lavandaria com este número de telefone.');
    }
    if (input.name) {
      const [taken] = await client
        .select({ id: laundries.id })
        .from(laundries)
        .where(
          and(
            eq(laundries.adminId, adminId),
            eq(laundries.isDeleted, false),
            sql`LOWER(${laundries.name}) = LOWER(${input.name})`,
            exceptId ? ne(laundries.id, exceptId) : undefined,
          ),
        );
      if (taken) throw new ConflictError('Já tem uma lavandaria com este nome.');
    }
  }

  private publicColumns() {
    return {
      id: laundries.id,
      name: laundries.name,
      email: laundries.email,
      phone: laundries.phone,
      location: laundries.location,
      adminId: laundries.adminId,
      status: laundries.status,
      hasBilling: laundries.hasBilling,
      hasEmailService: laundries.hasEmailService,
      hasSmSService: laundries.hasSmSService,
      nuit: laundries.nuit,
      vatRate: laundries.vatRate,
      createdAt: laundries.createdAt,
    };
  }
}
