import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../helpers/GlobalException/api.error';

const pgErrorMap: Record<string, { statusCode: number; message: string }> = {
  '23502': { statusCode: 400, message: 'Campo obrigatório ausente' },
  '23505': { statusCode: 409, message: 'Este registro já existe' },
  '23503': { statusCode: 400, message: 'Referência inválida' },
  '42P01': { statusCode: 404, message: 'Tabela não encontrada' },
  '42701': { statusCode: 400, message: 'Coluna duplicada' },
};

export const errorMiddleware = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Internal Server Error';
  let errorDetails = error.error || error.message;

  if (error.cause && typeof error.cause === 'object') {
    const cause = error.cause as any;
    const pgCode = cause.code;

    if (pgCode && pgErrorMap[pgCode]) {
      const mapped = pgErrorMap[pgCode];
      statusCode = mapped.statusCode;
      message = cause.detail || mapped.message;
      errorDetails = `[${pgCode}] ${cause.detail || cause.message}`;
    }
  }

  console.error('[ERROR]', {
    statusCode,
    message,
    path: req.path,
    method: req.method,
    stack: error.stack,
  });

  if (res.headersSent) {
    return;
  }

  return res.status(statusCode).json({
    statusCode,
    message,
    error: errorDetails,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  });
};
