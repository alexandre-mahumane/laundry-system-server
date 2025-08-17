import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthDto } from '../../types/auth.dto';

export class AuthController {
  private authService = new AuthService();

  async login(request: Request, response: Response) {
    const dto: AuthDto = request.body;
    const result = await this.authService.login(dto);

    response.status(200).json({ token: result.token, username: result.user.username, adminType: result.user.adminType, role: result.user.role, id: result.user.id });
  }
}
  