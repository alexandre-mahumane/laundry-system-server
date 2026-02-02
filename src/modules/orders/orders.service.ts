import { OrdersDto, OrderUpdateDto } from '../../types/orders.dto';
import { OrdersRepository } from './orders.repository';
import { LaundryService } from '../laundry/laundry.service';
import { NotFoundException } from '../../helpers/GlobalException/notfound.exception';
import { ClientService } from '../client/client.service';
import { LaundryServiceService } from '../services/laundry-service.service';
import cron from 'node-cron';
import { SmsService } from '../sms/sms.service';

export class OrdersService {
  private ordersRepository = new OrdersRepository();
  private laundryService = new LaundryService();
  private clientService = new ClientService();
  private services = new LaundryServiceService();
  private smsService = new SmsService();
  async createOrder(laundryId: string, userId: string, dto: OrdersDto) {
    await this.laundryService.findById(laundryId);

    const client = await this.clientService.findByPhone(
      laundryId,
      dto.client.phone,
    );

    let value: number = 0;

    for (const item of dto.order.serviceTypeId) {
      const service = await this.services.findById(item);
      value += service.price;
    }

    if (client?.length != 0) {
      const orderSaved = await this.ordersRepository.create(
        laundryId,
        userId,
        client[0].id,
        dto,
        value,
      );

      dto.order.serviceTypeId.map(async (id) => {
        await this.ordersRepository.saveOrderService(orderSaved.id, id);
      });

      return orderSaved;
    }

    const saveClient = await this.clientService.create(
      laundryId,
      userId,
      dto.client,
    );

    const orderSaved = await this.ordersRepository.create(
      laundryId,
      userId,
      saveClient.id,
      dto,
      value,
    );

    dto.order.serviceTypeId.map(async (id) => {
      await this.ordersRepository.saveOrderService(orderSaved.id, id);
    });

    return orderSaved;
  }

  async updateOrder(orderId: string, dto: OrderUpdateDto) {
    const existingOrder = await this.ordersRepository.findById(orderId);
    if (!existingOrder) {
      throw new NotFoundException('Pedido não encontrado');
    }

    const verifyServices = await this.ordersRepository.getOrderService(orderId);

    const servicesIdsComing = dto.serviceTypeId.sort();
    const servicesIdsExisting = verifyServices.sort();

    if (
      servicesIdsExisting.some(
        (item, index) => item.orderId !== servicesIdsComing[index],
      )
    ) {
      dto.serviceTypeId.map(async (id) => {
        await this.ordersRepository.saveOrderService(orderId, id);
      });
    }
    const result = await this.ordersRepository.update(orderId, dto);

    if (dto.status === 'ready' && existingOrder.status !== 'ready') {
       try {
         const client = await this.clientService.findById(existingOrder.clientId);
         if (client) {
             await this.smsService.sendOrderReadySms(
                 existingOrder.laundryId, 
                 client.phone, 
                 existingOrder.orderNumber
             );
         }
       } catch (error) {
         console.error('Failed to send SMS:', error);
       }
    }
    
    return result;
  }

  async getOrderById(orderId: string) {
    const order = await this.ordersRepository.findById(orderId);
    if (order == null) {
      throw new NotFoundException('Pedido não encontrado');
    }
    return order;
  }
  async getOrdersToday(orderId: string) {
    const order = await this.ordersRepository.getOrdersToday(orderId);

    return order[0];
  }
  async ordersReceivedMoneyReportWeekly(laundryId: string) {
    const order = await this.ordersRepository.ordersReceivedMoneyReportWeekly(
      laundryId,
    );

    return order;
  }

  async getOrdersByOperatorId(
    operatorId: string,
    page: number,
    limit: number,
    paymentStatus?: 'paid' | 'not_paid',
    status?: 'in_processing' | 'ready' | 'delivered',
  ) {
    return this.ordersRepository.findAllByOperatorId(
      operatorId,
      page,
      limit,
      paymentStatus,
      status,
    );
  }

  async getOrdersByLaundryId(
    laundryId: string,

    page: number = 1,
    limit: number = 10,
    phone?: string,
    status?: 'in_processing' | 'ready' | 'delivered',
    paymentStatus?: 'paid' | 'not_paid',
    startDate?: string,
    endDate?: string,
    orderNumber?: string,
  ) {
    return this.ordersRepository.findAllByLaundryId(
      laundryId,
      page,
      limit,
      phone,
      status,
      paymentStatus,
      startDate,
      endDate,
      orderNumber,
    );
  }

  // async getAll() {
  //   return this.ordersRepository.findAll();
  // }

  async dailyReportsSeed() {
    const now = new Date();
    now.toLocaleString('pt-PT');
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();
    const data = await this.ordersRepository.findAll(year, month, day);
    function pad2(num: number): string {
      return num < 10 ? `0${num}` : `${num}`;
    }

    const getDate = `${pad2(now.getDate())}-${pad2(
      now.getMonth() + 1,
    )}-${now.getFullYear()}`;

    data.map(async (item) => {
      await this.ordersRepository.saveOrdersDailyHistoric(
        item.laundryId,
        item.totalGain || 0,
        item.totalServices || 0,
        getDate,
      );
    });
  }

  async getOrdersByLaundryLast3Days(laundryId: string) {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    
    const startDate = threeDaysAgo.toISOString().split('T')[0];
    const endDate = new Date().toISOString().split('T')[0];
    
    const result = await this.ordersRepository.findAllByLaundryId(
      laundryId,
      1,
      1000,
      undefined,
      undefined,
      undefined,
      startDate,
      endDate
    );
    
    return result.data || [];
  }

  async getPendingOrdersByLaundry(laundryId: string) {
    const result = await this.ordersRepository.findAllByLaundryId(
      laundryId,
      1,
      1000,
      undefined,
      'in_processing',
      undefined
    );
    
    return result.data || [];
  }
}
