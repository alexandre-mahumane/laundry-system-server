import express from 'express';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { SmsController } from '../modules/sms/sms.controller';
import { asyncHandler } from '../helpers/asyncHandler';

const smsRoute = express.Router();
const smsController = new SmsController();

smsRoute.get(
  '/wallet',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return smsController.getWallet(request, response);
  }),
);

smsRoute.post(
  '/wallet',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return smsController.createWallet(request, response);
  }),
);

smsRoute.post(
  '/distribute',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return smsController.distributeSms(request, response);
  }),
);

smsRoute.get(
  '/allocation/:laundryId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request, response) => {
    return smsController.getAllocation(request, response);
  }),
);

export default smsRoute;
