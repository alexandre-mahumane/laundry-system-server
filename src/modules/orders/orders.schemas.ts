import { z } from 'zod';
import { moneySchema, optionalText, paginationSchema, phoneSchema } from '../../helpers/validation';

export const orderStatusSchema = z.enum(['in_processing', 'ready', 'delivered', 'cancelled']);
export const paymentStatusSchema = z.enum(['not_paid', 'paid']);

export const createOrderSchema = z.object({
  client: z.object({
    name: z.string().trim().min(2, 'Indique o nome do cliente.').max(100),
    phone: phoneSchema,
    email: z.email('Email inválido.').optional().or(z.literal('').transform(() => undefined)),
  }),
  order: z.object({
    description: optionalText(500),
    paymentStatus: paymentStatusSchema.default('not_paid'),
    services: z
      .array(
        z.object({
          id: z.uuid('Serviço inválido.'),
          quantity: z.coerce.number().int('A quantidade deve ser um número inteiro.').min(1).max(1000),
          // Preço unitário. Se omitido, usa o preço do serviço.
          unitPrice: moneySchema.optional(),
          description: optionalText(255),
        }),
      )
      .min(1, 'Adicione pelo menos um serviço.'),
  }),
});

export const updateOrderSchema = z
  .object({
    status: orderStatusSchema.optional(),
    paymentStatus: paymentStatusSchema.optional(),
    description: optionalText(500),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), 'Nada para atualizar.');

export const listOrdersSchema = paginationSchema.extend({
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  search: z.string().trim().max(50).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  operatorId: z.uuid().optional(),
  clientId: z.uuid().optional(),
});

export const trackOrderSchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().max(30).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
