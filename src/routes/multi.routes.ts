import express from 'express';
import { MultiController } from '../modules/laundry/multi/multi.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';

const multiRoutes = express.Router();

const controller = new MultiController();

multiRoutes.get(
  '/all/:adminId',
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

export default multiRoutes;
