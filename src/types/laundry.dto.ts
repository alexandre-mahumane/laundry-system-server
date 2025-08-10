import { z } from 'zod';

export const LaundryZod = z.object({
  name: z
    .string()
    .min(1, 'O nome é obrigatório')
    .max(100, 'O nome não pode ter mais de 100 caracteres'),
  email: z.email('Email inválido').max(155).optional(),
  phone: z
    .string()
    .min(8, 'O telefone deve ter pelo menos 8 dígitos')
    .max(15, 'O telefone não pode ter mais de 15 caracteres'),
  location: z
    .string()
    .min(1, 'A localização é obrigatória')
    .max(255, 'Localização não pode ter mais de 255 caracteres'),
  hasBilling: z.boolean().optional().default(false),
  hasEmailService: z.boolean().optional().default(false),
  hasSmSService: z.boolean().optional().default(false),
});

export const laundryService = z.object({
  name: z.string(),
  price: z.number().min(1),
  description: z.string().optional(),
});

export type LaundryServiceDTO = z.infer<typeof laundryService>;
export type LaundryDTO = z.infer<typeof LaundryZod>;
