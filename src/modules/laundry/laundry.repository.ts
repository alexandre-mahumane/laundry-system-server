import { and, eq, ilike, InferSelectModel, ne, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { LaundryDTO } from '../../types/laundry.dto';
import { laundries, monthReport, topServices } from '../../db/schema/laundries';
import { operatorsLaundries } from '../../db/schema/operators_laundry';
import { tokenService } from '../auth/token.service';

type LaundriesModel = InferSelectModel<typeof laundries>;

export class LaundryRepository {
  async findByOperator(operatorId: string) {
    try {
      const result = await db
        .select({
          laundry: laundries,
        })
        .from(operatorsLaundries)
        .innerJoin(laundries, eq(laundries.id, operatorsLaundries.laundryId))
        .where(eq(operatorsLaundries.operatorId, operatorId));

      return result[0]?.laundry || null;
    } catch (error) {
      console.log(error);
      
    }
  }
  async create(adminId: string, dto: LaundryDTO, tx?: any) {
    try {
      const dbClient = tx || db;
      return await dbClient.insert(laundries).values({ ...dto, adminId });
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async update(id: string, dto: LaundryDTO) {
    try {
      return await db.update(laundries).set(dto).where(eq(laundries.id, id));
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    laundryName?: string,
  ) {
    try {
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
    } catch (error) {
      console.log(error);
      
    }
  }

  async findByName(
    laundryName: string,
    adminId: string,
    tx?: any
  ) {
    try {
      const dbClient = tx || db;
      const result = await dbClient
        .select()
        .from(laundries)
        .where(
          and(eq(laundries.name, laundryName), eq(laundries.adminId, adminId)),
        );

      return result[0] || null;
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async findByEmail(
    laundryEmail: string,
    adminId: string,
    tx?: any
  ) {
    try {
      const dbClient = tx || db;
      const result = await dbClient
        .select()
        .from(laundries)
        .where(
          and(eq(laundries.email, laundryEmail), eq(laundries.adminId, adminId)),
        );

      return result[0] || null;
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async findByPhone(
    laundryPhone: string,
    adminId: string,
    tx?: any
  ) {
    try {
      const dbClient = tx || db;
      const result = await dbClient
        .select()
        .from(laundries)
        .where(
          and(eq(laundries.phone, laundryPhone), ne(laundries.adminId, adminId)),
        );

      return result[0] || null;
    } catch (error) {
      console.log(error);
      throw error;
    }
  }
  async findByAdmin(
    adminId: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const offset = (page - 1) * limit;

      const result = await db
        .select()
        .from(laundries)
        .where(eq(laundries.adminId, adminId))
        .limit(limit)
        .offset(offset);
      return result;
    } catch (error) {
      console.log(error);
      
    }
  }

  async findById(laundriesId: string) {
    try {
      const result = await db
        .select()
        .from(laundries)
        .where(eq(laundries.id, laundriesId));

      return result[0] || null;
    } catch (error) {
      console.log(error);
      
    }
  }

  async deleteById(laundriesId: string) {
    try {
      await db
        .update(laundries)
        .set({ isDeleted: true })
        .where(eq(laundries.id, laundriesId));

      return;
    } catch (error) {
      console.log(error);
      
    }
  }

  async deleteAllByAdmin(adminId: string) {
    try {
      await db
        .update(laundries)
        .set({ isDeleted: true })
        .where(eq(laundries.adminId, adminId));

      return;
    } catch (error) {
      console.log(error);
      
    }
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
    try {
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
    } catch (error) {
      console.log(error);
      
    }
  }

  async saveLaundryReport(
    laundryId: string,
    totalGain: number,
    totalServices: number,
    date: string,
  ) {
    try {
      return await db
        .insert(monthReport)
        .values({ laundryId, totalGain, totalServices, date })
        .returning();
    } catch (error) {
      console.log(error);
      
    }
  }
}
