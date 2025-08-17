import { Request, Response } from 'express';
import { OrdersService } from './orders.service';
import { OrdersDto } from '../../types/orders.dto';

export class OrdersController {
  private ordersService = new OrdersService();

  async createOrder(req: Request, res: Response) {
    const { laundryId } = req.params;
    const operatorId: string = req.user.userId;
    console.log(req)
    const dto: OrdersDto = req.body;
    await this.ordersService.createOrder(laundryId, operatorId, dto);
    return res.status(201).json({ message: 'Order created successfully' });
  }
 
  updateOrder = async (req: Request, res: Response) => {
    const { orderId } = req.params;

    await this.ordersService.updateOrder(orderId, req.body.order);
    return res.status(200).json({ message: 'Order updated successfully' });
  };

  getOrderById = async (req: Request, res: Response) => {
    const { orderId } = req.params;
    const order = await this.ordersService.getOrderById(orderId);
    return res.status(200).json(order);
  };

  async getOrdersByOperatorId(req: Request, res: Response) {
    const { operatorId } = req.params;
    const { page = 1, limit = 10, status, paymentStatus } = req.query;
    const orders = await this.ordersService.getOrdersByOperatorId(
      operatorId,
      Number(page),
      Number(limit),
      paymentStatus as 'paid' | 'not_paid',
      status as 'in_processing' | 'ready' | 'delivered',
    );
    return res.status(200).json(orders);
  }

  async getOrdersByLaundryId(req: Request, res: Response) {
    const { laundryId } = req.params;
    const {
      page = 1,
      limit = 10, 
      status,
      phone,
      paymentStatus,
      startDate,
      endDate,
      orderNumber,

    } = req.query;
    const orders = await this.ordersService.getOrdersByLaundryId(
      laundryId,

      Number(page),
      Number(limit),
      phone as string,
      status as 'in_processing' | 'ready' | 'delivered',
      paymentStatus as 'paid' | 'not_paid',
      startDate as string,
      endDate as string,
      orderNumber as string

    );
    return res.status(200).json(orders);
  }

  // async getAll(req: Request, res: Response) {
  //   return res.status(200).json(await this.ordersService.getAll());
  // }
  async ordersToday(req: Request, res: Response) {
    const { laundryId } = req.params;

    return res
      .status(200)
      .json(await this.ordersService.getOrdersToday(laundryId));
  }
  async ordersReceivedMoneyReportWeekly(req: Request, res: Response) {
    const { laundryId } = req.params;

    return res
      .status(200)
      .json(
        await this.ordersService.ordersReceivedMoneyReportWeekly(laundryId),
      );
  }
}
