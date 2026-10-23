import { Request, Response } from 'express';
import { parse, uuidSchema } from '../../helpers/validation';
import { createOrderSchema, invoiceInputSchema, listOrdersSchema, paymentInputSchema, trackOrderSchema, updateOrderSchema } from './orders.schemas';
import { OrdersService } from './orders.service';

const service = new OrdersService();

export const ordersController = {
  async create(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    const input = parse(createOrderSchema, req.body);
    res.status(201).json(await service.create(req.auth, laundryId, input));
  },

  async update(req: Request, res: Response) {
    const orderId = parse(uuidSchema, req.params.orderId);
    const input = parse(updateOrderSchema, req.body);
    res.json(await service.update(req.auth, orderId, input));
  },

  async addPayment(req: Request, res: Response) {
    const orderId = parse(uuidSchema, req.params.orderId);
    res.status(201).json(await service.addPayment(req.auth, orderId, parse(paymentInputSchema, req.body)));
  },

  async voidPayment(req: Request, res: Response) {
    const orderId = parse(uuidSchema, req.params.orderId);
    const paymentId = parse(uuidSchema, req.params.paymentId);
    res.json(await service.voidPayment(req.auth, orderId, paymentId));
  },

  async issueInvoice(req: Request, res: Response) {
    const orderId = parse(uuidSchema, req.params.orderId);
    res.status(201).json(await service.issueInvoice(req.auth, orderId, parse(invoiceInputSchema, req.body ?? {})));
  },

  async get(req: Request, res: Response) {
    res.json(await service.get(req.auth, parse(uuidSchema, req.params.orderId)));
  },

  /** GET /order?laundryId=... (sem laundryId: todas as lavandarias do utilizador) */
  async list(req: Request, res: Response) {
    const laundryId = req.query.laundryId ? parse(uuidSchema, req.query.laundryId) : undefined;
    res.json(await service.list(req.auth, laundryId, parse(listOrdersSchema, req.query)));
  },

  async listByLaundry(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    res.json(await service.list(req.auth, laundryId, parse(listOrdersSchema, req.query)));
  },

  async track(req: Request, res: Response) {
    const { phone, code, laundryId } = parse(trackOrderSchema, req.query);
    res.json(await service.track(phone, code, laundryId));
  },
};
