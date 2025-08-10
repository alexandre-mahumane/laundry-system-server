import z from 'zod';

const authZod = z.object({
  email: z.email(),
  password: z.string(),
});

export type AuthDto = z.infer<typeof authZod>;
