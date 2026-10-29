import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { BadRequestError } from '../../helpers/errors';
import { optionalText, parse } from '../../helpers/validation';
import { getVapidPublicKey, removeSubscription, saveSubscription } from './push.service';

const subscribeSchema = z.object({
  endpoint: z.string().url('Endpoint inválido.'),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  userAgent: optionalText(300),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url('Endpoint inválido.'),
});

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/vapid-public-key', (_req: Request, res: Response) => {
  const publicKey = getVapidPublicKey();
  if (!publicKey) throw new BadRequestError('Notificações push não estão configuradas no servidor.');
  res.json({ publicKey });
});

router.post('/subscribe', async (req: Request, res: Response) => {
  if (!getVapidPublicKey()) throw new BadRequestError('Notificações push não estão configuradas no servidor.');
  const input = parse(subscribeSchema, req.body);
  const row = await saveSubscription(req.auth.id, {
    endpoint: input.endpoint,
    keys: input.keys,
    userAgent: input.userAgent ?? req.get('user-agent') ?? undefined,
  });
  res.status(201).json({ id: row.id });
});

router.delete('/subscribe', async (req: Request, res: Response) => {
  const { endpoint } = parse(unsubscribeSchema, req.body);
  await removeSubscription(req.auth.id, endpoint);
  res.status(204).send();
});

export default router;
