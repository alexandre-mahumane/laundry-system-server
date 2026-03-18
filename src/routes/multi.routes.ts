import express from 'express';
import { MultiController } from '../modules/laundry/multi/multi.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { asyncHandler } from '../helpers/asyncHandler';

const multiRoutes = express.Router();

const controller = new MultiController();

multiRoutes.get(
  '/all',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getAll(request, response);
  }),
);
multiRoutes.get(
  '/profit/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getTotalProfit(request, response);
  }),
);
multiRoutes.get(
  '/report-cards/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.reportsCard(request, response);
  }),
);
multiRoutes.get(
  '/monthly-report',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.monthlyEvolution(request, response);
  }),
);
multiRoutes.get(
  '/laundries-profit-now/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.monthlyEvolution(request, response);
  }),
);
multiRoutes.get(
  '/service-analytics/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getAnalyticsService(request, response);
  }),
);
multiRoutes.get(
  '/orders-today/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getOrdersToday(request, response);
  }),
);
multiRoutes.get(
  '/profit/all/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getTotalProfitAggregated(request, response);
  }),
);
multiRoutes.get(
  '/top-laundries',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getTopLaundries(request, response);
  }),
);
multiRoutes.get(
  '/laundries/:adminId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getLaundries(request, response);
  }),
);
multiRoutes.get(
  '/laundries-cards',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getLaundriesCards(request, response);
  }),
);

multiRoutes.get(
  '/orders-per-day',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getOrdersPerDay(request, response);
  }),
);

multiRoutes.get(
  '/operator-performance',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getOperatorPerformance(request, response);
  }),
);

multiRoutes.get(
  '/laundry-service-performance',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return controller.getLaundryServicePerformance(request, response);
  }),
);

export default multiRoutes;
