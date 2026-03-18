import express from 'express';
import { AuthController } from '../modules/auth/auth.controller';
import { asyncHandler } from '../helpers/asyncHandler';
const authRoute = express.Router();

const authController = new AuthController();
authRoute.post(
  '/login',
  asyncHandler((request, response) => {
    return authController.login(request, response);
  }),
);

export default authRoute;
