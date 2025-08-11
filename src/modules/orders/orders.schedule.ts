import cron from 'node-cron';
import { OrdersService } from './orders.service';

const ordersService = new OrdersService();

cron.schedule(
  '50 23 * * *',
  async () => {
    try {
      await ordersService.dailyReportsSeed();
    } catch (err) {
      console.error(err);
    }
  },
  {
    timezone: 'Africa/Maputo',
  },
);
