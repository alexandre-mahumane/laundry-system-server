import { and, eq, ilike, InferSelectModel } from 'drizzle-orm';
import { laundryService } from '../../db/schemasPath';
import { LaundryServiceDTO } from '../../types/laundry.dto';
import { db } from '../../db/connection';

type Service = InferSelectModel<typeof laundryService>;

export class LaundryServiceRepository {
  async create(laundryId: string, dto: LaundryServiceDTO) {
    await db.insert(laundryService).values({ ...dto, laundryId });
  }

  async update(serviceId: string, dto: LaundryServiceDTO) {
    await db
      .update(laundryService)
      .set(dto)
      .where(eq(laundryService.id, serviceId));
  }

  async findAllByLaundryId(
    laundryId: string,
    page: number,
    limit: number,
    name?: string,
  ) {
    const offset = (page - 1) * limit;

    return db
      .select()
      .from(laundryService)
      .where(
        and(
          eq(laundryService.laundryId, laundryId),
          name ? ilike(laundryService.name, `${name}`) : undefined,
        ),
      )
      .limit(limit)
      .offset(offset);
  }

  async findByName(name: string, laundryId: string): Promise<Service | null> {
    const result = await db
      .select()
      .from(laundryService)
      .where(
        and(
          eq(laundryService.name, name),
          eq(laundryService.laundryId, laundryId),
        ),
      );

    return result[0] || null;
  }
  async findById(serviceId: string): Promise<Service | null> {
    const result = await db
      .select()
      .from(laundryService)
      .where(eq(laundryService.id, serviceId));

    return result[0] || null;
  }

  async deleteById(serviceId: string) {
    await db.delete(laundryService).where(eq(laundryService.id, serviceId));
  }
}
