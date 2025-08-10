import express from 'express';
import { AuthController } from '../modules/auth/auth.controller';
import { LaundryServiceController } from '../modules/services/laundry-service.controller';
const serviceRoute = express.Router();

const controller = new LaundryServiceController();
serviceRoute.post('/:laundryId', (request, response) => {
  controller.create(request, response);
});
serviceRoute.put('/:serviceId/:laundryId', (request, response) => {
  controller.update(request, response);
});
serviceRoute.get('/:serviceId', (request, response) => {
  controller.findById(request, response);
});
serviceRoute.get('/laundry/:laundryId', (request, response) => {
  controller.findAllByLaundry(request, response);
});
serviceRoute.delete('/:serviceId', (request, response) => {
  controller.deleteById(request, response);
});

export default serviceRoute;
