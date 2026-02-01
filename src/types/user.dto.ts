import { z } from 'zod';
import { adminTypeEnumZod, userRoleEnumZod, userStatusEnum } from './enums';

export const UserZod = z.object({
  username: z.string(),
  email: z.email(),
  phone: z.string().max(15),
  password: z.string(),
  status: userStatusEnum,
  adminType: adminTypeEnumZod.optional(),
  role: userRoleEnumZod,
  laundryId: z.string().optional(),
});

export type UserDto = z.infer<typeof UserZod>;
