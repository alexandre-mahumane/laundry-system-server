import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../helpers/GlobalException/api.error';

export const errorMiddleware = (
  error: Error & Partial<ApiError>,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const statusCode = error.statusCode ?? 500;
  console.log(statusCode);
  const message = error.statusCode ? error.message : 'Internal Server Error';
  console.log(error);

  return res.status(statusCode).json({ message });
};
