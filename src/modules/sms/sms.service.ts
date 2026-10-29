import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { laundries, smsAllocation, smsPacks, smsPurchases, smsWalletCustomer, subscriptionPlans, subscriptions } from '../../db/schemasPath';
import { BadRequestError, NotFoundError } from '../../helpers/errors';

export type SmsPackInput = {
  name: string;
  quantity: number;
  price: number;
  isActive?: boolean;
};

export type SmsPurchaseInput = {
  packId: string;
  method: 'mpesa' | 'emola' | 'mkesh' | 'bank_transfer' | 'cash' | 'other';
  reference?: string;
};

async function getOrCreateWallet(adminId: string) {
  await db.insert(smsWalletCustomer).values({ adminId }).onConflictDoNothing();
  const [wallet] = await db.select().from(smsWalletCustomer).where(eq(smsWalletCustomer.adminId, adminId));
  return wallet;
}

export async function listPacks(activeOnly = false) {
  const rows = await db.select().from(smsPacks).orderBy(asc(smsPacks.quantity), asc(smsPacks.price));
  return activeOnly ? rows.filter((pack) => pack.isActive) : rows;
}

export async function savePack(id: string | undefined, input: Partial<SmsPackInput>) {
  if (!id && (input.name === undefined || input.quantity === undefined || input.price === undefined)) {
    throw new BadRequestError('Indique o nome, a quantidade e o preço do pacote.');
  }
  const values = {
    ...(input.name !== undefined && { name: input.name }),
    ...(input.quantity !== undefined && { quantity: input.quantity }),
    ...(input.price !== undefined && { price: input.price }),
    ...(input.isActive !== undefined && { isActive: input.isActive }),
  };
  if (Object.keys(values).length === 0) throw new BadRequestError('Nada para atualizar.');
  if (!id) {
    const [created] = await db.insert(smsPacks).values(values as SmsPackInput).returning();
    return created;
  }
  const [updated] = await db.update(smsPacks).set(values).where(eq(smsPacks.id, id)).returning();
  if (!updated) throw new NotFoundError('Pacote de SMS não encontrado.');
  return updated;
}

export async function walletSummary(adminId: string) {
  const wallet = await getOrCreateWallet(adminId);
  const [allocations, packs, purchases, [plan]] = await Promise.all([
    db
      .select({
        laundryId: laundries.id,
        laundryName: laundries.name,
        smsServiceEnabled: laundries.hasSmSService,
        allocated: sql<number>`COALESCE(${smsAllocation.smsAllocated}, 0)::int`,
        consumed: sql<number>`COALESCE(${smsAllocation.smsConsumed}, 0)::int`,
      })
      .from(laundries)
      .leftJoin(smsAllocation, eq(smsAllocation.companyId, laundries.id))
      .where(and(eq(laundries.adminId, adminId), eq(laundries.isDeleted, false)))
      .orderBy(laundries.name),
    listPacks(true),
    db
      .select({
        id: smsPurchases.id,
        packName: smsPacks.name,
        quantity: smsPurchases.quantity,
        amount: smsPurchases.amount,
        method: smsPurchases.method,
        reference: smsPurchases.reference,
        createdAt: smsPurchases.createdAt,
      })
      .from(smsPurchases)
      .innerJoin(smsPacks, eq(smsPacks.id, smsPurchases.packId))
      .where(eq(smsPurchases.adminId, adminId))
      .orderBy(desc(smsPurchases.createdAt))
      .limit(20),
    db
      .select({ smsPerMonth: subscriptionPlans.smsPerMonth })
      .from(subscriptions)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptions.planId))
      .where(eq(subscriptions.adminId, adminId))
      .limit(1),
  ]);

  return {
    balance: wallet.totalBalance,
    planSmsPerMonth: plan?.smsPerMonth ?? null,
    packs: packs.map(({ id, name, quantity, price }) => ({ id, name, quantity, price })),
    purchases,
    allocations: allocations.map((row) => ({ ...row, available: row.allocated - row.consumed })),
  };
}

export async function purchasePack(adminId: string, input: SmsPurchaseInput) {
  const [pack] = await db.select().from(smsPacks).where(eq(smsPacks.id, input.packId));
  if (!pack || !pack.isActive) throw new BadRequestError('Este pacote de SMS não está disponível.');
  if (input.method !== 'cash' && !input.reference?.trim()) {
    throw new BadRequestError('Indique a referência do pagamento.');
  }

  await db.transaction(async (tx) => {
    await tx.insert(smsWalletCustomer).values({ adminId }).onConflictDoNothing();
    const [wallet] = await tx.select().from(smsWalletCustomer).where(eq(smsWalletCustomer.adminId, adminId)).for('update');
    await tx
      .update(smsWalletCustomer)
      .set({ totalBalance: wallet.totalBalance + pack.quantity })
      .where(eq(smsWalletCustomer.id, wallet.id));
    await tx.insert(smsPurchases).values({
      adminId,
      packId: pack.id,
      quantity: pack.quantity,
      amount: pack.price,
      method: input.method,
      reference: input.reference?.trim() || null,
    });
  });

  return walletSummary(adminId);
}

export async function distributeSms(adminId: string, laundryId: string, amount: number) {
  const wallet = await getOrCreateWallet(adminId);

  await db.transaction(async (tx) => {
    const [lockedWallet] = await tx.select().from(smsWalletCustomer).where(eq(smsWalletCustomer.id, wallet.id)).for('update');
    await tx.insert(smsAllocation).values({ walletId: wallet.id, companyId: laundryId }).onConflictDoNothing();
    const [allocation] = await tx.select().from(smsAllocation).where(eq(smsAllocation.companyId, laundryId)).for('update');

    if (amount > 0 && lockedWallet.totalBalance < amount) {
      throw new BadRequestError(`Saldo insuficiente. A carteira tem ${lockedWallet.totalBalance} SMS.`);
    }
    if (amount < 0 && allocation.smsAllocated - allocation.smsConsumed < -amount) {
      throw new BadRequestError('Só pode devolver SMS que ainda não foram usados.');
    }

    await tx.update(smsWalletCustomer).set({ totalBalance: lockedWallet.totalBalance - amount }).where(eq(smsWalletCustomer.id, wallet.id));
    await tx.update(smsAllocation).set({ smsAllocated: allocation.smsAllocated + amount }).where(eq(smsAllocation.id, allocation.id));
  });

  return walletSummary(adminId);
}
