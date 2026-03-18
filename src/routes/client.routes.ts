import express from 'express';
import { ClientController } from '../modules/client/client.controller';
import { asyncHandler } from '../helpers/asyncHandler';
const clientRoutes = express.Router();

const clientController = new ClientController();

clientRoutes.post(
  '/',
  asyncHandler((request, response) => {
    return clientController.create(request, response);
  }),
);
clientRoutes.put(
  '/:laundryId/:operatorId',
  asyncHandler((request, response) => {
    return clientController.update(request, response);
  }),
);
clientRoutes.get(
  '/:clientId',
  asyncHandler((request, response) => {
    return clientController.findById(request, response);
  }),
);
clientRoutes.get(
  '/laundry/:laundryId',
  asyncHandler((request, response) => {
    return clientController.findAllByLandry(request, response);
  }),
);
clientRoutes.get(
  '/phone/:laundryId/:phone',
  asyncHandler((request, response) => {
    return clientController.findByPhone(request, response);
  }),
);
clientRoutes.get(
  '/operator/:operatorId',
  asyncHandler((request, response) => {
    return clientController.findAllByOperatorId(request, response);
  }),
);

export default clientRoutes;
