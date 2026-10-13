import { Request, Response, Router } from 'express';
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { cashClosings, clients, expenses, orderPayments, orders, users } from '../../db/schemasPath';
import { APP_TIMEZONE } from '../../config/env';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { ConflictError, ForbiddenError, NotFoundError } from '../../helpers/errors';
import { addToDateString, localDateString, localDayStart } from '../../helpers/dates';
import { roundMoney } from '../../helpers/money';
import { moneySchema, optionalText, parse, uuidSchema } from '../../helpers/validation';
import { access } from '../access/access.service';

const daySchema = z.object({
  laundryId: z.uuid('Selecione a lavandaria.'),
  date: z.iso.date().optional(),
});

const closeSchema = z.object({
  laundryId: z.uuid('Selecione a lavandaria.'),
  date: z.iso.date().optional(),
  countedCash: moneySchema,
  notes: optionalText(500),
});

const TZ = sql.raw(`'${APP_TIMEZONE}'`);

/** Resumo do caixa de um dia: recebimentos por método e por operador, despesas da gaveta e numerário esperado. */
async function daySummary(laundryId: string, date: string) {
  const from = localDayStart(date);
  const to = localDayStart(addToDateString(date, { days: 1 }));
  const validPayment = and(
    eq(orderPayments.laundryId, laundryId),
    isNull(orderPayments.voidedAt),
    sql`${orderPayments.createdAt} >= ${from} AND ${orderPayments.createdAt} < ${to}`,
  );

  const byMethod = await db
    .select({
      method: orderPayments.method,
      count: sql<number>`COUNT(*)::int`,
      amount: sql<number>`SUM(${orderPayments.amount})::float`,
    })
    .from(orderPayments)
    .where(validPayment)
    .groupBy(orderPayments.method);

  const byOperator = await db
    .select({
      operatorId: users.id,
      operator: users.username,
      count: sql<number>`COUNT(*)::int`,
      amount: sql<number>`SUM(${orderPayments.amount})::float`,
      cash: sql<number>`COALESCE(SUM(${orderPayments.amount}) FILTER (WHERE ${orderPayments.method} = 'cash'), 0)::float`,
    })
    .from(orderPayments)
    .leftJoin(users, eq(users.id, orderPayments.receivedBy))
    .where(validPayment)
    .groupBy(users.id);

  const payments = await db
    .select({
      id: orderPayments.id,
      orderId: orders.id,
      orderNumber: orders.orderNumber,
      clientName: clients.name,
      amount: orderPayments.amount,
      method: orderPayments.method,
      reference: orderPayments.reference,
      receivedBy: users.username,
      time: sql<string>`to_char(${orderPayments.createdAt} AT TIME ZONE ${TZ}, 'HH24:MI')`,
    })
    .from(orderPayments)
    .innerJoin(orders, eq(orders.id, orderPayments.orderId))
    .innerJoin(clients, eq(clients.id, orders.clientId))
    .leftJoin(users, eq(users.id, orderPayments.receivedBy))
    .where(validPayment)
    .orderBy(orderPayments.createdAt);

  const dayExpenses = await db
    .select({ id: expenses.id, category: expenses.category, amount: expenses.amount, description: expenses.description, paidFromCash: expenses.paidFromCash })
    .from(expenses)
    .where(and(eq(expenses.laundryId, laundryId), eq(expenses.expenseDate, date)));

  const [closing] = await db
    .select({
      id: cashClosings.id,
      expectedCash: cashClosings.expectedCash,
      countedCash: cashClosings.countedCash,
      difference: cashClosings.difference,
      notes: cashClosings.notes,
      closedBy: users.username,
      createdAt: cashClosings.createdAt,
    })
    .from(cashClosings)
    .leftJoin(users, eq(users.id, cashClosings.closedBy))
    .where(and(eq(cashClosings.laundryId, laundryId), eq(cashClosings.closingDate, date)));

  const total = roundMoney(byMethod.reduce((sum, row) => sum + row.amount, 0));
  const cashIn = roundMoney(byMethod.find((row) => row.method === 'cash')?.amount ?? 0);
  const cashOut = roundMoney(dayExpenses.filter((e) => e.paidFromCash).reduce((sum, e) => sum + e.amount, 0));

  return {
    date,
    total,
    cashIn,
    cashOut,
    // Numerário que deve estar na gaveta (além do fundo de maneio)
    expectedCash: roundMoney(cashIn - cashOut),
    byMethod,
    byOperator,
    payments,
    expenses: dayExpenses,
    closing: closing ?? null,
  };
}

const router = Router();
router.use(authenticate, authorize('admin', 'operator', 'staff'), requireActiveSubscription);

router.get('/day', async (req: Request, res: Response) => {
  const { laundryId, date = localDateString() } = parse(daySchema, req.query);
  await access.laundry(req.auth, laundryId);
  res.json(await daySummary(laundryId, date));
});

router.post('/close', async (req: Request, res: Response) => {
  const { laundryId, date = localDateString(), countedCash, notes } = parse(closeSchema, req.body);
  await access.laundry(req.auth, laundryId);
  if (date > localDateString()) throw new ConflictError('Não pode fechar o caixa de um dia futuro.');

  const summary = await daySummary(laundryId, date);
  if (summary.closing) throw new ConflictError('O caixa deste dia já foi fechado.');

  await db.insert(cashClosings).values({
    laundryId,
    closingDate: date,
    expectedCash: summary.expectedCash,
    countedCash,
    difference: roundMoney(countedCash - summary.expectedCash),
    notes,
    closedBy: req.auth.id,
  });
  res.status(201).json(await daySummary(laundryId, date));
});

/** Reabrir (apagar o fecho) — só admin, para corrigir um erro de contagem. */
router.delete('/closings/:closingId', async (req: Request, res: Response) => {
  if (req.auth.role === 'operator') throw new ForbiddenError('Só o administrador pode reabrir o caixa.');
  const closingId = parse(uuidSchema, req.params.closingId);
  const [closing] = await db.select().from(cashClosings).where(eq(cashClosings.id, closingId));
  if (!closing) throw new NotFoundError('Fecho não encontrado.');
  await access.laundry(req.auth, closing.laundryId);
  await db.delete(cashClosings).where(eq(cashClosings.id, closingId));
  res.json({ message: 'Caixa reaberto.' });
});

router.get('/closings', async (req: Request, res: Response) => {
  const query = parse(
    z.object({ laundryId: z.uuid(), from: z.iso.date().optional(), to: z.iso.date().optional() }),
    req.query,
  );
  await access.laundry(req.auth, query.laundryId);
  const rows = await db
    .select({
      id: cashClosings.id,
      closingDate: cashClosings.closingDate,
      expectedCash: cashClosings.expectedCash,
      countedCash: cashClosings.countedCash,
      difference: cashClosings.difference,
      notes: cashClosings.notes,
      closedBy: users.username,
      createdAt: cashClosings.createdAt,
    })
    .from(cashClosings)
    .leftJoin(users, eq(users.id, cashClosings.closedBy))
    .where(
      and(
        eq(cashClosings.laundryId, query.laundryId),
        query.from ? gte(cashClosings.closingDate, query.from) : undefined,
        query.to ? lte(cashClosings.closingDate, query.to) : undefined,
      ),
    )
    .orderBy(desc(cashClosings.closingDate))
    .limit(120);
  res.json(rows);
});

export default router;
