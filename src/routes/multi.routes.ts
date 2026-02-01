import express from 'express';
import { MultiController } from '../modules/laundry/multi/multi.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';

const multiRoutes = express.Router();

const controller = new MultiController();

multiRoutes.get(
  '/all',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getAll(request, response);
  },
);
multiRoutes.get(
  '/profit/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getTotalProfit(request, response);
  },
);
multiRoutes.get(
  '/report-cards/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.reportsCard(request, response);
  },
);
multiRoutes.get(
  '/monthly-report',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.monthlyEvolution(request, response);
  },
);
multiRoutes.get(
  '/laundries-profit-now/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.monthlyEvolution(request, response);
  },
);
multiRoutes.get(
  '/service-analytics/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getAnalyticsService(request, response);
  },
);
multiRoutes.get(
  '/orders-today/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getOrdersToday(request, response);
  },
);
multiRoutes.get(
  '/profit/all/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getTotalProfitAggregated(request, response);
  },
);
multiRoutes.get(
  '/top-laundries',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getTopLaundries(request, response);
  },
);
multiRoutes.get(
  '/laundries/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getLaundries(request, response);
  },
);
multiRoutes.get(
  '/laundries-cards',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getLaundriesCards(request, response);
  },
);

multiRoutes.get(
  '/orders-per-day',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getOrdersPerDay(request, response);
  },
);

multiRoutes.get(
  '/operator-performance',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getOperatorPerformance(request, response);
  },
);

multiRoutes.get(
  '/laundry-service-performance',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    controller.getLaundryServicePerformance(request, response);
  },
);

export default multiRoutes;
