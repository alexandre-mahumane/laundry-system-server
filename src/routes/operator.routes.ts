import { Request, Response, Router } from 'express';
import { OperatorController } from '../modules/operators/operators.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { asyncHandler } from '../helpers/asyncHandler';

const operatorRoutes = Router();

const operatorCOntroller = new OperatorController();

operatorRoutes.post(
  '/create-operator',
  authenticate,
  authorize(['admin']),
  asyncHandler((request:Request, response:Response) => {
    return operatorCOntroller.createOperator(request, response);
  }),
);
operatorRoutes.post(
  '/associate',
  authenticate,
  authorize(['admin']),
  asyncHandler((request:Request, response:Response) => {
    return operatorCOntroller.createAssociation(request, response);
  }),
);
operatorRoutes.delete(
  '/:laundryId/:operatorId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request:Request, response:Response) => {
    return operatorCOntroller.deleteAssociation(request, response);
  }),
);

operatorRoutes.get(
  '/:operatorId',
  authenticate,
  authorize(['admin']),
  asyncHandler((request:Request, response:Response) => {
    return operatorCOntroller.findOperatorAndAssociateLaundry(
      request,
      response,
    );
  }),
);

operatorRoutes.get(
  '/admin/all',
  authenticate,
  authorize(['admin']),
  asyncHandler((request:Request, response:Response) => {
    return operatorCOntroller.findAllByAdmin(request, response);
  }),
);

operatorRoutes.put(
  '/transfer',
  authenticate,
  authorize(['admin']),
  asyncHandler((request:Request, response:Response) => {
    return operatorCOntroller.transferOperator(request, response);
  }),
);

export default operatorRoutes;
