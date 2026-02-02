import './modules/orders/orders.schedule';
import './modules/client/jobs/generate-monthly-reports';
import express from 'express';
import { createServer } from 'http';
import apiRoutes from './routes';
import 'dotenv/config';
import { errorMiddleware } from './Middleware/errors.middleware';
import cors from 'cors';

const app = express();
const server = createServer(app);
app.use(express.json());

app.use(cors());
app.use('/api/v1', apiRoutes);

app.use(errorMiddleware);

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

server.listen(4000, () => {
  console.log('Server listen port 4000');
});
