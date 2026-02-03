import { Router } from 'express';
import { LaundryController } from '../modules/laundry/laundry.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';

const laundryRoutes = Router();

const laundryController = new LaundryController();

laundryRoutes.get(
  '/',
  authenticate,
  authorize(['staff']),
  (request, response) => {
    laundryController.findAll(request, response);
  },
);



laundryRoutes.get(
  '/info',
  authenticate,
  authorize(['admin', 'operator']),
  (request, response) => {
    laundryController.findByAdmin(request, response);
  },
);

laundryRoutes.get(
  '/operator-info',
  authenticate,
  authorize(['operator']),
  (request, response) => {
    laundryController.findByOperator(request, response);
  },
);


laundryRoutes.put(
  '/:laundryId',
  authenticate,
  authorize(['admin', 'staff']),
  (request, response) => {
    laundryController.update(request, response);
  },
);

laundryRoutes.get(
  '/:laundryId',
  authenticate,
  authorize(['staff']),
  (request, response) => {
    laundryController.findById(request, response);
  },
);
laundryRoutes.delete(
  '/:laundryId',
  authenticate,
  authorize(['admin', 'staff']),
  (request, response) => {
    laundryController.deleteById(request, response);
  },
);

//Um admin ainda nao pode criar uma lavandaria sozinho, talvez um dia não hoje bebe
// laundryRoutes.post(
//   '/',
//   authenticate,
//   authorize(['admin']),
//   (request, response) => {
//     laundryController.create(request, response);
//   },
// );

export default laundryRoutes;
