import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { db, DbClient } from '../../db/connection';
import {
  laundries,
  operatorsLaundries,
  smsWalletCustomer,
  subscriptionPayments,
  subscriptionPlans,
  subscriptionQuotes,
  subscriptions,
  users,
} from '../../db/schemasPath';
import { env } from '../../config/env';
import { addMonths } from '../../helpers/dates';
import { BadRequestError, NotFoundError, PaymentRequiredError } from '../../helpers/errors';

const DAY_MS = 86_400_000;

export type EffectiveStatus = 'trial' | 'active' | 'expired' | 'cancelled' | 'none';

export interface SubscriptionState {
  subscriptionId: string | null;
  status: EffectiveStatus;
  canWrite: boolean;
  expiresAt: Date | null;
  /** Dias até expirar (negativo se já expirou). */
  daysLeft: number | null;
  plan: typeof subscriptionPlans.$inferSelect | null;
}

/** Preço com IVA incluído → base tributável e IVA. */
function splitVat(total: number, vatRate: number) {
  const subtotal = Math.round((total / (1 + vatRate / 100)) * 100) / 100;
  return { subtotal, vat: Math.round((total - subtotal) * 100) / 100 };
}

const platformInfo = () => ({
  name: env.PLATFORM_NAME,
  nuit: env.PLATFORM_NUIT,
  phone: env.PLATFORM_PHONE,
  email: env.PLATFORM_EMAIL,
  address: env.PLATFORM_ADDRESS,
});

/** Nº sequencial em toda a plataforma: FT-2026-0001. */
async function nextDocumentNumber(tx: DbClient, prefix: 'REC' | 'FT' | 'COT', sequence: string, now: Date) {
  const { rows } = await tx.execute(sql`SELECT nextval(${sql.raw(`'${sequence}'`)}) AS n`);
  const year = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Maputo', year: 'numeric' }).format(now);
  return `${prefix}-${year}-${String((rows[0] as { n: string }).n).padStart(4, '0')}`;
}

export type PaymentMethod = (typeof subscriptionPayments.$inferInsert)['method'];

export class SubscriptionService {
  async getState(adminId: string): Promise<SubscriptionState> {
    const [row] = await db
      .select({ subscription: subscriptions, plan: subscriptionPlans })
      .from(subscriptions)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptions.planId))
      .where(eq(subscriptions.adminId, adminId));

    if (!row) {
      return { subscriptionId: null, status: 'none', canWrite: false, expiresAt: null, daysLeft: null, plan: null };
    }

    return this.computeState(row.subscription, row.plan);
  }

  computeState(
    subscription: typeof subscriptions.$inferSelect,
    plan: typeof subscriptionPlans.$inferSelect,
    now = new Date(),
  ): SubscriptionState {
    const expiresAt = subscription.expiresAt;
    const daysLeft = Math.ceil((expiresAt.getTime() - now.getTime()) / DAY_MS);

    let status: EffectiveStatus;
    if (subscription.status === 'cancelled') status = 'cancelled';
    else if (now < expiresAt) status = subscription.status === 'trial' ? 'trial' : 'active';
    else status = 'expired';

    return {
      subscriptionId: subscription.id,
      status,
      canWrite: status === 'trial' || status === 'active',
      expiresAt,
      daysLeft,
      plan,
    };
  }

  assertCanWrite(state: SubscriptionState) {
    if (state.canWrite) return;
    const message =
      state.status === 'cancelled'
        ? 'A subscrição foi cancelada. Contacte o suporte para reativar.'
        : state.status === 'none'
          ? 'Esta conta não tem subscrição ativa. Contacte o suporte.'
          : 'A subscrição expirou. Renove para continuar a registar pedidos.';
    throw new PaymentRequiredError(message, 'SUBSCRIPTION_EXPIRED');
  }

  async getUsage(adminId: string, client: DbClient = db) {
    const [laundryUsage] = await client
      .select({ total: count() })
      .from(laundries)
      .where(and(eq(laundries.adminId, adminId), eq(laundries.isDeleted, false)));

    const [operatorUsage] = await client
      .select({ total: count() })
      .from(operatorsLaundries)
      .innerJoin(laundries, eq(laundries.id, operatorsLaundries.laundryId))
      .innerJoin(users, eq(users.id, operatorsLaundries.operatorId))
      // Operadores desativados não ocupam vaga do plano
      .where(and(eq(laundries.adminId, adminId), eq(laundries.isDeleted, false), eq(users.status, 'active')));

    return { laundries: laundryUsage.total, operators: operatorUsage.total };
  }

  async assertWithinLimit(adminId: string, resource: 'laundries' | 'operators', client: DbClient = db) {
    const state = await this.getState(adminId);
    this.assertCanWrite(state);
    if (!state.plan) return;

    const usage = await this.getUsage(adminId, client);
    const limit = resource === 'laundries' ? state.plan.maxLaundries : state.plan.maxOperators;

    if (usage[resource] >= limit) {
      const label = resource === 'laundries' ? 'lavandarias' : 'operadores';
      throw new PaymentRequiredError(
        `O plano ${state.plan.name} permite no máximo ${limit} ${label}. Faça upgrade do plano para adicionar mais.`,
        'PLAN_LIMIT_REACHED',
      );
    }
  }

  /** Resumo para o próprio cliente (admin) ver no painel. */
  async getOverview(adminId: string) {
    const [state, usage, payments] = await Promise.all([
      this.getState(adminId),
      this.getUsage(adminId),
      this.listPayments(adminId),
    ]);
    return { ...state, usage, payments };
  }

  async listPlans(includeInactive = false) {
    return db
      .select()
      .from(subscriptionPlans)
      .where(includeInactive ? undefined : eq(subscriptionPlans.isActive, true))
      .orderBy(asc(subscriptionPlans.monthlyPrice));
  }

  async getPlan(planId: string, client: DbClient = db) {
    const [plan] = await client.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, planId));
    if (!plan) throw new NotFoundError('Plano não encontrado.');
    return plan;
  }

  async listPayments(adminId: string) {
    return db
      .select({
        id: subscriptionPayments.id,
        receiptNumber: subscriptionPayments.receiptNumber,
        amount: subscriptionPayments.amount,
        months: subscriptionPayments.months,
        method: subscriptionPayments.method,
        reference: subscriptionPayments.reference,
        notes: subscriptionPayments.notes,
        periodStart: subscriptionPayments.periodStart,
        periodEnd: subscriptionPayments.periodEnd,
        createdAt: subscriptionPayments.createdAt,
        planName: subscriptionPlans.name,
      })
      .from(subscriptionPayments)
      .innerJoin(subscriptions, eq(subscriptions.id, subscriptionPayments.subscriptionId))
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptionPayments.planId))
      .where(eq(subscriptions.adminId, adminId))
      .orderBy(desc(subscriptionPayments.createdAt));
  }

  /** Dados do recibo de um pagamento de subscrição. `adminId` restringe ao próprio cliente. */
  async getReceipt(paymentId: string, adminId?: string) {
    const [row] = await db
      .select({ payment: subscriptionPayments, plan: subscriptionPlans, subscription: subscriptions, client: users })
      .from(subscriptionPayments)
      .innerJoin(subscriptions, eq(subscriptions.id, subscriptionPayments.subscriptionId))
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptionPayments.planId))
      .innerJoin(users, eq(users.id, subscriptions.adminId))
      .where(eq(subscriptionPayments.id, paymentId));
    if (!row || (adminId && row.subscription.adminId !== adminId)) throw new NotFoundError('Recibo não encontrado.');

    const clientLaundries = await db
      .select({ name: laundries.name, nuit: laundries.nuit })
      .from(laundries)
      .where(and(eq(laundries.adminId, row.client.id), eq(laundries.isDeleted, false)));

    const { payment, plan, client } = row;
    return {
      receiptNumber: payment.receiptNumber,
      invoiceNumber: payment.invoiceNumber,
      issuedAt: payment.createdAt,
      platform: platformInfo(),
      client: {
        name: client.username,
        email: client.email,
        phone: client.phone,
        laundries: clientLaundries.map((l) => l.name),
        nuit: clientLaundries.find((l) => l.nuit)?.nuit ?? null,
      },
      plan: { name: plan.name, monthlyPrice: plan.monthlyPrice },
      months: payment.months,
      amount: payment.amount,
      vatRate: payment.vatRate,
      ...splitVat(payment.amount, payment.vatRate),
      method: payment.method,
      reference: payment.reference,
      notes: payment.notes,
      periodStart: payment.periodStart,
      periodEnd: payment.periodEnd,
    };
  }

  /** Cria uma cotação (valor do plano × meses) para o cliente pagar. Não altera a subscrição. */
  async createQuote(
    createdBy: string,
    adminId: string,
    input: { planId?: string; months: number; amount?: number; validDays?: number; notes?: string },
  ) {
    const [current] = await db.select().from(subscriptions).where(eq(subscriptions.adminId, adminId));
    if (!current) throw new NotFoundError('Este cliente não tem subscrição.');
    const plan = await this.getPlan(input.planId ?? current.planId);
    if (!plan.isActive && plan.id !== current.planId) throw new BadRequestError('Este plano já não está disponível.');

    const now = new Date();
    const number = await nextDocumentNumber(db, 'COT', 'subscription_quote_seq', now);
    const [quote] = await db
      .insert(subscriptionQuotes)
      .values({
        number,
        adminId,
        planId: plan.id,
        months: input.months,
        amount: input.amount ?? plan.monthlyPrice * input.months,
        vatRate: env.PLATFORM_VAT_RATE,
        validUntil: new Date(now.getTime() + (input.validDays ?? env.QUOTE_VALID_DAYS) * DAY_MS),
        notes: input.notes,
        createdBy,
      })
      .returning();
    return this.getQuote(quote.id);
  }

  /** Dados da cotação para imprimir. `adminId` restringe ao próprio cliente. */
  async getQuote(quoteId: string, adminId?: string) {
    const [row] = await db
      .select({ quote: subscriptionQuotes, plan: subscriptionPlans, client: users })
      .from(subscriptionQuotes)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptionQuotes.planId))
      .innerJoin(users, eq(users.id, subscriptionQuotes.adminId))
      .where(eq(subscriptionQuotes.id, quoteId));
    if (!row || (adminId && row.quote.adminId !== adminId)) throw new NotFoundError('Cotação não encontrada.');

    const clientLaundries = await db
      .select({ name: laundries.name, nuit: laundries.nuit })
      .from(laundries)
      .where(and(eq(laundries.adminId, row.client.id), eq(laundries.isDeleted, false)));

    const { quote, plan, client } = row;
    return {
      id: quote.id,
      number: quote.number,
      issuedAt: quote.createdAt,
      validUntil: quote.validUntil,
      platform: platformInfo(),
      client: {
        name: client.username,
        email: client.email,
        phone: client.phone,
        laundries: clientLaundries.map((l) => l.name),
        nuit: clientLaundries.find((l) => l.nuit)?.nuit ?? null,
      },
      plan: { name: plan.name, monthlyPrice: plan.monthlyPrice },
      months: quote.months,
      amount: quote.amount,
      vatRate: quote.vatRate,
      ...splitVat(quote.amount, quote.vatRate),
      notes: quote.notes,
    };
  }

  /** Cria a subscrição inicial de um novo cliente (período de teste). */
  async createTrial(adminId: string, planId: string, trialDays: number, client: DbClient = db) {
    await this.getPlan(planId, client);
    const now = new Date();
    const [created] = await client
      .insert(subscriptions)
      .values({
        adminId,
        planId,
        status: 'trial',
        startedAt: now,
        expiresAt: new Date(now.getTime() + trialDays * DAY_MS),
      })
      .returning();
    return created;
  }

  /**
   * Regista um pagamento (M-Pesa, e-Mola, transferência...) e prolonga a subscrição.
   * Se ainda estiver válida, os meses somam-se à data de fim atual.
   */
  async registerPayment(
    staffId: string,
    adminId: string,
    input: { planId?: string; months: number; amount?: number; method: PaymentMethod; reference?: string; notes?: string },
  ) {
    return db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.adminId, adminId))
        .for('update');
      if (!current) throw new NotFoundError('Este cliente não tem subscrição.');

      const plan = await this.getPlan(input.planId ?? current.planId, tx);
      if (!plan.isActive && plan.id !== current.planId) throw new BadRequestError('Este plano já não está disponível.');

      const now = new Date();
      const periodStart = current.status !== 'cancelled' && current.expiresAt > now ? current.expiresAt : now;
      const periodEnd = addMonths(periodStart, input.months);
      const amount = input.amount ?? plan.monthlyPrice * input.months;

      const [updated] = await tx
        .update(subscriptions)
        .set({ planId: plan.id, status: 'active', expiresAt: periodEnd, lastReminderAt: null, updatedAt: now })
        .where(eq(subscriptions.id, current.id))
        .returning();

      const receiptNumber = await nextDocumentNumber(tx, 'REC', 'subscription_receipt_seq', now);
      const invoiceNumber = await nextDocumentNumber(tx, 'FT', 'subscription_invoice_seq', now);

      const [payment] = await tx
        .insert(subscriptionPayments)
        .values({
          receiptNumber,
          invoiceNumber,
          vatRate: env.PLATFORM_VAT_RATE,
          subscriptionId: current.id,
          planId: plan.id,
          amount,
          months: input.months,
          method: input.method,
          reference: input.reference,
          notes: input.notes,
          periodStart,
          periodEnd,
          createdBy: staffId,
        })
        .returning();

      // SMS incluídos no plano vão para a carteira do cliente
      const smsToCredit = plan.smsPerMonth * input.months;
      if (smsToCredit > 0) {
        await tx
          .insert(smsWalletCustomer)
          .values({ adminId, totalBalance: smsToCredit })
          .onConflictDoUpdate({
            target: smsWalletCustomer.adminId,
            set: { totalBalance: sql`${smsWalletCustomer.totalBalance} + ${smsToCredit}` },
          });
      }

      return { subscription: updated, payment, smsCredited: smsToCredit };
    });
  }

  /** Alterações manuais pelo staff: mudar plano, corrigir data, cancelar ou reativar. */
  async update(
    adminId: string,
    input: { planId?: string; expiresAt?: Date; status?: 'trial' | 'active' | 'cancelled' },
  ) {
    if (input.planId) await this.getPlan(input.planId);
    const [updated] = await db
      .update(subscriptions)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(subscriptions.adminId, adminId))
      .returning();
    if (!updated) throw new NotFoundError('Este cliente não tem subscrição.');
    return updated;
  }

  /** Executado diariamente: marca como expiradas as subscrições cujo período terminou. */
  async expireOverdue() {
    const cutoff = new Date();
    const expired = await db
      .update(subscriptions)
      .set({ status: 'expired', updatedAt: new Date() })
      .where(and(sql`${subscriptions.status} IN ('trial', 'active')`, sql`${subscriptions.expiresAt} < ${cutoff}`))
      .returning({ id: subscriptions.id });
    return expired.length;
  }
}
