import { Request, Response, Router } from 'express';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { users } from '../../db/schemasPath';
import { authenticate, AuthUser, signToken } from '../../middleware/auth.middleware';
import { rateLimit } from '../../middleware/rate-limit.middleware';
import { BadRequestError, UnauthorizedError } from '../../helpers/errors';
import { parse } from '../../helpers/validation';
import { LaundryService } from '../laundry/laundry.service';
import { SubscriptionService } from '../subscription/subscription.service';

const laundryService = new LaundryService();
const subscriptionService = new SubscriptionService();

const loginSchema = z.object({
  email: z.email('Email inválido.').transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1, 'Indique a palavra-passe.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'A nova palavra-passe deve ter pelo menos 6 caracteres.'),
});

/** Dados de sessão devolvidos no login e em /auth/me. */
async function sessionFor(auth: AuthUser) {
  const subscription = auth.ownerAdminId ? await subscriptionService.getState(auth.ownerAdminId) : null;
  const laundries = auth.role === 'staff' ? [] : await laundryService.mine(auth);

  return {
    user: { id: auth.id, username: auth.username, role: auth.role, adminType: auth.adminType },
    laundries,
    subscription: subscription && {
      status: subscription.status,
      canWrite: subscription.canWrite,
      expiresAt: subscription.expiresAt,
      graceEndsAt: subscription.graceEndsAt,
      daysLeft: subscription.daysLeft,
      plan: subscription.plan && {
        id: subscription.plan.id,
        name: subscription.plan.name,
        maxLaundries: subscription.plan.maxLaundries,
        maxOperators: subscription.plan.maxOperators,
      },
    },
  };
}

const router = Router();

router.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 20 }), async (req: Request, res: Response) => {
  const { email, password } = parse(loginSchema, req.body);
  const [user] = await db.select().from(users).where(eq(users.email, email));

  // Mesma mensagem para email e senha errados (não revela que o email existe)
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new UnauthorizedError('Email ou palavra-passe inválidos.');
  }
  if (user.status !== 'active') throw new UnauthorizedError('A sua conta está desativada. Contacte o administrador.');

  const token = signToken(user.id, user.role);
  // Reaproveita o middleware para montar o contexto (operador -> lavandaria -> admin)
  req.headers.authorization = `Bearer ${token}`;
  await authenticate(req, res, () => undefined);

  res.json({ token, ...(await sessionFor(req.auth)) });
});

router.get('/me', authenticate, async (req: Request, res: Response) => {
  res.json(await sessionFor(req.auth));
});

router.put('/password', authenticate, async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
  const [user] = await db.select().from(users).where(eq(users.id, req.auth.id));
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw new BadRequestError('A palavra-passe atual está incorreta.');
  }
  await db.update(users).set({ password: await bcrypt.hash(newPassword, 10) }).where(eq(users.id, user.id));
  res.json({ message: 'Palavra-passe alterada.' });
});

export default router;
