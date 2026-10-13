import { and, eq } from 'drizzle-orm';
import { db } from '../../db/connection';
import { clients, laundries, laundryService, orders } from '../../db/schemasPath';
import { AuthUser } from '../../middleware/auth.middleware';
import { NotFoundError } from '../../helpers/errors';

export type Laundry = typeof laundries.$inferSelect;

/**
 * Garante que cada utilizador só vê os dados do seu negócio.
 * Respondemos 404 (e não 403) para não revelar a existência de registos de outros clientes.
 */
export class AccessService {
  /** IDs das lavandarias que o utilizador pode ver. `null` = todas (staff). */
  async laundryIds(auth: AuthUser): Promise<string[] | null> {
    if (auth.role === 'staff') return null;
    if (auth.role === 'operator') return auth.operatorLaundryId ? [auth.operatorLaundryId] : [];

    const rows = await db
      .select({ id: laundries.id })
      .from(laundries)
      .where(and(eq(laundries.adminId, auth.id), eq(laundries.isDeleted, false)));
    return rows.map((row) => row.id);
  }

  async laundry(auth: AuthUser, laundryId: string): Promise<Laundry> {
    const [laundry] = await db
      .select()
      .from(laundries)
      .where(and(eq(laundries.id, laundryId), eq(laundries.isDeleted, false)));

    if (!laundry || !this.canAccess(auth, laundry)) throw new NotFoundError('Lavandaria não encontrada.');
    return laundry;
  }

  canAccess(auth: AuthUser, laundry: Pick<Laundry, 'id' | 'adminId'>) {
    if (auth.role === 'staff') return true;
    if (auth.role === 'admin') return laundry.adminId === auth.id;
    return laundry.id === auth.operatorLaundryId;
  }

  async order(auth: AuthUser, orderId: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) throw new NotFoundError('Pedido não encontrado.');
    await this.laundry(auth, order.laundryId).catch(() => {
      throw new NotFoundError('Pedido não encontrado.');
    });
    return order;
  }

  async client(auth: AuthUser, clientId: string) {
    const [client] = await db.select().from(clients).where(eq(clients.id, clientId));
    if (!client) throw new NotFoundError('Cliente não encontrado.');
    await this.laundry(auth, client.laundryId).catch(() => {
      throw new NotFoundError('Cliente não encontrado.');
    });
    return client;
  }

  async service(auth: AuthUser, serviceId: string) {
    const [service] = await db.select().from(laundryService).where(eq(laundryService.id, serviceId));
    if (!service) throw new NotFoundError('Serviço não encontrado.');
    await this.laundry(auth, service.laundryId).catch(() => {
      throw new NotFoundError('Serviço não encontrado.');
    });
    return service;
  }
}

export const access = new AccessService();
