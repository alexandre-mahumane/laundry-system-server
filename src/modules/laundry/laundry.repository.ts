import { and, eq, ilike, InferSelectModel, ne, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { LaundryDTO } from '../../types/laundry.dto';
import { laundries, monthReport, topServices } from '../../db/schema/laundries';
import { operatorsLaundries } from '../../db/schema/operators_laundry';
import { tokenService } from '../auth/token.service';

type LaundriesModel = InferSelectModel<typeof laundries>;

export class LaundryRepository {
  async findByOperator(operatorId: string): Promise<LaundriesModel | null> {
    const result = await db
      .select({
        laundry: laundries,
      })
      .from(operatorsLaundries)
      .innerJoin(laundries, eq(laundries.id, operatorsLaundries.laundryId))
      .where(eq(operatorsLaundries.operatorId, operatorId));

    return result[0]?.laundry || null;
  }
  async create(adminId: string, dto: LaundryDTO) {
    return await db.insert(laundries).values({ ...dto, adminId });
  }

  async update(id: string, dto: LaundryDTO) {
    return await db.update(laundries).set(dto).where(eq(laundries.id, id));
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    laundryName?: string,
  ): Promise<LaundriesModel[]> {
    const offset = (page - 1) * limit;

    if (laundryName) {
      return await db
        .select()
        .from(laundries)
        .where(
          and(
            ilike(laundries.name, `%${laundryName}%`),
            eq(laundries.isDeleted, false),
          ),
        )
        .limit(limit)
        .offset(offset);
    }
    return await db.select().from(laundries).limit(limit).offset(offset);
  }

  async findByName(
    laundryName: string,
    adminId: string,
  ): Promise<LaundriesModel | null> {
    const result = await db
      .select()
      .from(laundries)
      .where(
        and(eq(laundries.name, laundryName), eq(laundries.adminId, adminId)),
      );

    return result[0] || null;
  }

  async findByEmail(
    laundryEmail: string,
    adminId: string,
  ): Promise<LaundriesModel | null> {
    const result = await db
      .select()
      .from(laundries)
      .where(
        and(eq(laundries.email, laundryEmail), eq(laundries.adminId, adminId)),
      );

    return result[0] || null;
  }

  async findByPhone(
    laundryPhone: string,
    adminId: string,
  ): Promise<LaundriesModel | null> {
    const result = await db
      .select()
      .from(laundries)
      .where(
        and(eq(laundries.phone, laundryPhone), ne(laundries.adminId, adminId)),
      );

    return result[0] || null;
  }
  async findByAdmin(
    adminId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<LaundriesModel[]> {
    const offset = (page - 1) * limit;

    const result = await db
      .select()
      .from(laundries)
      .where(eq(laundries.adminId, adminId))
      .limit(limit)
      .offset(offset);
    return result;
  }

  async findById(laundriesId: string): Promise<LaundriesModel | null> {
    const result = await db
      .select()
      .from(laundries)
      .where(eq(laundries.id, laundriesId));

    return result[0] || null;
  }

  async deleteById(laundriesId: string) {
    await db
      .update(laundries)
      .set({ isDeleted: true })
      .where(eq(laundries.id, laundriesId));

    return;
  }

  async deleteAllByAdmin(adminId: string) {
    await db
      .update(laundries)
      .set({ isDeleted: true })
      .where(eq(laundries.adminId, adminId));

    return;
  }

  async saveDataToGenerateServiceReports(
    name: string,
    laundryId: string,
    date: string,
    serviceId: string,
    price: number,
    totalServices: number,
    totalGain: number,
    totalNotPaid: number,
    totalPaid: number,
  ) {
    return await db
      .insert(topServices)
      .values({
        name,
        laundryId,
        date,
        price,
        serviceId,
        totalGain,
        totalServices,
        totalPaid,
        totalNotPaid,
      })
      .returning();
  }

  async saveLaundryReport(
    laundryId: string,
    totalGain: number,
    totalServices: number,
    date: string,
  ) {
    return await db
      .insert(monthReport)
      .values({ laundryId, totalGain, totalServices, date })
      .returning();
  }
}
