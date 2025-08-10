import { Router } from 'express';
import { OperatorController } from '../modules/operators/operators.controller';
import { authenticate, authorize } from '../Middleware/auth.middleware';

const operatorRoutes = Router();

const operatorCOntroller = new OperatorController();

operatorRoutes.post(
  '/create-operator',
  authenticate,
  authorize(['admin']),
  (request, response) => operatorCOntroller.createOperator(request, response),
);
operatorRoutes.post(
  '/:laundryId/:operatorId',
  authenticate,
  authorize(['admin']),
  (request, response) =>
    operatorCOntroller.createAssociation(request, response),
);
operatorRoutes.delete(
  '/:laundryId/:operatorId',
  authenticate,
  authorize(['admin']),
  (request, response) =>
    operatorCOntroller.deleteAssociation(request, response),
);

operatorRoutes.get(
  '/:operatorId',
  authenticate,
  authorize(['admin']),
  (request, response) =>
    operatorCOntroller.findOperatorAndAssociateLaundry(request, response),
);

operatorRoutes.get(
  '/admin/:adminId',
  authenticate,
  authorize(['admin']),
  (request, response) => operatorCOntroller.findAllByAdmin(request, response),
);

export default operatorRoutes;
