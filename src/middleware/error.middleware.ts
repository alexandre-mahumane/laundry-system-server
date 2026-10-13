import { NextFunction, Request, Response } from 'express';
import { AppError } from '../helpers/errors';
import { isProduction } from '../config/env';

const pgErrors: Record<string, { statusCode: number; message: string }> = {
  '23505': { statusCode: 409, message: 'Este registo já existe.' },
  '23503': { statusCode: 400, message: 'Referência inválida ou registo em uso.' },
  '23502': { statusCode: 400, message: 'Campo obrigatório em falta.' },
  '22P02': { statusCode: 400, message: 'Formato de dados inválido.' },
};

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ statusCode: 404, code: 'NOT_FOUND', message: `Rota não encontrada: ${req.method} ${req.path}` });
}

export function errorMiddleware(error: any, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }

  // Erros do Postgres podem vir diretamente ou dentro de "cause" (drizzle)
  const pgCode = error?.code ?? error?.cause?.code;
  if (pgCode && pgErrors[pgCode]) {
    const mapped = pgErrors[pgCode];
    return res.status(mapped.statusCode).json({ statusCode: mapped.statusCode, code: 'DB_ERROR', message: mapped.message });
  }

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ statusCode: 400, code: 'BAD_REQUEST', message: 'JSON inválido.' });
  }

  console.error(`[erro] ${req.method} ${req.path}`, error);
  return res.status(500).json({
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: 'Erro interno do servidor.',
    ...(!isProduction && { error: String(error?.message ?? error) }),
  });
}
