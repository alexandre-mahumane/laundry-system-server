import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../helpers/GlobalException/api.error';

export const errorMiddleware = (
  error: Error & Partial<ApiError>,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const statusCode = error.statusCode ?? 500;
  const message = error.statusCode ? error.message : 'Internal Server Error';

  console.error('Error caught by middleware:', {
    statusCode,
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
  });

  return res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  });
};
