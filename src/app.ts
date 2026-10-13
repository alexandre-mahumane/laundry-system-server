import express from 'express';
import cors from 'cors';
import { env, isProduction } from './config/env';
import { errorMiddleware, notFoundHandler } from './middleware/error.middleware';
import api from './routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  const origins = env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  if (isProduction && origins.length === 0) {
    console.warn('[cors] CORS_ORIGINS não definido em produção: todas as origens são aceites.');
  }
  app.use(cors(origins.length ? { origin: origins } : undefined));

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorMiddleware);

  return app;
}
