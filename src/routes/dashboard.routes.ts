import { Router } from 'express';
import { DashboardController } from '../modules/dashboard/dashboard.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { asyncHandler } from '../helpers/asyncHandler';

const dashboardRoutes = Router();
const dashboardController = new DashboardController();

dashboardRoutes.get(
  '/alerts',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return dashboardController.getAlerts(request, response);
  }),
);

dashboardRoutes.get(
  '/quick-actions',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return dashboardController.getQuickActions(request, response);
  }),
);

export default dashboardRoutes;
