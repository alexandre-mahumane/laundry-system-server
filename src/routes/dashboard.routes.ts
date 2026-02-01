import { Router } from 'express';
import { DashboardController } from '../modules/dashboard/dashboard.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';

const dashboardRoutes = Router();
const dashboardController = new DashboardController();

dashboardRoutes.get(
  '/alerts',
  authenticate,
  authorize(['admin']),
  (request, response) => dashboardController.getAlerts(request, response),
);

dashboardRoutes.get(
  '/quick-actions',
  authenticate,
  authorize(['admin']),
  (request, response) => dashboardController.getQuickActions(request, response),
);

export default dashboardRoutes;
