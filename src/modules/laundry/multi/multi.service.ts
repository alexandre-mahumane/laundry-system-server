import { MultiRepository } from './multi.repository';

export class MultiService {
  private repository = new MultiRepository();

  async getAll(adminId: string) {
    return this.repository.getTotal(adminId);
  }
  async getTotalProfit(adminId: string) {
    return this.repository.getTotalProfit(adminId);
  }
  async getOrdersToday(adminId: string) {
    return this.repository.getOrdersToday(adminId);
  }
  async getTotalProfitAggregated(adminId: string) {
    return this.repository.getTotalProfitAggregated(adminId);
  }
  async getTopLaundries(adminId: string) {
    return this.repository.getTopLaundries(adminId);
  }
  async getLaundries(adminId: string) {
    return this.repository.getLaundries(adminId);
  }
  async getLaundriesCards(adminId: string) {
    return this.repository.getLaundriesCards(adminId);
  }
  async reportsCard(adminId: string) {
    return this.repository.reportsCard(adminId);
  }
  async monthlyEvolution(adminId: string, laundryId?: string) {
    return this.repository.monthlyEvolution(adminId, laundryId);
  }
  async getLaundriesProfit(adminId: string) {
    return this.repository.getLaundriesProfit(adminId);
  }
  async getAnalyticsService(laundryId: string, month?: number, year?: number) {
    return await this.repository.getAnalyticsService(laundryId, month, year);
  }
  async getOrdersPerDay(adminId: string) {
    return await this.repository.getOrdersPerDay(adminId);
  }

  async getOperatorPerformance(adminId: string) {
    return await this.repository.getOperatorPerformance(adminId);
  }

  async getLaundryServicePerformance(adminId: string) {
    return await this.repository.getLaundryServicePerformance(adminId);
  }
}
