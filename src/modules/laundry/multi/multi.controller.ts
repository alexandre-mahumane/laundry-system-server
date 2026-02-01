import { Request, Response } from 'express';
import { MultiService } from './multi.service';

export class MultiController {
  private service = new MultiService();

  async getAll(request: Request, response: Response) {
    const adminId = request.user?.userId;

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
  async getTopLaundries(request: Request, response: Response) {
    const adminId  = request.user?.userId;

    const result = await this.service.getTopLaundries(adminId);

    return response.status(200).json(result);
  }
  async getLaundries(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.getLaundries(adminId);

    return response.status(200).json(result);
  }
  async getLaundriesCards(request: Request, response: Response) {
    const adminId = request.user?.userId;

    const result = await this.service.getLaundriesCards(adminId);

    return response.status(200).json(result[0]);
  }
  async reportsCard(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.reportsCard(adminId);

    return response.status(200).json(result);
  }
  async monthlyEvolution(request: Request, response: Response) {
    const adminId = request.user?.userId;
    
    if (!adminId) {
      return response.status(401).json({ error: 'User not authenticated' });
    }
    
    const { laundryId } = request.query;
    const result = await this.service.monthlyEvolution(
      adminId,
      laundryId as string,
    );

    return response.status(200).json(result);
  }
  async getLaundriesProfit(request: Request, response: Response) {
    const { adminId } = request.params;

    const result = await this.service.getLaundriesProfit(adminId);

    return response.status(200).json(result);
  }

  async getAnalyticsService(req: Request, res: Response) {
    const { month, year } = req.query;
    const { adminId } = req.params;

    const result = await this.service.getAnalyticsService(
      adminId,

      Number(month),
      Number(year),
    );

    return res.status(200).json(result);
  }

  async getOrdersPerDay(request: Request, response: Response) {
    const adminId = request.user?.userId;
    
    if (!adminId) {
      return response.status(401).json({ error: 'User not authenticated' });
    }

    const result = await this.service.getOrdersPerDay(adminId);

    return response.status(200).json(result);
  }

  async getOperatorPerformance(request: Request, response: Response) {
    const adminId = request.user?.userId;
    
    if (!adminId) {
      return response.status(401).json({ error: 'User not authenticated' });
    }

    const result = await this.service.getOperatorPerformance(adminId);

    return response.status(200).json(result);
  }

  async getLaundryServicePerformance(request: Request, response: Response) {
    const adminId = request.user?.userId;
    
    if (!adminId) {
      return response.status(401).json({ error: 'User not authenticated' });
    }

    const result = await this.service.getLaundryServicePerformance(adminId);

    return response.status(200).json(result);
  }
}
