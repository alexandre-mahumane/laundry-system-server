import { Router } from 'express';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { ordersController } from './orders.controller';

const router = Router();
router.use(authenticate, authorize('admin', 'operator', 'staff'), requireActiveSubscription);

router.get('/', ordersController.list);
router.get('/laundry/:laundryId', ordersController.listByLaundry);
router.post('/laundry/:laundryId', ordersController.create);
router.get('/:orderId', ordersController.get);
router.get('/:orderId/qr-token', ordersController.getQrToken);
router.put('/:orderId', ordersController.update);
router.post('/:orderId/payments', ordersController.addPayment);
router.delete('/:orderId/payments/:paymentId', ordersController.voidPayment);
router.post('/:orderId/invoice', ordersController.issueInvoice);

export default router;
