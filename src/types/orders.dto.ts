import z from 'zod';
import { orderStatusEnumZod, paymentStatusEnumZod } from './enums';
import { clientZod } from './client.dto';

const orderData = z.object({
  description: z.string().optional(),
  serviceTypeId: z.array(z.string()),
  paymentStatus: paymentStatusEnumZod,
  status: orderStatusEnumZod,
});
const orders = z.object({
  client: clientZod,
  order: orderData,
});

export type OrdersDto = z.infer<typeof orders>;
export type OrderUpdateDto = z.infer<typeof orderData>;
