import { Request, Response } from 'express';
import { MultiService } from './multi.service';

export class MultiController {
  private service = new MultiService();

  async getAll(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.getAll(adminId);

    return response.status(200).json(result);
  }
  async getTotalProfit(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.getTotalProfit(adminId);

    return response.status(200).json(result);
  }
  async getOrdersToday(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.getOrdersToday(adminId);

    return response.status(200).json(result);
  }
  async getTotalProfitAggregated(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.getTotalProfitAggregated(adminId);

    return response.status(200).json(result);
  }
}
