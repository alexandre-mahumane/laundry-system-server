import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { addToDateString } from '../../helpers/dates';
import { BadRequestError } from '../../helpers/errors';
import { formatMzn } from '../../helpers/money';
import { parse } from '../../helpers/validation';
import { access } from '../access/access.service';
import { AnalyticsRepository } from './analytics.repository';
import { periodSchema, resolvePeriod } from './period';

const repository = new AnalyticsRepository();

const querySchema = periodSchema.extend({ laundryId: z.uuid().optional() });

const change = (current: number, previous: number) =>
  previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;

/** Lavandarias no âmbito do pedido: uma específica (se indicada) ou todas as do utilizador. */
async function scope(req: Request) {
  const query = parse(querySchema, req.query);
  const period = resolvePeriod(query);
  const response = {
    from: period.from,
    to: addToDateString(period.to, { days: -1 }),
    previousFrom: period.previousFrom,
    previousTo: addToDateString(period.previousTo, { days: -1 }),
    granularity: period.granularity,
  };

  if (query.laundryId) {
    await access.laundry(req.auth, query.laundryId);
    return { laundryIds: [query.laundryId], period, response };
  }
  const laundryIds = await access.laundryIds(req.auth);
  if (laundryIds === null) throw new BadRequestError('Indique a lavandaria.');
  return { laundryIds, period, response };
}

const router = Router();
router.use(authenticate, authorize('admin', 'staff'), requireActiveSubscription);

/**
 * Indicadores principais.
 * - billed (faturado): soma dos pedidos criados no período (exceto cancelados)
 * - received (recebido): soma dos pedidos pagos no período (data do pagamento)
 * - outstanding (por receber): todos os pedidos não pagos até hoje
 */
router.get('/summary', async (req: Request, res: Response) => {
  const { laundryIds, period, response } = await scope(req);
  if (laundryIds.length === 0) return res.json(null);

  const s = await repository.summary(laundryIds, period);
  const avg = (billed: number, orders: number) => (orders > 0 ? Math.round((billed / orders) * 100) / 100 : 0);

  res.json({
    period: response,
    orders: { current: s.orders, previous: s.previous_orders, change: change(s.orders, s.previous_orders) },
    billed: { current: s.billed, previous: s.previous_billed, change: change(s.billed, s.previous_billed) },
    received: { current: s.received, previous: s.previous_received, change: change(s.received, s.previous_received) },
    averageTicket: {
      current: avg(s.billed, s.orders),
      previous: avg(s.previous_billed, s.previous_orders),
      change: change(avg(s.billed, s.orders), avg(s.previous_billed, s.previous_orders)),
    },
    newClients: { current: s.new_clients, previous: s.previous_new_clients, change: change(s.new_clients, s.previous_new_clients) },
    expenses: { current: s.expenses, previous: s.previous_expenses, change: change(s.expenses, s.previous_expenses) },
    // Lucro de caixa: recebido - despesas
    profit: {
      current: Math.round((s.received - s.expenses) * 100) / 100,
      previous: Math.round((s.previous_received - s.previous_expenses) * 100) / 100,
      change: change(s.received - s.expenses, s.previous_received - s.previous_expenses),
    },
    overdue: s.overdue,
    activeClients: s.active_clients,
    delivered: s.delivered,
    cancelled: s.cancelled,
    pipeline: { inProcessing: s.in_processing, ready: s.ready },
    outstanding: { amount: s.outstanding, orders: s.outstanding_orders },
  });
});

router.get('/timeseries', async (req: Request, res: Response) => {
  const { laundryIds, period, response } = await scope(req);
  res.json({ period: response, data: laundryIds.length ? await repository.timeseries(laundryIds, period) : [] });
});

router.get('/services', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  res.json(laundryIds.length ? await repository.services(laundryIds, period) : []);
});

router.get('/top-clients', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  res.json(laundryIds.length ? await repository.topClients(laundryIds, period) : []);
});

router.get('/operators', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  res.json(laundryIds.length ? await repository.operators(laundryIds, period) : []);
});

router.get('/laundries', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  const rows = laundryIds.length ? await repository.laundries(laundryIds, period) : [];
  res.json(rows.map((row: any) => ({ ...row, change: change(row.received, row.previous_received) })));
});

router.get('/payment-methods', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  res.json(laundryIds.length ? await repository.paymentMethods(laundryIds, period) : []);
});

router.get('/expenses', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  res.json(laundryIds.length ? await repository.expenseCategories(laundryIds, period) : []);
});

router.get('/weekdays', async (req: Request, res: Response) => {
  const { laundryIds, period } = await scope(req);
  res.json(laundryIds.length ? await repository.weekdays(laundryIds, period) : []);
});

/** Alertas operacionais calculados a partir dos pedidos. */
router.get('/alerts', async (req: Request, res: Response) => {
  const { laundryIds } = await scope(req);
  if (laundryIds.length === 0) return res.json([]);

  const health = await repository.health(laundryIds);
  const alerts: { type: 'warning' | 'info'; laundryId: string; laundryName: string; title: string; message: string }[] = [];

  for (const h of health) {
    const base = { laundryId: h.id, laundryName: h.name };
    if (h.overdue > 0) {
      alerts.push({ ...base, type: 'warning', title: 'Prazo ultrapassado', message: `${h.overdue} pedido(s) já passaram a data prometida ao cliente e ainda não estão prontos.` });
    }
    if (h.stuck_in_processing > 0) {
      alerts.push({ ...base, type: 'warning', title: 'Pedidos atrasados', message: `${h.stuck_in_processing} pedido(s) em processamento há mais de 3 dias.` });
    }
    if (h.ready_not_collected > 0) {
      alerts.push({ ...base, type: 'info', title: 'Roupa por levantar', message: `${h.ready_not_collected} pedido(s) prontos há mais de 7 dias sem levantamento.` });
    }
    if (h.old_outstanding > 0) {
      alerts.push({ ...base, type: 'warning', title: 'Entregues sem pagamento', message: `Há pedidos entregues por pagar no valor de ${formatMzn(h.old_outstanding)}.` });
    }
    if (h.orders_previous_7_days >= 5 && h.orders_last_7_days < h.orders_previous_7_days * 0.5) {
      alerts.push({
        ...base,
        type: 'warning',
        title: 'Queda de movimento',
        message: `${h.orders_last_7_days} pedidos nos últimos 7 dias contra ${h.orders_previous_7_days} na semana anterior.`,
      });
    }
  }
  res.json(alerts);
});

export default router;
