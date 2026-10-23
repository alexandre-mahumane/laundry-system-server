import { z } from 'zod';
import { moneySchema, optionalText, paginationSchema, phoneSchema } from '../../helpers/validation';

export const orderStatusSchema = z.enum(['in_processing', 'ready', 'delivered', 'cancelled']);
export const paymentStatusSchema = z.enum(['not_paid', 'partial', 'paid']);
export const paymentMethodSchema = z.enum(['cash', 'mpesa', 'emola', 'mkesh', 'card', 'bank_transfer', 'other']);

const nuitSchema = z
  .string()
  .trim()
  .regex(/^\d{9}$/, 'O NUIT tem 9 dígitos.')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const paymentInputSchema = z.object({
  amount: moneySchema.refine((v) => v > 0, 'O valor deve ser maior que zero.'),
  method: paymentMethodSchema.default('cash'),
  reference: optionalText(100),
});

const orderDetailsSchema = {
  description: optionalText(500),
  dueDate: z.coerce.date().optional().nullable(),
  pieceCount: z.coerce.number().int().min(1).max(10_000).optional().nullable(),
  damageNotes: optionalText(1000),
};

export const createOrderSchema = z.object({
  client: z.object({
    name: z.string().trim().min(2, 'Indique o nome do cliente.').max(100),
    phone: phoneSchema,
    email: z.email('Email inválido.').optional().or(z.literal('').transform(() => undefined)),
    nuit: nuitSchema,
  }),
  order: z.object({
    ...orderDetailsSchema,
    // Compatibilidade: 'paid' = pago na totalidade em numerário
    paymentStatus: z.enum(['not_paid', 'paid']).optional(),
    // Pagamento (total ou adiantamento) recebido no ato
    payment: paymentInputSchema.optional(),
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
    // 'paid' regista o valor em falta; 'not_paid' anula todos os pagamentos (só admin)
    paymentStatus: z.enum(['not_paid', 'paid']).optional(),
    paymentMethod: paymentMethodSchema.optional(),
    ...orderDetailsSchema,
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), 'Nada para atualizar.');

export const invoiceInputSchema = z.object({
  clientName: z.string().trim().min(2).max(100).optional(),
  clientNuit: nuitSchema,
});

export const listOrdersSchema = paginationSchema.extend({
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  search: z.string().trim().max(50).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  operatorId: z.uuid().optional(),
  clientId: z.uuid().optional(),
  // Pedidos com data prometida já ultrapassada e ainda não prontos
  overdue: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
});

export const trackOrderSchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().max(30).optional(),
  laundryId: z.string().uuid().optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
export type PaymentInput = z.infer<typeof paymentInputSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
