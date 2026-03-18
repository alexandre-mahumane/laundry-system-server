import { Router } from 'express';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { ReportsController } from '../modules/reports/reports.controller';
import { asyncHandler } from '../helpers/asyncHandler';

const reportsRoute = Router();

const reportsController = new ReportsController();

reportsRoute.get(
  '/laundry/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.laundryReports(request, response);
  }),
);
reportsRoute.get(
  '/months-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.getMonthsUntilNow(request, response);
  }),
);
reportsRoute.get(
  '/orders-growth/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.ordersThisMonthVsLastMonth(request, response);
  }),
);
reportsRoute.get(
  '/service-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.getAnalyticsService(request, response);
  }),
);
reportsRoute.get(
  '/profit-growth/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.profitThisMonthVsLastMonth(request, response);
  }),
);
reportsRoute.get(
  '/this-month-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.getMonthAnalytics(request, response);
  }),
);
reportsRoute.get(
  '/today-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.getTodayAnalytics(request, response);
  }),
);
reportsRoute.get(
  '/top/clients/month/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.topClientsMonth(request, response);
  }),
);
reportsRoute.get(
  '/top/employees/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.topEmployees(request, response);
  }),
);
reportsRoute.get(
  '/top/weekly-day/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.topWeeklyDayReports(request, response);
  }),
);
reportsRoute.get(
  '/top/services/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return reportsController.topServiceReports(request, response);
  }),
);
reportsRoute.get(
  '/client/:laundryId/:clientId',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request, response) => {
    return reportsController.clientReport(request, response);
  }),
);

export default reportsRoute;
