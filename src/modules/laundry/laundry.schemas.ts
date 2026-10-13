import { z } from 'zod';
import { phoneSchema } from '../../helpers/validation';

export const laundrySchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome da lavandaria.').max(100),
  email: z.email('Email inválido.').max(155).optional().nullable().or(z.literal('').transform(() => null)),
  phone: phoneSchema,
  location: z.string().trim().min(2, 'Indique a localização.').max(255),
  hasBilling: z.boolean().optional(),
  hasEmailService: z.boolean().optional(),
  hasSmSService: z.boolean().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  nuit: z
    .string()
    .trim()
    .regex(/^\d{9}$/, 'O NUIT tem 9 dígitos.')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  // Taxa de IVA (%) incluída nos preços. 0 = isento.
  vatRate: z.coerce.number().min(0).max(100).optional(),
});

export type LaundryInput = z.infer<typeof laundrySchema>;
