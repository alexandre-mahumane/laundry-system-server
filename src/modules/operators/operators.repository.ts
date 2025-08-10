import { and, eq, InferSelectModel } from 'drizzle-orm';
import { operatorsLaundries } from '../../db/schemasPath';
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

  async findAllOperatorsByLaundryId(
    laundryId: string,
  ): Promise<OperatorLaundry | null> {
    const result = await db
      .select()
      .from(operatorsLaundries)
      .where(eq(operatorsLaundries.laundryId, laundryId));

    return result[0] || null;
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
}
