import { LaundryRepository } from '../../laundry/laundry.repository';
import { ReportsRepository } from '../../reports/reports.repository';
import { ClientRepository } from '../client.repository';
import cron from 'node-cron';

const clientRepository = new ClientRepository();
const laundryRepository = new LaundryRepository();
const reportsRepository = new ReportsRepository();

cron.schedule(
  '11 17 * * *',

  async () => {
    const now = new Date();
    now.toLocaleString('pt-PT');
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();
    // if (day == 1) {

    const reports = await reportsRepository.topClients(year, month, day);
    // reports.map(async (item: any) => {
    //   const data = await clientRepository.saveTopMonthlyClients(
    //     item.laundryId,
    //     item.clientId,
    //     item.name,
    //     item.phone,
    //     item.totalSpent,
    //     item.totalServices,
    //     `${month}-${year}`,
    //   );
    // });

    const serviceReports = await reportsRepository.topServices();
    serviceReports.map(async (item: any) => {
      console.log(item);
      const data = await laundryRepository.saveDataToGenerateServiceReports(
        item.name,
        item.laundry_id,
        `${month}-${year}`,
        item.id,
        item.price,
        item.total_service,
        item.total_gain,
        item.total_not_paid,
        item.total_paid,
      );

      console.log(data);
    });

    const monthReports = await reportsRepository.laundryReport();

    // monthReports.map(async (item: any) => {
    //   console.log(`${month}-${year}`);
    //   const dt = await laundryRepository.saveLaundryReport(
    //     item.laundry_id,
    //     item.total_gain,
    //     item.total_services,
    //     `${month}-${year}`,
    //   );
    // });
  },
  // },
);
