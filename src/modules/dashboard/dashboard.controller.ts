import { Request, Response } from 'express';
import { DashboardService } from './dashboard.service';

export class DashboardController {
  private dashboardService = new DashboardService();

  async getAlerts(req: Request, res: Response) {
    const userId = req.user.userId;
    const alerts = await this.dashboardService.getAlerts(userId);
    return res.status(200).json(alerts);
  }

  async getQuickActions(req: Request, res: Response) {
    const userId = req.user.userId;
    const actions = await this.dashboardService.getQuickActions(userId);
    return res.status(200).json(actions);
  }
}
