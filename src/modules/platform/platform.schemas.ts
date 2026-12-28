import { z } from 'zod';
import { moneySchema, optionalText, paginationSchema, phoneSchema } from '../../helpers/validation';
import { laundrySchema } from '../laundry/laundry.schemas';

export const planSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: optionalText(500).nullable(),
  monthlyPrice: moneySchema,
  maxLaundries: z.coerce.number().int().min(1),
  maxOperators: z.coerce.number().int().min(0),
  smsPerMonth: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().optional(),
});

const userFields = {
  username: z.string().trim().min(2, 'Indique o nome.').max(255),
  email: z.email('Email inválido.').transform((v) => v.toLowerCase()),
  phone: phoneSchema,
};

export const createTenantSchema = z.object({
  user: z.object({
    ...userFields,
    password: z.string().min(6, 'A palavra-passe deve ter pelo menos 6 caracteres.'),
    adminType: z.enum(['single', 'multi']),
  }),
  laundries: z.array(laundrySchema).min(1, 'Registe pelo menos uma lavandaria.'),
  subscription: z.object({
    planId: z.uuid('Selecione o plano.'),
    trialDays: z.coerce.number().int().min(0).max(365).optional(),
  }),
});

export const updateTenantSchema = z.object({
  username: userFields.username.optional(),
  email: userFields.email.optional(),
  phone: userFields.phone.optional(),
  password: z.string().min(6).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  adminType: z.enum(['single', 'multi']).optional(),
});

export const paymentSchema = z.object({
  planId: z.uuid().optional(),
  months: z.coerce.number().int().min(1).max(36),
  amount: moneySchema.optional(),
  method: z.enum(['mpesa', 'emola', 'mkesh', 'bank_transfer', 'cash', 'other']),
  reference: optionalText(100),
  notes: optionalText(500),
});

export const quoteSchema = z.object({
  planId: z.uuid().optional(),
  months: z.coerce.number().int().min(1).max(36),
  amount: moneySchema.optional(),
  validDays: z.coerce.number().int().min(1).max(90).optional(),
  notes: optionalText(500),
});

export const updateSubscriptionSchema = z.object({
  planId: z.uuid().optional(),
  expiresAt: z.coerce.date().optional(),
  status: z.enum(['trial', 'active', 'cancelled']).optional(),
});

export const smsCreditSchema = z.object({
  amount: z.coerce.number().int().refine((v) => v !== 0, 'A quantidade não pode ser zero.'),
});

export const smsPackSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do pacote.').max(100),
  quantity: z.coerce.number().int().min(1, 'O pacote tem de incluir pelo menos 1 SMS.').max(100_000),
  price: moneySchema,
  isActive: z.boolean().optional(),
});

export const listTenantsSchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['trial', 'active', 'expired', 'cancelled']).optional(),
});
