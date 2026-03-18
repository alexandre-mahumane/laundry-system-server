import { Router } from 'express';
import { OrdersController } from '../modules/orders/orders.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { asyncHandler } from '../helpers/asyncHandler';

const orderRouter = Router();
const ordersController = new OrdersController();

orderRouter.get(
  '/day-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return ordersController.ordersToday(request, response);
  }),
);

orderRouter.get(
  '/week-analytics/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return ordersController.ordersReceivedMoneyReportWeekly(request, response);
  }),
);
orderRouter.post(
  '/:laundryId',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request, response) => {
    return ordersController.createOrder(request, response);
  }),
);
orderRouter.put(
  '/:orderId',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request, response) => {
    return ordersController.updateOrder(request, response);
  }),
);
orderRouter.get(
  '/:orderId',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request, response) => {
    return ordersController.getOrderById(request, response);
  }),
);

orderRouter.get(
  '/operator/:operatorId',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request, response) => {
    return ordersController.getOrdersByOperatorId(request, response);
  }),
);
orderRouter.get(
  '/laundry/:laundryId',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request, response) => {
    return ordersController.getOrdersByLaundryId(request, response);
  }),
);

export default orderRouter;
