import z from 'zod';
import { UserZod } from './user.dto';
import { LaundryZod } from './laundry.dto';

const userLaundry = z.object({
  user: UserZod,
  laundry: z.array(LaundryZod).min(1, 'Pelo menos uma lavanderia é necessária'),
});

export type CreateUserWithLaundryDTO = z.infer<typeof userLaundry>;
