import express from 'express';
import { AuthController } from '../modules/auth/auth.controller';
import { LaundryServiceController } from '../modules/services/laundry-service.controller';
import { asyncHandler } from '../helpers/asyncHandler';
const serviceRoute = express.Router();

const controller = new LaundryServiceController();
serviceRoute.post(
  '/:laundryId',
  asyncHandler((request, response) => {
    return controller.create(request, response);
  }),
);
serviceRoute.put(
  '/:serviceId/:laundryId',
  asyncHandler((request, response) => {
    return controller.update(request, response);
  }),
);
serviceRoute.get(
  '/:serviceId',
  asyncHandler((request, response) => {
    return controller.findById(request, response);
  }),
);
serviceRoute.get(
  '/laundry/:laundryId',
  asyncHandler((request, response) => {
    return controller.findAllByLaundry(request, response);
  }),
);
serviceRoute.delete(
  '/:serviceId',
  asyncHandler((request, response) => {
    return controller.deleteById(request, response);
  }),
);

export default serviceRoute;
