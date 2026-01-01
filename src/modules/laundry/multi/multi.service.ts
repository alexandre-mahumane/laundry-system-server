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
}
