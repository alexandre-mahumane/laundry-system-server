import express from 'express';
import { AuthController } from '../modules/auth/auth.controller';
const authRoute = express.Router();

const authController = new AuthController();
authRoute.post('/login', (request, response) => {
  authController.login(request, response);
});

export default authRoute;
