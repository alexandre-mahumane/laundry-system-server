import { Request, Response, Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { parse, uuidSchema } from '../../helpers/validation';
import { SubscriptionService } from './subscription.service';

const service = new SubscriptionService();
const router = Router();
router.use(authenticate);

/** Estado da subscrição, uso do plano e histórico de pagamentos do cliente. */
router.get('/me', authorize('admin'), async (req: Request, res: Response) => {
  res.json(await service.getOverview(req.auth.id));
});

router.get('/payments/:paymentId/receipt', authorize('admin'), async (req: Request, res: Response) => {
  res.json(await service.getReceipt(parse(uuidSchema, req.params.paymentId), req.auth.id));
});

router.get('/plans', async (_req: Request, res: Response) => {
  res.json(await service.listPlans());
});

export default router;
