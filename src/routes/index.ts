import { Router } from 'express';
import { rateLimit } from '../middleware/rate-limit.middleware';
import analyticsRoutes from '../modules/analytics/analytics.routes';
import authRoutes from '../modules/auth/auth.routes';
import cashRoutes from '../modules/cash/cash.routes';
import clientRoutes from '../modules/clients/clients.routes';
import expenseRoutes from '../modules/expenses/expenses.routes';
import invoiceRoutes from '../modules/invoices/invoices.routes';
import laundryRoutes from '../modules/laundry/laundry.routes';
import operatorRoutes from '../modules/operators/operators.routes';
import { ordersController } from '../modules/orders/orders.controller';
import orderRoutes from '../modules/orders/orders.routes';
import platformRoutes from '../modules/platform/platform.routes';
import serviceRoutes from '../modules/services/services.routes';
import smsRoutes from '../modules/sms/sms.routes';
import pushRoutes from '../modules/notifications/push.routes';
import subscriptionRoutes from '../modules/subscription/subscription.routes';

const api = Router();

api.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Público: o cliente final acompanha o pedido
api.get('/public/track', rateLimit({ windowMs: 60_000, max: 20 }), ordersController.track);
api.get('/public/track-by-token', rateLimit({ windowMs: 60_000, max: 30 }), ordersController.trackByToken);

api.use('/auth', authRoutes);
api.use('/subscription', subscriptionRoutes);
api.use('/platform', platformRoutes);
api.use('/laundry', laundryRoutes);
api.use('/operator', operatorRoutes);
api.use('/client', clientRoutes);
api.use('/order', orderRoutes);
api.use('/service', serviceRoutes);
api.use('/analytics', analyticsRoutes);
api.use('/sms', smsRoutes);
api.use('/notifications/push', pushRoutes);
api.use('/expenses', expenseRoutes);
api.use('/cash', cashRoutes);
api.use('/invoices', invoiceRoutes);

export default api;
