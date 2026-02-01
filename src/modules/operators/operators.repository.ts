import { and, desc, eq, InferSelectModel } from 'drizzle-orm';
import { laundries, operatorsLaundries, users } from '../../db/schemasPath';
import { db } from '../../db/connection';

export type OperatorLaundry = InferSelectModel<typeof operatorsLaundries>;

export class OperatorRepository {
  async findOperatorAndAssociateLaundry(
    operatorId: string,
  ): Promise<OperatorLaundry | null> {
    const result = await db
      .select()
      .from(operatorsLaundries)
      .where(eq(operatorsLaundries.operatorId, operatorId));

    return result[0] || null;
  }

  async findAllOperatorsByLaundryId(laundryId: string) {
    const result = await db
      .select()
      .from(operatorsLaundries)
      .where(eq(operatorsLaundries.laundryId, laundryId))
      .leftJoin(users, eq(operatorsLaundries.operatorId, users.id))
      .leftJoin(laundries, eq(operatorsLaundries.laundryId, laundries.id))
        .orderBy(desc(operatorsLaundries.id));


    return result.map((row) => ({...row.users, laundry: row.laundry?.name, laundryId: row.laundry?.id})) || null;
  }

  async createAssociation(operatorId: string, laundryId: string) {
    return await db
      .insert(operatorsLaundries)
      .values({ operatorId, laundryId });
  }

  async deleteAssociation(operatorId: string, laundryId: string) {
    await db
      .delete(operatorsLaundries)
      .where(
        and(
          eq(operatorsLaundries.operatorId, operatorId),
          eq(operatorsLaundries.laundryId, laundryId),
        ),
      );
  }

  async findLaundryIdByOperator(operatorId: string): Promise<string | null> {
    const result = await db
      .select()
      .from(operatorsLaundries)
      .where(eq(operatorsLaundries.operatorId, operatorId));

    return result[0]?.laundryId || null;
  }
}
