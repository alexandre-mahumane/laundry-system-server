import express from 'express';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { UserController } from '../modules/user/user.controller';

const userRoute = express.Router();
const userController = new UserController();

userRoute.post(
  '/register',
  authenticate,
  authorize(['staff']),
  (request, response) => {
    userController.register(request, response);
  },
);
userRoute.put(
  '/update/:id',
  authenticate,
  authorize(['staff', 'admin']),
  (request, response) => {
    userController.update(request, response);
  },
);
userRoute.get('/', authenticate, authorize(['staff']), (request, response) => {
  userController.getAll(request, response);
});
userRoute.get(
  '/:id',
  authenticate,
  authorize(['staff', 'admin']),
  (request, response) => {
    userController.getById(request, response);
  },
);
userRoute.delete(
  '/:id',
  authenticate,
  authorize(['staff', 'admin']),
  (request, response) => {
    userController.delete(request, response);
  },
);
userRoute.get(
  'phone/:phone',
  authenticate,
  authorize(['staff']),
  (request, response) => {
    userController.getByPhone(request, response);
  },
);
userRoute.get(
  'email/:email',
  authenticate,
  authorize(['staff']),
  (request, response) => {
    userController.getByEmail(request, response);
  },
);

export default userRoute;
