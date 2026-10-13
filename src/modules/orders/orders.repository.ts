import { and, desc, eq, inArray, sql, SQL } from 'drizzle-orm';
import { db } from '../../db/connection';
import { clients, laundries, laundryService, orders, orderService, users } from '../../db/schemasPath';
import { addToDateString, localDayStart } from '../../helpers/dates';
import { normalizePhone } from '../../helpers/phone';
import { ListOrdersInput } from './orders.schemas';

const orderColumns = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  laundryId: orders.laundryId,
  laundryName: laundries.name,
  status: orders.status,
  paymentStatus: orders.paymentStatus,
  description: orders.description,
  value: orders.value,
  orderDate: orders.orderDate,
  paidAt: orders.paidAt,
  readyAt: orders.readyAt,
  deliveredAt: orders.deliveredAt,
  cancelledAt: orders.cancelledAt,
  updatedAt: orders.updatedAt,
  client: {
    id: clients.id,
    name: clients.name,
    phone: clients.phone,
    email: clients.email,
  },
  operator: {
    id: users.id,
    name: users.username,
  },
};

export class OrdersRepository {
  async list(laundryIds: string[], filters: ListOrdersInput) {
    if (laundryIds.length === 0) return { rows: [], total: 0 };

    const conditions: SQL[] = [inArray(orders.laundryId, laundryIds)];
    if (filters.status) conditions.push(eq(orders.status, filters.status));
    if (filters.paymentStatus) conditions.push(eq(orders.paymentStatus, filters.paymentStatus));
    if (filters.operatorId) conditions.push(eq(orders.operatorId, filters.operatorId));
    if (filters.clientId) conditions.push(eq(orders.clientId, filters.clientId));
    if (filters.from) conditions.push(sql`${orders.orderDate} >= ${localDayStart(filters.from)}`);
    if (filters.to) conditions.push(sql`${orders.orderDate} < ${localDayStart(addToDateString(filters.to, { days: 1 }))}`);
    if (filters.search) {
      const term = filters.search;
      const phone = normalizePhone(term);
      conditions.push(
        sql`(${orders.orderNumber} ILIKE ${'%' + term + '%'} OR ${clients.name} ILIKE ${'%' + term + '%'}${
          phone.length >= 3 ? sql` OR ${clients.phone} LIKE ${'%' + phone + '%'}` : sql``
        })`,
      );
    }
    const where = and(...conditions);

    const rows = await db
      .select(orderColumns)
      .from(orders)
      .innerJoin(clients, eq(clients.id, orders.clientId))
      .innerJoin(laundries, eq(laundries.id, orders.laundryId))
      .leftJoin(users, eq(users.id, orders.operatorId))
      .where(where)
      .orderBy(desc(orders.orderDate))
      .limit(filters.limit)
      .offset((filters.page - 1) * filters.limit);

    const [{ total }] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(orders)
      .innerJoin(clients, eq(clients.id, orders.clientId))
      .where(where);

    const items = await this.itemsFor(rows.map((row) => row.id));
    return { rows: rows.map((row) => ({ ...row, services: items.get(row.id) ?? [] })), total };
  }

  async findDetailed(orderId: string) {
    const [row] = await db
      .select(orderColumns)
      .from(orders)
      .innerJoin(clients, eq(clients.id, orders.clientId))
      .innerJoin(laundries, eq(laundries.id, orders.laundryId))
      .leftJoin(users, eq(users.id, orders.operatorId))
      .where(eq(orders.id, orderId));
    if (!row) return null;
    const items = await this.itemsFor([orderId]);
    return { ...row, services: items.get(orderId) ?? [] };
  }

  async itemsFor(orderIds: string[]) {
    const map = new Map<string, { id: string; serviceId: string; name: string; quantity: number; unitPrice: number; total: number; description: string | null }[]>();
    if (orderIds.length === 0) return map;

    const rows = await db
      .select({
        id: orderService.id,
        orderId: orderService.orderId,
        serviceId: orderService.serviceId,
        name: laundryService.name,
        quantity: orderService.quantity,
        unitPrice: orderService.price,
        total: orderService.total,
        description: orderService.description,
      })
      .from(orderService)
      .innerJoin(laundryService, eq(laundryService.id, orderService.serviceId))
      .where(inArray(orderService.orderId, orderIds))
      .orderBy(orderService.id);

    for (const { orderId, id, ...item } of rows) {
      const list = map.get(orderId) ?? [];
      list.push({ id: String(id), ...item });
      map.set(orderId, list);
    }
    return map;
  }

  /** Acompanhamento público: só dados mínimos, procurados por telefone (+ código opcional). */
  async track(phone: string, code?: string) {
    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        value: orders.value,
        orderDate: orders.orderDate,
        readyAt: orders.readyAt,
        deliveredAt: orders.deliveredAt,
        laundry: { name: laundries.name, phone: laundries.phone, location: laundries.location },
      })
      .from(orders)
      .innerJoin(clients, eq(clients.id, orders.clientId))
      .innerJoin(laundries, eq(laundries.id, orders.laundryId))
      .where(
        and(
          eq(clients.phone, phone),
          eq(laundries.isDeleted, false),
          code ? sql`UPPER(${orders.orderNumber}) = UPPER(${code})` : sql`${orders.orderDate} > now() - interval '90 days'`,
        ),
      )
      .orderBy(desc(orders.orderDate))
      .limit(20);

    const items = await this.itemsFor(rows.map((row) => row.id));
    return rows.map(({ id, ...row }) => ({
      ...row,
      services: (items.get(id) ?? []).map((item) => ({ name: item.name, quantity: item.quantity })),
    }));
  }
}
