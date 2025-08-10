import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthDto } from '../../types/auth.dto';

export class AuthController {
  private authService = new AuthService();

  async login(request: Request, response: Response) {
    const dto: AuthDto = request.body;
    console.log(dto);
    const result = await this.authService.login(dto);

    response.status(200).json({ token: result });
  }
}
