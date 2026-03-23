import z from 'zod';
import { orderStatusEnumZod, paymentStatusEnumZod } from './enums';
import { clientZod } from './client.dto';

const orderData = z.object({
  description: z.string().optional(),
  service: z.array(z.object({
    id: z.string(),
    quantity: z.number(),
    price: z.number(),
    description: z.string().optional(),
  })),
  paymentStatus: paymentStatusEnumZod,
  status: orderStatusEnumZod,
});
const orders = z.object({
  client: clientZod,
  order: orderData,
});

export type OrdersDto = z.infer<typeof orders>;
export type OrderUpdateDto = z.infer<typeof orderData>;
