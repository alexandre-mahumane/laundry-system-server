import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { and, eq } from 'drizzle-orm';
import { env } from '../config/env';
import { db } from '../db/connection';
import { laundries, operatorsLaundries, users } from '../db/schemasPath';
import { ForbiddenError, UnauthorizedError } from '../helpers/errors';
import { SubscriptionService, SubscriptionState } from '../modules/subscription/subscription.service';

export type Role = 'admin' | 'operator' | 'staff';

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
  adminType: 'single' | 'multi' | 'none';
  /** Admin dono do negócio (o próprio admin, ou o admin da lavandaria do operador). */
  ownerAdminId: string | null;
  /** Lavandaria do operador. */
  operatorLaundryId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth: AuthUser;
      subscription?: SubscriptionState;
    }
  }
}

interface TokenPayload {
  userId: string;
  role: Role;
  iat?: number;
}

export function signToken(userId: string, role: Role) {
  return jwt.sign({ userId, role } satisfies TokenPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new UnauthorizedError('Token não fornecido.');

  let payload: TokenPayload;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_SECRET) as TokenPayload;
  } catch {
    throw new UnauthorizedError();
  }

  // Carregamos sempre o utilizador: assim um utilizador desativado perde o acesso imediatamente.
  const [user] = await db.select().from(users).where(eq(users.id, payload.userId));
  if (!user || user.status !== 'active') throw new UnauthorizedError('Conta desativada ou inexistente.');
  // Sessões abertas antes de mudar/recuperar a palavra-passe deixam de valer
  if (user.passwordChangedAt && payload.iat && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) {
    throw new UnauthorizedError('A palavra-passe foi alterada. Entre novamente.');
  }

  let ownerAdminId: string | null = null;
  let operatorLaundryId: string | null = null;

  if (user.role === 'admin') {
    ownerAdminId = user.id;
  } else if (user.role === 'operator') {
    const [link] = await db
      .select({ laundryId: laundries.id, adminId: laundries.adminId })
      .from(operatorsLaundries)
      .innerJoin(laundries, eq(laundries.id, operatorsLaundries.laundryId))
      .where(and(eq(operatorsLaundries.operatorId, user.id), eq(laundries.isDeleted, false)));
    operatorLaundryId = link?.laundryId ?? null;
    ownerAdminId = link?.adminId ?? null;
  }

  req.auth = {
    id: user.id,
    username: user.username,
    role: user.role,
    adminType: user.adminType,
    ownerAdminId,
    operatorLaundryId,
  };
  next();
}

export const authorize =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!roles.includes(req.auth?.role)) throw new ForbiddenError();
    next();
  };

const subscriptionService = new SubscriptionService();

/**
 * Bloqueia escritas (POST/PUT/PATCH/DELETE) quando a subscrição do negócio expirou.
 * As leituras continuam permitidas para o cliente ver os seus dados e renovar.
 */
export async function requireActiveSubscription(req: Request, _res: Response, next: NextFunction) {
  const { role, ownerAdminId } = req.auth;
  if (role === 'staff') return next();

  if (role === 'operator' && !ownerAdminId) {
    throw new ForbiddenError('O seu utilizador não está associado a nenhuma lavandaria.');
  }

  const state = await subscriptionService.getState(ownerAdminId!);
  req.subscription = state;

  if (req.method !== 'GET') subscriptionService.assertCanWrite(state);
  next();
}
