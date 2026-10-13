import { Request, Response, Router } from 'express';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { laundries, smsAllocation, smsWalletCustomer } from '../../db/schemasPath';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { BadRequestError } from '../../helpers/errors';
import { parse } from '../../helpers/validation';
import { access } from '../access/access.service';

const distributeSchema = z.object({
  laundryId: z.uuid('Selecione a lavandaria.'),
  // Positivo = dar SMS à lavandaria; negativo = devolver à carteira
  amount: z.coerce.number().int().refine((v) => v !== 0, 'A quantidade não pode ser zero.'),
});

async function getOrCreateWallet(adminId: string) {
  await db.insert(smsWalletCustomer).values({ adminId }).onConflictDoNothing();
  const [wallet] = await db.select().from(smsWalletCustomer).where(eq(smsWalletCustomer.adminId, adminId));
  return wallet;
}

async function walletSummary(adminId: string) {
  const wallet = await getOrCreateWallet(adminId);
  const allocations = await db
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
    .orderBy(laundries.name);

  return {
    balance: wallet.totalBalance,
    allocations: allocations.map((row) => ({ ...row, available: row.allocated - row.consumed })),
  };
}

const router = Router();
router.use(authenticate, authorize('admin'), requireActiveSubscription);

router.get('/wallet', async (req: Request, res: Response) => {
  res.json(await walletSummary(req.auth.id));
});

router.post('/distribute', async (req: Request, res: Response) => {
  const { laundryId, amount } = parse(distributeSchema, req.body);
  await access.laundry(req.auth, laundryId);
  const wallet = await getOrCreateWallet(req.auth.id);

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

  res.json(await walletSummary(req.auth.id));
});

export default router;
