import { env } from './config/env';
import { createApp } from './app';
import { closeDb } from './db/connection';
import { startScheduler } from './jobs/scheduler';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.info(`Servidor a correr na porta ${env.PORT} (${env.NODE_ENV})`);
});

startScheduler();

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});

const shutdown = () => {
  server.close(() => {
    closeDb().finally(() => process.exit(0));
  });
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
