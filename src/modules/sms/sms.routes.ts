import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { optionalText, parse } from '../../helpers/validation';
import { access } from '../access/access.service';
import { distributeSms, purchasePack, walletSummary } from './sms.service';

const distributeSchema = z.object({
  laundryId: z.uuid('Selecione a lavandaria.'),
  // Positivo = dar SMS à lavandaria; negativo = devolver à carteira
  amount: z.coerce.number().int().refine((v) => v !== 0, 'A quantidade não pode ser zero.'),
});

const purchaseSchema = z.object({
  packId: z.uuid('Selecione um pacote de SMS.'),
  method: z.enum(['mpesa', 'emola', 'mkesh', 'bank_transfer', 'cash', 'other']),
  reference: optionalText(100),
});

const router = Router();
router.use(authenticate, authorize('admin'), requireActiveSubscription);

router.get('/wallet', async (req: Request, res: Response) => {
  res.json(await walletSummary(req.auth.id));
});

router.post('/purchases', async (req: Request, res: Response) => {
  const input = parse(purchaseSchema, req.body);
  res.status(201).json(await purchasePack(req.auth.id, input));
});

router.post('/distribute', async (req: Request, res: Response) => {
  const { laundryId, amount } = parse(distributeSchema, req.body);
  await access.laundry(req.auth, laundryId);
  res.json(await distributeSms(req.auth.id, laundryId, amount));
});

export default router;
