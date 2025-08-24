import { eq, ilike, InferSelectModel, and } from 'drizzle-orm';
import { clients } from '../../db/schemasPath';
import { db } from '../../db/connection';
import { ClientDto } from '../../types/client.dto';
import { topMonthlyClients } from '../../db/schema/clients';

type Client = InferSelectModel<typeof clients>;

export class ClientRepository {
  async findByPhone(laundryId: string, clientPhone: string): Promise<Client[]> {
    const result = await db
      .select()
      .from(clients)
      .where(
        and(
          ilike(clients.phone, `%${clientPhone}%`),
          eq(clients.laundryId, laundryId),
        ),
      );

    return result || null;
  }

  async findById(clientId: string): Promise<Client | null> {
    const result = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId));

    return result[0] || null;
  }

  async findAllByOperatorId(
    operatorId: string,
    page: number = 1,
    limit: number = 1,
    phone?: string,
  ): Promise<Client[]> {
    const offset = (page - 1) * limit;

    return await db
      .select()
      .from(clients)
      .where(
        and(
          phone ? ilike(clients.phone, `%${phone}%`) : undefined,
          eq(clients.operatorId, operatorId),
        ),
      )
      .limit(limit)
      .offset(offset);
  }
  async findAllByLaundryId(
    laundryId: string,
    page: number = 1,
    limit: number = 1,
    phone?: string,
  ): Promise<Client[]> {
    const offset = (page - 1) * limit;

    return await db
      .select()
      .from(clients)
      .where(
        and(
          phone ? ilike(clients.phone, `%${phone}%`) : undefined,
          eq(clients.laundryId, laundryId),
        ),
      )
      .limit(limit)
      .offset(offset);
  }

  async create(
    laundryId: string,
    operatorId: string,
    dto: ClientDto,
  ): Promise<Client> {
    const result = await db
      .insert(clients)
      .values({ ...dto, laundryId, operatorId })
      .returning();

    return result[0];
  }

  async update(clientId: string, dto: ClientDto) {
    await db.update(clients).set(dto).where(eq(clients.id, clientId));
  }

  async saveTopMonthlyClients(
    laundryId: string,
    clientId: string,
    name: string,
    phone: string,
    totalSpent: number,
    totalServices: number,
    date: string,
  ) {
    return await db.insert(topMonthlyClients).values({
      laundryId,
      name,
      phone,
      clientId,
      totalSpent,
      totalServices,
      date,
    });
  }
}
