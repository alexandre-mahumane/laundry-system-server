import { Request, Response } from 'express';
import { ReportsService } from './reports.service';

export class ReportsController {
  private reportsService = new ReportsService();

  // async topClients(req: Request, res: Response) {
  //   const { laundryId } = req.params;
  //   const groupBy = req.query.groupBy as unknown as
  //     | 'totalSpent'
  //     | 'totalService';

  //   const result = await this.reportsService.topClients(laundryId, groupBy);

  //   return res.status(200).json(result);
  // }
  async topClientsMonth(req: Request, res: Response) {
    const { laundryId } = req.params;
    const orderBy = req.query.orderBy as unknown as
      | 'totalSpent'
      | 'totalService';

    const result = await this.reportsService.topClientsMonth(
      laundryId,
      orderBy,
    );

    return res.status(200).json(result);
  }
  async topEmployees(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.topEmployees(laundryId);

    return res.status(200).json(result);
  }
  async topWeeklyDayReports(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.topWeeklyDayReports(laundryId);

    return res.status(200).json(result);
  }
  async topServiceReports(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.topServiceReports(laundryId);

    return res.status(200).json(result);
  }
  async laundryReports(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.laundryReports(laundryId);

    return res.status(200).json(result);
  }
  async getMonthsUntilNow(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.getMonthsUntilNow(laundryId);

    return res.status(200).json(result);
  }
  async getTodayAnalytics(req: Request, res: Response) {
    const { laundryId } = req.params;
    const result = await this.reportsService.getTodayAnalytics(laundryId);

    return res.status(200).json(result);
  }
  async getMonthAnalytics(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.getMonthAnalytics(laundryId);

    return res.status(200).json(result[0]);
  }
  async ordersThisMonthVsLastMonth(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.ordersThisMonthVsLastMonth(
      laundryId,
    );

    return res.status(200).json(result);
  }
  async getAnalyticsService(req: Request, res: Response) {
    const { month, year } = req.query;
    const { laundryId } = req.params;

    const result = await this.reportsService.getAnalyticsService(
      laundryId,

      Number(month),
      Number(year),
    );

    return res.status(200).json(result);
  }
  async profitThisMonthVsLastMonth(req: Request, res: Response) {
    const { laundryId } = req.params;

    const result = await this.reportsService.profitThisMonthVsLastMonth(
      laundryId,
    );

    return res.status(200).json(result);
  }

  async clientReport(req: Request, res: Response) {
    const { laundryId, clientId } = req.params;

    const result = await this.reportsService.ClientReports(laundryId, clientId);

    return res.status(200).json(result);
  }
}
