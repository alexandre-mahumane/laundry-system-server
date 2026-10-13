import { NextFunction, Request, Response } from 'express';
import { AppError } from '../helpers/errors';

/** Limitador simples em memória (suficiente para uma instância). */
export function rateLimit({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs).unref();

  return (req: Request, _res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      throw new AppError(429, 'Demasiadas tentativas. Tente novamente dentro de alguns minutos.', 'TOO_MANY_REQUESTS');
    }
    next();
  };
}
