import { Request, Response, Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { parse, uuidSchema } from '../../helpers/validation';
import { quoteSchema } from '../platform/platform.schemas';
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

/** O próprio cliente gera a cotação do plano que quer pagar. */
router.post('/quotes', authorize('admin'), async (req: Request, res: Response) => {
  const { planId, months } = parse(quoteSchema.pick({ planId: true, months: true }), req.body);
  res.status(201).json(await service.createQuote(req.auth.id, req.auth.id, { planId, months }));
});

router.get('/quotes/:quoteId', authorize('admin'), async (req: Request, res: Response) => {
  res.json(await service.getQuote(parse(uuidSchema, req.params.quoteId), req.auth.id));
});

router.get('/plans', async (_req: Request, res: Response) => {
  res.json(await service.listPlans());
});

export default router;
