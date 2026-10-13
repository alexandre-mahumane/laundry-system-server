import { Request, Response, Router } from 'express';
import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { invoices, laundries, orders } from '../../db/schemasPath';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { BadRequestError, NotFoundError } from '../../helpers/errors';
import { addToDateString, localDayStart } from '../../helpers/dates';
import { paginationSchema, parse, uuidSchema } from '../../helpers/validation';
import { access } from '../access/access.service';
import { OrdersRepository } from '../orders/orders.repository';

const ordersRepository = new OrdersRepository();

const router = Router();
router.use(authenticate, authorize('admin', 'operator', 'staff'), requireActiveSubscription);

/** Lista para contabilidade (admin). */
router.get('/', authorize('admin', 'staff'), async (req: Request, res: Response) => {
  const q = parse(paginationSchema.extend({ laundryId: z.uuid().optional(), from: z.iso.date().optional(), to: z.iso.date().optional() }), req.query);
  const ids = q.laundryId ? [(await access.laundry(req.auth, q.laundryId)).id] : await access.laundryIds(req.auth);
  if (ids === null) throw new BadRequestError('Indique a lavandaria.');
  if (ids.length === 0) return res.json({ data: [], page: q.page, limit: q.limit, totalItems: 0, totalPages: 1, totals: { subtotal: 0, vat: 0, total: 0 } });

  const where = and(
    inArray(invoices.laundryId, ids),
    q.from ? gte(invoices.issuedAt, localDayStart(q.from)) : undefined,
    q.to ? lt(invoices.issuedAt, localDayStart(addToDateString(q.to, { days: 1 }))) : undefined,
  );
  const rows = await db
    .select({
      id: invoices.id,
      number: invoices.number,
      orderId: invoices.orderId,
      orderNumber: orders.orderNumber,
      laundryName: laundries.name,
      clientName: invoices.clientName,
      clientNuit: invoices.clientNuit,
      subtotal: invoices.subtotal,
      vat: invoices.vat,
      total: invoices.total,
      issuedAt: invoices.issuedAt,
    })
    .from(invoices)
    .innerJoin(orders, eq(orders.id, invoices.orderId))
    .innerJoin(laundries, eq(laundries.id, invoices.laundryId))
    .where(where)
    .orderBy(desc(invoices.issuedAt))
    .limit(q.limit)
    .offset((q.page - 1) * q.limit);
  const [totals] = await db
    .select({
      count: sql<number>`COUNT(*)::int`,
      subtotal: sql<number>`COALESCE(SUM(${invoices.subtotal}), 0)::float`,
      vat: sql<number>`COALESCE(SUM(${invoices.vat}), 0)::float`,
      total: sql<number>`COALESCE(SUM(${invoices.total}), 0)::float`,
    })
    .from(invoices)
    .where(where);

  res.json({
    data: rows,
    page: q.page,
    limit: q.limit,
    totalItems: totals.count,
    totalPages: Math.max(1, Math.ceil(totals.count / q.limit)),
    totals: { subtotal: totals.subtotal, vat: totals.vat, total: totals.total },
  });
});

/** Dados completos para imprimir a fatura-recibo. */
router.get('/:invoiceId', async (req: Request, res: Response) => {
  const invoiceId = parse(uuidSchema, req.params.invoiceId);
  const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!invoice) throw new NotFoundError('Fatura não encontrada.');
  const laundry = await access.laundry(req.auth, invoice.laundryId).catch(() => {
    throw new NotFoundError('Fatura não encontrada.');
  });
  const order = await ordersRepository.findDetailed(invoice.orderId);

  res.json({
    ...invoice,
    laundry: { name: laundry.name, nuit: laundry.nuit, location: laundry.location, phone: laundry.phone, email: laundry.email },
    order: order && {
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      paidAmount: order.paidAmount,
      balance: order.balance,
      paymentStatus: order.paymentStatus,
      services: order.services,
      payments: order.payments.filter((p) => !p.voidedAt),
    },
  });
});

export default router;
