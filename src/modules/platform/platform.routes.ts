import { Request, Response, Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { parse, uuidSchema } from '../../helpers/validation';
import { SubscriptionService } from '../subscription/subscription.service';
import {
  createTenantSchema,
  listTenantsSchema,
  paymentSchema,
  planSchema,
  quoteSchema,
  smsCreditSchema,
  smsPackSchema,
  updateSubscriptionSchema,
  updateTenantSchema,
} from './platform.schemas';
import { PlatformService } from './platform.service';
import { listPacks, savePack } from '../sms/sms.service';

const platform = new PlatformService();
const subscriptions = new SubscriptionService();

// Área do dono do SaaS (staff)
const router = Router();
router.use(authenticate, authorize('staff'));

router.get('/overview', async (_req: Request, res: Response) => {
  res.json(await platform.overview());
});

router.get('/tenants', async (req: Request, res: Response) => {
  res.json(await platform.listTenants(parse(listTenantsSchema, req.query)));
});

router.post('/tenants', async (req: Request, res: Response) => {
  res.status(201).json(await platform.createTenant(parse(createTenantSchema, req.body)));
});

router.get('/tenants/:adminId', async (req: Request, res: Response) => {
  res.json(await platform.getTenant(parse(uuidSchema, req.params.adminId)));
});

router.put('/tenants/:adminId', async (req: Request, res: Response) => {
  res.json(await platform.updateTenant(parse(uuidSchema, req.params.adminId), parse(updateTenantSchema, req.body)));
});

router.put('/tenants/:adminId/subscription', async (req: Request, res: Response) => {
  const adminId = parse(uuidSchema, req.params.adminId);
  await subscriptions.update(adminId, parse(updateSubscriptionSchema, req.body));
  res.json(await platform.getTenant(adminId));
});

router.post('/tenants/:adminId/payments', async (req: Request, res: Response) => {
  const adminId = parse(uuidSchema, req.params.adminId);
  const result = await subscriptions.registerPayment(req.auth.id, adminId, parse(paymentSchema, req.body));
  res.status(201).json(result);
});

router.post('/tenants/:adminId/quotes', async (req: Request, res: Response) => {
  const adminId = parse(uuidSchema, req.params.adminId);
  res.status(201).json(await subscriptions.createQuote(req.auth.id, adminId, parse(quoteSchema, req.body)));
});

router.get('/quotes/:quoteId', async (req: Request, res: Response) => {
  res.json(await subscriptions.getQuote(parse(uuidSchema, req.params.quoteId)));
});

router.post('/tenants/:adminId/sms', async (req: Request, res: Response) => {
  const { amount } = parse(smsCreditSchema, req.body);
  res.json(await platform.creditSms(parse(uuidSchema, req.params.adminId), amount));
});

router.get('/sms-packs', async (_req: Request, res: Response) => {
  res.json(await listPacks(false));
});

router.post('/sms-packs', async (req: Request, res: Response) => {
  res.status(201).json(await savePack(undefined, parse(smsPackSchema, req.body)));
});

router.put('/sms-packs/:packId', async (req: Request, res: Response) => {
  res.json(await savePack(parse(uuidSchema, req.params.packId), parse(smsPackSchema.partial(), req.body)));
});

router.get('/payments', async (_req: Request, res: Response) => {
  res.json(await platform.listPayments(200));
});

router.get('/payments/:paymentId/receipt', async (req: Request, res: Response) => {
  res.json(await subscriptions.getReceipt(parse(uuidSchema, req.params.paymentId)));
});

router.get('/plans', async (_req: Request, res: Response) => {
  res.json(await subscriptions.listPlans(true));
});

router.post('/plans', async (req: Request, res: Response) => {
  res.status(201).json(await platform.createPlan(parse(planSchema, req.body)));
});

router.put('/plans/:planId', async (req: Request, res: Response) => {
  res.json(await platform.updatePlan(parse(uuidSchema, req.params.planId), parse(planSchema.partial(), req.body)));
});

export default router;
