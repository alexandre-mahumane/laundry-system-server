import { Request, Response } from 'express';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { clients, orders } from '../../db/schemasPath';
import { ConflictError, NotFoundError } from '../../helpers/errors';
import { paginate } from '../../helpers/pagination';
import { normalizePhone } from '../../helpers/phone';
import { paginationSchema, parse, phoneSchema, uuidSchema } from '../../helpers/validation';
import { access } from '../access/access.service';

const clientSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do cliente.').max(100),
  phone: phoneSchema,
  email: z.email('Email inválido.').optional().nullable().or(z.literal('').transform(() => null)),
  nuit: z.string().trim().regex(/^\d{9}$/, 'O NUIT tem 9 dígitos.').optional().nullable().or(z.literal('').transform(() => null)),
});

const listSchema = paginationSchema.extend({ search: z.string().trim().max(50).optional() });

// Colunas com estatísticas do cliente (apenas pedidos não cancelados)
const clientWithStats = {
  id: clients.id,
  name: clients.name,
  phone: clients.phone,
  email: clients.email,
  nuit: clients.nuit,
  laundryId: clients.laundryId,
  createdAt: clients.createdAt,
  totalOrders: sql<number>`COUNT(${orders.id}) FILTER (WHERE ${orders.status} <> 'cancelled')::int`,
  totalSpent: sql<number>`COALESCE(SUM(${orders.value}) FILTER (WHERE ${orders.status} <> 'cancelled'), 0)::float`,
  outstanding: sql<number>`COALESCE(SUM(${orders.value}) FILTER (WHERE ${orders.status} <> 'cancelled' AND ${orders.paymentStatus} = 'not_paid'), 0)::float`,
  lastOrderAt: sql<string | null>`to_char((MAX(${orders.orderDate})) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
};

async function assertPhoneFree(laundryId: string, phone: string, exceptId?: string) {
  const [existing] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(and(eq(clients.laundryId, laundryId), eq(clients.phone, phone)));
  if (existing && existing.id !== exceptId) throw new ConflictError('Já existe um cliente com este número de telefone.');
}

export const clientsController = {
  async list(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    await access.laundry(req.auth, laundryId);
    const { page, limit, search } = parse(listSchema, req.query);

    const conditions = [eq(clients.laundryId, laundryId)];
    if (search) {
      const phone = normalizePhone(search);
      conditions.push(
        or(ilike(clients.name, `%${search}%`), phone.length >= 3 ? ilike(clients.phone, `%${phone}%`) : undefined)!,
      );
    }
    const where = and(...conditions);

    const rows = await db
      .select(clientWithStats)
      .from(clients)
      .leftJoin(orders, eq(orders.clientId, clients.id))
      .where(where)
      .groupBy(clients.id)
      .orderBy(desc(sql`MAX(${orders.orderDate})`), clients.name)
      .limit(limit)
      .offset((page - 1) * limit);
    const [{ total }] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(clients).where(where);

    res.json(paginate(rows, total, page, limit));
  },

  /** Procura exata por telefone (usado no formulário de novo pedido). */
  async findByPhone(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    await access.laundry(req.auth, laundryId);
    const phone = parse(phoneSchema, req.params.phone);

    const [client] = await db
      .select(clientWithStats)
      .from(clients)
      .leftJoin(orders, eq(orders.clientId, clients.id))
      .where(and(eq(clients.laundryId, laundryId), eq(clients.phone, phone)))
      .groupBy(clients.id);
    if (!client) throw new NotFoundError('Cliente não encontrado.');
    res.json(client);
  },

  async get(req: Request, res: Response) {
    const client = await access.client(req.auth, parse(uuidSchema, req.params.clientId));
    const [row] = await db
      .select(clientWithStats)
      .from(clients)
      .leftJoin(orders, eq(orders.clientId, clients.id))
      .where(eq(clients.id, client.id))
      .groupBy(clients.id);
    res.json(row);
  },

  async create(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    await access.laundry(req.auth, laundryId);
    const input = parse(clientSchema, req.body);
    await assertPhoneFree(laundryId, input.phone);

    const [created] = await db
      .insert(clients)
      .values({ ...input, laundryId, operatorId: req.auth.id })
      .returning();
    res.status(201).json(created);
  },

  async update(req: Request, res: Response) {
    const client = await access.client(req.auth, parse(uuidSchema, req.params.clientId));
    const input = parse(clientSchema.partial(), req.body);
    if (input.phone) await assertPhoneFree(client.laundryId, input.phone, client.id);

    const [updated] = await db.update(clients).set(input).where(eq(clients.id, client.id)).returning();
    res.json(updated);
  },
};
