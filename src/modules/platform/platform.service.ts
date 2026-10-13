import bcrypt from 'bcrypt';
import { and, desc, eq, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import {
  laundries,
  orders,
  smsWalletCustomer,
  subscriptionPayments,
  subscriptionPlans,
  subscriptions,
  users,
} from '../../db/schemasPath';
import { env } from '../../config/env';
import { BadRequestError, ConflictError, NotFoundError } from '../../helpers/errors';
import { paginate } from '../../helpers/pagination';
import { LaundryService } from '../laundry/laundry.service';
import { SubscriptionService } from '../subscription/subscription.service';
import { createTenantSchema, listTenantsSchema, planSchema, updateTenantSchema } from './platform.schemas';

const laundryService = new LaundryService();
const subscriptionService = new SubscriptionService();

const GRACE = sql.raw(`interval '${env.SUBSCRIPTION_GRACE_DAYS} days'`);

/** Estado efetivo calculado em SQL (igual a SubscriptionService.computeState). */
const effectiveStatus = sql<string>`CASE
  WHEN ${subscriptions.id} IS NULL THEN 'none'
  WHEN ${subscriptions.status} = 'cancelled' THEN 'cancelled'
  WHEN now() < ${subscriptions.expiresAt} THEN ${subscriptions.status}::text
  WHEN now() < ${subscriptions.expiresAt} + ${GRACE} THEN 'grace'
  ELSE 'expired' END`;

export class PlatformService {
  async overview() {
    const [tenants] = await db
      .select({
        total: sql<number>`COUNT(*)::int`,
        trial: sql<number>`COUNT(*) FILTER (WHERE ${effectiveStatus} = 'trial')::int`,
        active: sql<number>`COUNT(*) FILTER (WHERE ${effectiveStatus} = 'active')::int`,
        grace: sql<number>`COUNT(*) FILTER (WHERE ${effectiveStatus} = 'grace')::int`,
        expired: sql<number>`COUNT(*) FILTER (WHERE ${effectiveStatus} IN ('expired', 'none'))::int`,
        cancelled: sql<number>`COUNT(*) FILTER (WHERE ${effectiveStatus} = 'cancelled')::int`,
        expiringIn7Days: sql<number>`COUNT(*) FILTER (WHERE ${subscriptions.status} <> 'cancelled' AND ${subscriptions.expiresAt} BETWEEN now() AND now() + interval '7 days')::int`,
        newThisMonth: sql<number>`COUNT(*) FILTER (WHERE ${users.createdAt} >= date_trunc('month', now() AT TIME ZONE 'Africa/Maputo') AT TIME ZONE 'Africa/Maputo')::int`,
        // Receita recorrente mensal: preço mensal dos planos pagos e válidos
        mrr: sql<number>`COALESCE(SUM(${subscriptionPlans.monthlyPrice}) FILTER (WHERE ${effectiveStatus} IN ('active', 'grace')), 0)::float`,
      })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.adminId, users.id))
      .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptions.planId))
      .where(eq(users.role, 'admin'));

    const [payments] = await db
      .select({
        thisMonth: sql<number>`COALESCE(SUM(${subscriptionPayments.amount}) FILTER (WHERE ${subscriptionPayments.createdAt} >= date_trunc('month', now() AT TIME ZONE 'Africa/Maputo') AT TIME ZONE 'Africa/Maputo'), 0)::float`,
        lastMonth: sql<number>`COALESCE(SUM(${subscriptionPayments.amount}) FILTER (WHERE ${subscriptionPayments.createdAt} >= (date_trunc('month', now() AT TIME ZONE 'Africa/Maputo') - interval '1 month') AT TIME ZONE 'Africa/Maputo' AND ${subscriptionPayments.createdAt} < date_trunc('month', now() AT TIME ZONE 'Africa/Maputo') AT TIME ZONE 'Africa/Maputo'), 0)::float`,
        total: sql<number>`COALESCE(SUM(${subscriptionPayments.amount}), 0)::float`,
      })
      .from(subscriptionPayments);

    const [usage] = await db
      .select({
        laundries: sql<number>`(SELECT COUNT(*)::int FROM laundry l WHERE l.is_deleted = false)`,
        ordersThisMonth: sql<number>`COUNT(*)::int`,
      })
      .from(orders)
      .where(sql`${orders.orderDate} >= date_trunc('month', now() AT TIME ZONE 'Africa/Maputo') AT TIME ZONE 'Africa/Maputo'`);

    const recentPayments = await this.listPayments(10);
    const expiringSoon = await this.listTenants({ page: 1, limit: 10, status: undefined }, true);

    return { tenants, payments, usage, recentPayments, expiringSoon: expiringSoon.data };
  }

  async listTenants(filters: z.infer<typeof listTenantsSchema>, onlyExpiringSoon = false) {
    const conditions = [eq(users.role, 'admin')];
    if (filters.search) {
      const term = `%${filters.search}%`;
      conditions.push(
        or(
          sql`${users.username} ILIKE ${term}`,
          sql`${users.email} ILIKE ${term}`,
          sql`${users.phone} ILIKE ${term}`,
          sql`EXISTS (SELECT 1 FROM laundry l WHERE l.admin_id = "users"."id" AND l.name ILIKE ${term})`,
        )!,
      );
    }
    if (filters.status) {
      conditions.push(filters.status === 'expired' ? sql`${effectiveStatus} IN ('expired', 'none')` : sql`${effectiveStatus} = ${filters.status}`);
    }
    if (onlyExpiringSoon) {
      conditions.push(sql`${subscriptions.status} <> 'cancelled' AND ${subscriptions.expiresAt} < now() + interval '7 days'`);
    }
    const where = and(...conditions);

    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        phone: users.phone,
        status: users.status,
        adminType: users.adminType,
        createdAt: users.createdAt,
        subscription: {
          status: effectiveStatus,
          expiresAt: subscriptions.expiresAt,
          planId: subscriptionPlans.id,
          planName: subscriptionPlans.name,
          monthlyPrice: subscriptionPlans.monthlyPrice,
        },
        laundries: sql<number>`(SELECT COUNT(*)::int FROM laundry l WHERE l.admin_id = "users"."id" AND l.is_deleted = false)`,
        laundryNames: sql<string[]>`COALESCE((SELECT array_agg(l.name ORDER BY l.name) FROM laundry l WHERE l.admin_id = "users"."id" AND l.is_deleted = false), '{}')`,
        lastOrderAt: sql<string | null>`to_char((SELECT MAX(o.order_date) FROM orders o JOIN laundry l ON l.id = o.laundry_id WHERE l.admin_id = "users"."id") AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
      })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.adminId, users.id))
      .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptions.planId))
      .where(where)
      .orderBy(onlyExpiringSoon ? sql`${subscriptions.expiresAt} ASC` : desc(users.createdAt))
      .limit(filters.limit)
      .offset((filters.page - 1) * filters.limit);

    const [{ total }] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.adminId, users.id))
      .where(where);

    return paginate(rows, total, filters.page, filters.limit);
  }

  async getTenant(adminId: string) {
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        phone: users.phone,
        status: users.status,
        adminType: users.adminType,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(and(eq(users.id, adminId), eq(users.role, 'admin')));
    if (!user) throw new NotFoundError('Cliente não encontrado.');

    const [subscription, tenantLaundries, [wallet]] = await Promise.all([
      subscriptionService.getOverview(adminId),
      laundryService.mine({ id: adminId, role: 'admin', username: user.username, adminType: user.adminType, ownerAdminId: adminId, operatorLaundryId: null }),
      db.select().from(smsWalletCustomer).where(eq(smsWalletCustomer.adminId, adminId)),
    ]);

    return { ...user, subscription, laundries: tenantLaundries, smsBalance: wallet?.totalBalance ?? 0 };
  }

  async createTenant(input: z.infer<typeof createTenantSchema>) {
    if (input.user.adminType === 'single' && input.laundries.length > 1) {
      throw new BadRequestError('Um cliente do tipo "single" só pode ter uma lavandaria.');
    }
    const plan = await subscriptionService.getPlan(input.subscription.planId);
    if (input.laundries.length > plan.maxLaundries) {
      throw new BadRequestError(`O plano ${plan.name} permite no máximo ${plan.maxLaundries} lavandaria(s).`);
    }
    await this.assertUserUnique(input.user.email, input.user.phone);

    const adminId = await db.transaction(async (tx) => {
      const [admin] = await tx
        .insert(users)
        .values({ ...input.user, password: await bcrypt.hash(input.user.password, 10), role: 'admin' })
        .returning({ id: users.id });

      for (const laundry of input.laundries) await laundryService.create(admin.id, laundry, tx);

      await subscriptionService.createTrial(admin.id, plan.id, input.subscription.trialDays ?? env.SUBSCRIPTION_TRIAL_DAYS, tx);
      await tx.insert(smsWalletCustomer).values({ adminId: admin.id, totalBalance: 0 });
      return admin.id;
    });

    return this.getTenant(adminId);
  }

  async updateTenant(adminId: string, input: z.infer<typeof updateTenantSchema>) {
    await this.getTenant(adminId);
    await this.assertUserUnique(input.email, input.phone, adminId);
    const { password, ...rest } = input;
    await db
      .update(users)
      .set({ ...rest, ...(password && { password: await bcrypt.hash(password, 10), passwordChangedAt: new Date() }) })
      .where(eq(users.id, adminId));
    return this.getTenant(adminId);
  }

  async creditSms(adminId: string, amount: number) {
    await this.getTenant(adminId);
    const [wallet] = await db
      .insert(smsWalletCustomer)
      .values({ adminId, totalBalance: Math.max(amount, 0) })
      .onConflictDoUpdate({
        target: smsWalletCustomer.adminId,
        set: { totalBalance: sql`GREATEST(${smsWalletCustomer.totalBalance} + ${amount}, 0)` },
      })
      .returning();
    return wallet;
  }

  async listPayments(limit = 50) {
    return db
      .select({
        id: subscriptionPayments.id,
        receiptNumber: subscriptionPayments.receiptNumber,
        amount: subscriptionPayments.amount,
        months: subscriptionPayments.months,
        method: subscriptionPayments.method,
        reference: subscriptionPayments.reference,
        periodEnd: subscriptionPayments.periodEnd,
        createdAt: subscriptionPayments.createdAt,
        planName: subscriptionPlans.name,
        adminId: users.id,
        adminName: users.username,
      })
      .from(subscriptionPayments)
      .innerJoin(subscriptions, eq(subscriptions.id, subscriptionPayments.subscriptionId))
      .innerJoin(users, eq(users.id, subscriptions.adminId))
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptionPayments.planId))
      .orderBy(desc(subscriptionPayments.createdAt))
      .limit(limit);
  }

  async createPlan(input: z.infer<typeof planSchema>) {
    const [plan] = await db.insert(subscriptionPlans).values(input).returning();
    return plan;
  }

  async updatePlan(planId: string, input: Partial<z.infer<typeof planSchema>>) {
    const [plan] = await db.update(subscriptionPlans).set(input).where(eq(subscriptionPlans.id, planId)).returning();
    if (!plan) throw new NotFoundError('Plano não encontrado.');
    return plan;
  }

  private async assertUserUnique(email?: string, phone?: string, exceptId?: string) {
    if (!email && !phone) return;
    const [taken] = await db
      .select({ email: users.email })
      .from(users)
      .where(
        and(
          or(email ? eq(users.email, email) : undefined, phone ? eq(users.phone, phone) : undefined),
          exceptId ? ne(users.id, exceptId) : undefined,
        ),
      );
    if (taken) throw new ConflictError(taken.email === email ? 'Este email já está em uso.' : 'Este telefone já está em uso.');
  }
}
