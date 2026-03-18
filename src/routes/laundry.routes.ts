import { Router, Request, Response } from 'express';
import { LaundryController } from '../modules/laundry/laundry.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { asyncHandler } from '../helpers/asyncHandler';

const laundryRoutes = Router();

const laundryController = new LaundryController();

laundryRoutes.get(
  '/',
  authenticate,
  authorize(['staff']),
  asyncHandler((request: Request, response: Response) => {
    return laundryController.findAll(request, response);
  }),
);

laundryRoutes.get(
  '/info',
  authenticate,
  authorize(['admin', 'operator']),
  asyncHandler((request: Request, response: Response) => {
    return laundryController.findByAdmin(request, response);
  }),
);

laundryRoutes.get(
  '/operator-info',
  authenticate,
  authorize(['operator']),
  asyncHandler((request: Request, response: Response) => {
    return laundryController.findByOperator(request, response);
  }),
);

laundryRoutes.put(
  '/:laundryId',
  authenticate,
  authorize(['admin', 'staff']),
  asyncHandler((request: Request, response: Response) => {
    return laundryController.update(request, response);
  }),
);

laundryRoutes.get(
  '/:laundryId',
  authenticate,
  authorize(['staff']),
  asyncHandler((request: Request, response: Response) => {
    return laundryController.findById(request, response);
  }),
);
laundryRoutes.delete(
  '/:laundryId',
  authenticate,
  authorize(['admin', 'staff']),
  asyncHandler((request: Request, response: Response) => {
    return laundryController.deleteById(request, response);
  }),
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
