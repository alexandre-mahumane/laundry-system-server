import { Router } from 'express';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { clientsController } from './clients.controller';

const router = Router();
router.use(authenticate, authorize('admin', 'operator', 'staff'), requireActiveSubscription);

router.get('/laundry/:laundryId', clientsController.list);
router.get('/phone/:laundryId/:phone', clientsController.findByPhone);
router.post('/laundry/:laundryId', clientsController.create);
router.get('/:clientId', clientsController.get);
router.put('/:clientId', clientsController.update);

export default router;
