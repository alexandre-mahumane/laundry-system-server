import { Router } from 'express';
import userRoute from './user.routes';
import authRoute from './auth.routes';
import laundryRoutes from './laundry.routes';
import operatorRoutes from './operator.routes';
import clientRoutes from './client.routes';
import orderRouter from './order.routes';
import serviceRoute from './service.routes';
import reportsRoute from './reports.routes';
import multiRoutes from './multi.routes';
import dashboardRoutes from './dashboard.routes';
import smsRoutes from './sms.routes';

const apiRoutes = Router();

apiRoutes.use('/users', userRoute);
apiRoutes.use('/auth', authRoute);
apiRoutes.use('/laundry', laundryRoutes);
apiRoutes.use('/multi-laundries', multiRoutes);
apiRoutes.use('/operator', operatorRoutes);
apiRoutes.use('/client', clientRoutes);
apiRoutes.use('/order', orderRouter);
apiRoutes.use('/service', serviceRoute);
apiRoutes.use('/reports', reportsRoute);
apiRoutes.use('/dashboard', dashboardRoutes);
apiRoutes.use('/sms', smsRoutes);

export default apiRoutes;
