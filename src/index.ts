// import 'express-async-errors';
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

app.use(cors())
app.use('/api/v1', apiRoutes);

app.use(errorMiddleware);
server.listen(4000, () => {
  console.log('Server listen port 4000');
});
