import { Request, Response, Router } from 'express';
import bcrypt from 'bcrypt';
import { and, asc, eq, inArray, ne, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { laundries, operatorsLaundries, users } from '../../db/schemasPath';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { ConflictError, NotFoundError } from '../../helpers/errors';
import { parse, phoneSchema, uuidSchema } from '../../helpers/validation';
import { access } from '../access/access.service';
import { SubscriptionService } from '../subscription/subscription.service';

const subscriptions = new SubscriptionService();

const createSchema = z.object({
  username: z.string().trim().min(2, 'Indique o nome do operador.').max(100),
  email: z.email('Email inválido.').transform((v) => v.toLowerCase()),
  phone: phoneSchema,
  password: z.string().min(6, 'A palavra-passe deve ter pelo menos 6 caracteres.'),
  laundryId: z.uuid('Selecione a lavandaria.'),
});

const updateSchema = z.object({
  username: z.string().trim().min(2).max(100).optional(),
  email: z.email('Email inválido.').transform((v) => v.toLowerCase()).optional(),
  phone: phoneSchema.optional(),
  password: z.string().min(6, 'A palavra-passe deve ter pelo menos 6 caracteres.').optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

const operatorColumns = {
  id: users.id,
  username: users.username,
  email: users.email,
  phone: users.phone,
  status: users.status,
  createdAt: users.createdAt,
  laundryId: laundries.id,
  laundryName: laundries.name,
};

async function assertUserUnique(email?: string, phone?: string, exceptId?: string) {
  if (!email && !phone) return;
  const [taken] = await db
    .select({ email: users.email, phone: users.phone })
    .from(users)
    .where(
      and(
        or(email ? eq(users.email, email) : undefined, phone ? eq(users.phone, phone) : undefined),
        exceptId ? ne(users.id, exceptId) : undefined,
      ),
    );
  if (taken) throw new ConflictError(taken.email === email ? 'Este email já está em uso.' : 'Este telefone já está em uso.');
}

/** Garante que o operador pertence a uma lavandaria do admin autenticado. */
async function findOperator(req: Request, operatorId: string) {
  const [row] = await db
    .select({ ...operatorColumns, adminId: laundries.adminId })
    .from(users)
    .innerJoin(operatorsLaundries, eq(operatorsLaundries.operatorId, users.id))
    .innerJoin(laundries, eq(laundries.id, operatorsLaundries.laundryId))
    .where(and(eq(users.id, operatorId), eq(users.role, 'operator')));
  if (!row || !access.canAccess(req.auth, { id: row.laundryId, adminId: row.adminId })) {
    throw new NotFoundError('Operador não encontrado.');
  }
  return row;
}

const router = Router();
router.use(authenticate, authorize('admin', 'staff'), requireActiveSubscription);

router.get('/', async (req: Request, res: Response) => {
  const laundryId = req.query.laundryId ? parse(uuidSchema, req.query.laundryId) : undefined;
  const ids = laundryId ? [(await access.laundry(req.auth, laundryId)).id] : await access.laundryIds(req.auth);
  if (ids !== null && ids.length === 0) return res.json([]);

  const rows = await db
    .select(operatorColumns)
    .from(users)
    .innerJoin(operatorsLaundries, eq(operatorsLaundries.operatorId, users.id))
    .innerJoin(laundries, eq(laundries.id, operatorsLaundries.laundryId))
    .where(and(eq(users.role, 'operator'), ids ? inArray(laundries.id, ids) : undefined))
    .orderBy(asc(users.username));
  res.json(rows);
});

router.post('/', async (req: Request, res: Response) => {
  const input = parse(createSchema, req.body);
  const laundry = await access.laundry(req.auth, input.laundryId);
  await subscriptions.assertWithinLimit(laundry.adminId, 'operators');
  await assertUserUnique(input.email, input.phone);

  const operator = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({
        username: input.username,
        email: input.email,
        phone: input.phone,
        password: await bcrypt.hash(input.password, 10),
        role: 'operator',
        adminType: 'none',
      })
      .returning({ id: users.id });
    await tx.insert(operatorsLaundries).values({ operatorId: created.id, laundryId: laundry.id });
    return created;
  });

  res.status(201).json(await findOperator(req, operator.id));
});

router.get('/:operatorId', async (req: Request, res: Response) => {
  const { adminId, ...operator } = await findOperator(req, parse(uuidSchema, req.params.operatorId));
  res.json(operator);
});

router.put('/:operatorId', async (req: Request, res: Response) => {
  const operator = await findOperator(req, parse(uuidSchema, req.params.operatorId));
  const { password, ...input } = parse(updateSchema, req.body);
  await assertUserUnique(input.email, input.phone, operator.id);
  // Reativar ocupa novamente uma vaga do plano
  if (input.status === 'active' && operator.status !== 'active') {
    await subscriptions.assertWithinLimit(operator.adminId, 'operators');
  }

  await db
    .update(users)
    .set({ ...input, ...(password && { password: await bcrypt.hash(password, 10), passwordChangedAt: new Date() }) })
    .where(eq(users.id, operator.id));

  const { adminId, ...updated } = await findOperator(req, operator.id);
  res.json(updated);
});

/** Transferir o operador para outra lavandaria do mesmo admin. */
router.put('/:operatorId/transfer', async (req: Request, res: Response) => {
  const operator = await findOperator(req, parse(uuidSchema, req.params.operatorId));
  const { laundryId } = parse(z.object({ laundryId: z.uuid('Selecione a lavandaria.') }), req.body);
  const target = await access.laundry(req.auth, laundryId);

  if (target.adminId !== operator.adminId) throw new NotFoundError('Lavandaria não encontrada.');
  if (target.id === operator.laundryId) throw new ConflictError('O operador já está nesta lavandaria.');

  await db.update(operatorsLaundries).set({ laundryId: target.id }).where(eq(operatorsLaundries.operatorId, operator.id));
  const { adminId, ...updated } = await findOperator(req, operator.id);
  res.json(updated);
});

/** Remove o operador (apaga a conta; os pedidos que registou mantêm-se). */
router.delete('/:operatorId', async (req: Request, res: Response) => {
  const operator = await findOperator(req, parse(uuidSchema, req.params.operatorId));
  await db.transaction(async (tx) => {
    await tx.delete(operatorsLaundries).where(eq(operatorsLaundries.operatorId, operator.id));
    // Contas com pedidos não podem ser apagadas (FK); ficam desativadas.
    await tx.update(users).set({ status: 'inactive' }).where(eq(users.id, operator.id));
  });
  res.json({ message: 'Operador removido.' });
});

export default router;
