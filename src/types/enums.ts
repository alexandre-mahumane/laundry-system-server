import z from 'zod';

export const userStatusEnum = z.enum(['active', 'inactive']);
export const adminTypeEnumZod = z.enum(['single', 'multi']);
export const userRoleEnumZod = z.enum(['admin', 'operator', 'staff']);
export const paymentStatusEnumZod = z.enum(['paid', 'not_paid']);
export const orderStatusEnumZod = z.enum([
  'in_processing',
  'ready',
  'delivered',
]);
export const topClientEnumZod = z.enum(['totalSpent', 'totalService']);
