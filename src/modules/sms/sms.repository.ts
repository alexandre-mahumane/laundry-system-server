import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { smsAllocation, smsWalletCustomer } from '../../db/schemasPath';

export class SmsRepository {
  async findWalletByAdminId(adminId: string) {
    const result = await db
      .select()
      .from(smsWalletCustomer)
      .where(eq(smsWalletCustomer.adminId, adminId));
    return result[0] || null;
  }

  async createWallet(adminId: string) {
    const result = await db
      .insert(smsWalletCustomer)
      .values({ adminId, totalBalance: 0 })
      .returning();
    return result[0];
  }

  async updateWalletBalance(walletId: string, newBalance: number) {
    const result = await db
      .update(smsWalletCustomer)
      .set({ totalBalance: newBalance })
      .where(eq(smsWalletCustomer.id, walletId))
      .returning();
    return result[0];
  }

  async findAllocationByCompanyId(companyId: string) {
    const result = await db
      .select()
      .from(smsAllocation)
      .where(eq(smsAllocation.companyId, companyId));
    return result[0] || null;
  }
  
  async findAllocationByWalletAndCompany(walletId: string, companyId: string) {
      const result = await db
        .select()
        .from(smsAllocation)
        .where(and(eq(smsAllocation.walletId, walletId), eq(smsAllocation.companyId, companyId)));
      return result[0] || null;
    }

  async createAllocation(walletId: string, companyId: string) {
    const result = await db
      .insert(smsAllocation)
      .values({ walletId, companyId, smsAllocated: 0, smsConsumed: 0 })
      .returning();
    return result[0];
  }

  async updateAllocation(
    allocationId: string,
    smsAllocated: number,
    smsConsumed: number,
  ) {
    const result = await db
      .update(smsAllocation)
      .set({ smsAllocated, smsConsumed })
      .where(eq(smsAllocation.id, allocationId))
      .returning();
    return result[0];
  }
  
  async incrementConsumed(allocationId: string) {
      const result = await db.update(smsAllocation)
        .set({ smsConsumed: sql`${smsAllocation.smsConsumed} + 1` })
        .where(eq(smsAllocation.id, allocationId))
        .returning();
      return result[0];
  }

  async getAggregatedStats(walletId: string) {
      const result = await db.execute(sql`
        SELECT 
            COALESCE(SUM(sms_allocated), 0)::int as total_allocated,
            COALESCE(SUM(sms_consumed), 0)::int as total_consumed
        FROM sms_allocation
        WHERE wallet_id = ${walletId}
      `);
      return result.rows[0];
  }
}
