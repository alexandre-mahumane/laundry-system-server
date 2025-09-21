import { ReportsRepository } from './reports.repository';

export class ReportsService {
  private reportsRepository = new ReportsRepository();

  // async topClients(laundryId: string, groupBy: 'totalSpent' | 'totalService') {
  //   return await this.reportsRepository.topClients(laundryId, groupBy);
  // }
  async topEmployees(laundryId: string) {
    return await this.reportsRepository.topEmployees(laundryId);
  }
  async ClientReports(laundryId: string, clientId: string) {
    return await this.reportsRepository.clientReport(laundryId, clientId);
  }
  async topClientsMonth(
    laundryId: string,
    orderBy: 'totalSpent' | 'totalService',
  ) {
    return await this.reportsRepository.topMonthlyClientsByLaundry(
      laundryId,
      orderBy,
    );
  }
  async topWeeklyDayReports(laundryId: string) {
    return await this.reportsRepository.topWeeklyDay(laundryId);
  }
  async topServiceReports(laundryId: string) {
    return await this.reportsRepository.topServicesByLaundry(laundryId);
  }
  async laundryReports(laundryId: string) {
    return await this.reportsRepository.laundryReportById(laundryId);
  }
  async getMonthsUntilNow(laundryId: string) {
    return await this.reportsRepository.getMonthsUntilNow(laundryId);
  }
  async getTodayAnalytics(laundryId: string) {
    return await this.reportsRepository.getTodayAnalytics(laundryId);
  }
  async getMonthAnalytics(laundryId: string) {
    return await this.reportsRepository.getMonthAnalytics(laundryId);
  }
  async ordersThisMonthVsLastMonth(laundryId: string) {
    return await this.reportsRepository.ordersThisMonthVsLastMonth(laundryId);
  }
  async profitThisMonthVsLastMonth(laundryId: string) {
    return await this.reportsRepository.profitThisMonthVsLastMonth(laundryId);
  }
  async getAnalyticsService(laundryId: string, month?: number, year?: number) {
    return await this.reportsRepository.getAnalyticsService(
      laundryId,
      month,
      year,
    );
  }
}
