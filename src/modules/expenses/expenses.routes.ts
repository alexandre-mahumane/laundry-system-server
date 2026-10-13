import { Request, Response, Router } from 'express';
import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { expenses, laundries, users } from '../../db/schemasPath';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { BadRequestError, NotFoundError } from '../../helpers/errors';
import { paginate } from '../../helpers/pagination';
import { moneySchema, optionalText, paginationSchema, parse, uuidSchema } from '../../helpers/validation';
import { localDateString } from '../../helpers/dates';
import { access } from '../access/access.service';

export const expenseCategorySchema = z.enum(['detergents', 'water', 'electricity', 'rent', 'salaries', 'maintenance', 'transport', 'other']);

const expenseSchema = z.object({
  laundryId: z.uuid('Selecione a lavandaria.'),
  category: expenseCategorySchema,
  amount: moneySchema.refine((v) => v > 0, 'O valor deve ser maior que zero.'),
  description: optionalText(255),
  paidFromCash: z.boolean().default(false),
  expenseDate: z.iso.date('Data inválida.').refine((d) => d <= localDateString(), 'A data não pode ser no futuro.'),
});

const listSchema = paginationSchema.extend({
  laundryId: z.uuid().optional(),
  category: expenseCategorySchema.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

async function findExpense(req: Request, id: string) {
  const [expense] = await db.select().from(expenses).where(eq(expenses.id, id));
  if (!expense) throw new NotFoundError('Despesa não encontrada.');
  await access.laundry(req.auth, expense.laundryId).catch(() => {
    throw new NotFoundError('Despesa não encontrada.');
  });
  return expense;
}

const router = Router();
// Operadores podem registar despesas da gaveta (ex: comprar detergente); editar/apagar é do admin.
router.use(authenticate, requireActiveSubscription);

router.get('/', authorize('admin', 'staff'), async (req: Request, res: Response) => {
  const filters = parse(listSchema, req.query);
  const ids = filters.laundryId ? [(await access.laundry(req.auth, filters.laundryId)).id] : await access.laundryIds(req.auth);
  if (ids === null) throw new BadRequestError('Indique a lavandaria.');
  if (ids.length === 0) return res.json({ ...paginate([], 0, filters.page, filters.limit), totalAmount: 0 });

  const where = and(
    inArray(expenses.laundryId, ids),
    filters.category ? eq(expenses.category, filters.category) : undefined,
    filters.from ? gte(expenses.expenseDate, filters.from) : undefined,
    filters.to ? lte(expenses.expenseDate, filters.to) : undefined,
  );

  const rows = await db
    .select({
      id: expenses.id,
      laundryId: expenses.laundryId,
      laundryName: laundries.name,
      category: expenses.category,
      amount: expenses.amount,
      description: expenses.description,
      paidFromCash: expenses.paidFromCash,
      expenseDate: expenses.expenseDate,
      createdAt: expenses.createdAt,
      createdBy: users.username,
    })
    .from(expenses)
    .innerJoin(laundries, eq(laundries.id, expenses.laundryId))
    .leftJoin(users, eq(users.id, expenses.createdBy))
    .where(where)
    .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt))
    .limit(filters.limit)
    .offset((filters.page - 1) * filters.limit);

  const [{ total, totalAmount }] = await db
    .select({ total: sql<number>`COUNT(*)::int`, totalAmount: sql<number>`COALESCE(SUM(${expenses.amount}), 0)::float` })
    .from(expenses)
    .where(where);

  res.json({ ...paginate(rows, total, filters.page, filters.limit), totalAmount });
});

router.post('/', authorize('admin', 'operator', 'staff'), async (req: Request, res: Response) => {
  const input = parse(expenseSchema, req.body);
  await access.laundry(req.auth, input.laundryId);
  const [created] = await db.insert(expenses).values({ ...input, createdBy: req.auth.id }).returning();
  res.status(201).json(created);
});

router.put('/:expenseId', authorize('admin', 'staff'), async (req: Request, res: Response) => {
  const expense = await findExpense(req, parse(uuidSchema, req.params.expenseId));
  const input = parse(expenseSchema.omit({ laundryId: true }).partial(), req.body);
  const [updated] = await db.update(expenses).set(input).where(eq(expenses.id, expense.id)).returning();
  res.json(updated);
});

router.delete('/:expenseId', authorize('admin', 'staff'), async (req: Request, res: Response) => {
  const expense = await findExpense(req, parse(uuidSchema, req.params.expenseId));
  await db.delete(expenses).where(eq(expenses.id, expense.id));
  res.json({ message: 'Despesa apagada.' });
});

export default router;
