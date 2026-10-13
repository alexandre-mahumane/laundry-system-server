import { z } from 'zod';
import { BadRequestError } from './errors';
import { normalizePhone } from './phone';

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new BadRequestError(details[0]?.message ?? 'Dados inválidos.', details);
  }
  return result.data;
}

export const uuidSchema = z.uuid('Identificador inválido.');

export const phoneSchema = z
  .string({ error: 'O telefone é obrigatório.' })
  .transform((value) => normalizePhone(value))
  .refine((value) => value.length >= 8 && value.length <= 15, 'Número de telefone inválido.');

export const moneySchema = z.coerce
  .number({ error: 'Valor inválido.' })
  .min(0, 'O valor não pode ser negativo.')
  .max(99_999_999, 'Valor demasiado alto.')
  .transform((value) => Math.round(value * 100) / 100);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));
