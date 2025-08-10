import z from 'zod';

export const clientZod = z.object({
  name: z.string(),
  phone: z.string(),
  email: z.email().optional(),
});

export type ClientDto = z.infer<typeof clientZod>;
