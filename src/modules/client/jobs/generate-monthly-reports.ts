import { LaundryRepository } from '../../laundry/laundry.repository';
import { ReportsRepository } from '../../reports/reports.repository';
import { ClientRepository } from '../client.repository';
import cron from 'node-cron';

const clientRepository = new ClientRepository();
const laundryRepository = new LaundryRepository();
const reportsRepository = new ReportsRepository();

cron.schedule(
  '47 12 * * *',

  async () => {
    const now = new Date();
    now.toLocaleString('pt-PT');
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();
    // if (day == 1) {

    const reports = await reportsRepository.topClients(year, month, day);
    console.log(reports);
    reports.map(async (item: any) => {
      const data = await clientRepository.saveTopMonthlyClients(
        item.laundryId,
        item.clientId,
        item.name,
        item.phone,
        item.totalSpent,
        item.totalServices,
        `${day}-${month}-${year}`,
      );

      console.log(data);
    });
  },
  // },
);
