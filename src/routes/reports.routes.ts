import { Router } from 'express';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { ReportsController } from '../modules/reports/reports.controller';

const reportsRoute = Router();

const reportsController = new ReportsController();

reportsRoute.get(
  '/laundry/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.laundryReports(request, response);
  },
);
reportsRoute.get(
  '/months-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.getMonthsUntilNow(request, response);
  },
);
reportsRoute.get(
  '/orders-growth/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.ordersThisMonthVsLastMonth(request, response);
  },
);
reportsRoute.get(
  '/service-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.getAnalyticsService(request, response);
  },
);
reportsRoute.get(
  '/profit-growth/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.profitThisMonthVsLastMonth(request, response);
  },
);
reportsRoute.get(
  '/this-month-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.getMonthAnalytics(request, response);
  },
);
reportsRoute.get(
  '/today-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.getTodayAnalytics(request, response);
  },
);
reportsRoute.get(
  '/top/clients/month/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.topClientsMonth(request, response);
  },
);
reportsRoute.get(
  '/top/employees/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.topEmployees(request, response);
  },
);
reportsRoute.get(
  '/top/weekly-day/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.topWeeklyDayReports(request, response);
  },
);
reportsRoute.get(
  '/top/services/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    reportsController.topServiceReports(request, response);
  },
);
reportsRoute.get(
  '/client/:laundryId/:clientId',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    reportsController.clientReport(request, response);
  },
);

export default reportsRoute;
