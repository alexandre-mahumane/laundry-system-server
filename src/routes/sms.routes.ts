import express from 'express';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { SmsController } from '../modules/sms/sms.controller';

const smsRoute = express.Router();
const smsController = new SmsController();

smsRoute.get(
  '/wallet',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    smsController.getWallet(request, response);
  },
);

smsRoute.post(
  '/wallet',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    smsController.createWallet(request, response);
  },
);

smsRoute.post(
  '/distribute',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    smsController.distributeSms(request, response);
  },
);

smsRoute.get(
  '/allocation/:laundryId',
  authenticate,
  authorize(['admin']),
  (request, response) => {
    smsController.getAllocation(request, response);
  },
);

export default smsRoute;
