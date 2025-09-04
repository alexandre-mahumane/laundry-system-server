import { Router } from 'express';
import { OrdersController } from '../modules/orders/orders.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';

const orderRouter = Router();
const ordersController = new OrdersController();

orderRouter.get(
  '/day-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    ordersController.ordersToday(request, response);
  },
);
orderRouter.get(
  '/week-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    ordersController.ordersReceivedMoneyReportWeekly(request, response);
  },
);
orderRouter.post(
  '/:laundryId/:operatorId',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    ordersController.createOrder(request, response);
  },
);
orderRouter.put(
  '/:orderId',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    ordersController.updateOrder(request, response);
  },
);
orderRouter.get(
  '/:orderId',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    ordersController.getOrderById(request, response);
  },
);

orderRouter.get(
  '/operator/:operatorId',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    ordersController.getOrdersByOperatorId(request, response);
  },
);
orderRouter.get(
  '/laundry/:laundryId',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    ordersController.getOrdersByLaundryId(request, response);
  },
);

export default orderRouter;
