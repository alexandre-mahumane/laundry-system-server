import { MultiRepository } from './multi.repository';

export class MultiService {
  private repository = new MultiRepository();

  async getAll(adminId: string) {
    return this.repository.getTotal(adminId);
  }
  async getTotalProfit(adminId: string) {
    return this.repository.getTotalProfit(adminId);
  }
}
