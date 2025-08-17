import express from 'express';
import { ClientController } from '../modules/client/client.controller';
const clientRoutes = express.Router();

const clientController = new ClientController();

clientRoutes.post('/', (request, response) => {
  clientController.create(request, response);
});
clientRoutes.put('/:laundryId/:operatorId', (request, response) => {
  clientController.update(request, response);
});
clientRoutes.get('/:clientId', (request, response) => {
  clientController.findById(request, response);
});
clientRoutes.get('/laundry/:laundryId', (request, response) => {
  clientController.findAllByLandry(request, response);
});
clientRoutes.get('/phone/:laundryId/:phone', (request, response) => {
  clientController.findByPhone(request, response);
});
clientRoutes.get('/operator/:operatorId', (request, response) => {
  clientController.findAllByOperatorId(request, response);
});

export default clientRoutes;
