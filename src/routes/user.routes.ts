import express from 'express';
import { authenticate, authorize } from '../Middleware/auth.middleware';
import { UserController } from '../modules/user/user.controller';
import { asyncHandler } from '../helpers/asyncHandler';

const userRoute = express.Router();
const userController = new UserController();

userRoute.post(
  '/register',
  authenticate,
  authorize(['staff']),
  asyncHandler((request, response) => {
    return userController.register(request, response);
  }),
);
userRoute.put(
  '/update/:id',
  authenticate,
  authorize(['staff', 'admin']),
  asyncHandler((request, response) => {
    return userController.update(request, response);
  }),
);
userRoute.get(
  '/',
  authenticate,
  authorize(['staff']),
  asyncHandler((request, response) => {
    return userController.getAll(request, response);
  }),
);
userRoute.get(
  '/:id',
  authenticate,
  authorize(['staff', 'admin']),
  asyncHandler((request, response) => {
    return userController.getById(request, response);
  }),
);
userRoute.delete(
  '/:id',
  authenticate,
  authorize(['staff', 'admin']),
  asyncHandler((request, response) => {
    return userController.delete(request, response);
  }),
);
userRoute.get(
  'phone/:phone',
  authenticate,
  authorize(['staff']),
  asyncHandler((request, response) => {
    return userController.getByPhone(request, response);
  }),
);
userRoute.get(
  'email/:email',
  authenticate,
  authorize(['staff']),
  asyncHandler((request, response) => {
    return userController.getByEmail(request, response);
  }),
);

export default userRoute;
