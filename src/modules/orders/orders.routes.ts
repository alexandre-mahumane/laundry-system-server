import { Router } from 'express';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { ordersController } from './orders.controller';

const router = Router();
router.use(authenticate, authorize('admin', 'operator', 'staff'), requireActiveSubscription);

router.get('/', ordersController.list);
router.get('/laundry/:laundryId', ordersController.listByLaundry);
router.post('/laundry/:laundryId', ordersController.create);
router.get('/:orderId', ordersController.get);
router.put('/:orderId', ordersController.update);

export default router;
