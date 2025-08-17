import { UnauthorizedException } from '../../helpers/GlobalException/unauthorized.exception';
import { AuthDto } from '../../types/auth.dto';
import { UsersRepository } from '../user/user.repository';
import bcrypt from 'bcrypt';
import { tokenService } from './token.service';
export class AuthService {
  private usersRepository = new UsersRepository();
  async login(dto: AuthDto) {
    const user = await this.usersRepository.getUserByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Email ou Password inválidos');
    }

    if (!(await bcrypt.compare(dto.password, user?.password))) {
      throw new UnauthorizedException('Email ou Password inválidos');
    }
    return {token:tokenService(user.id, user.role), user}
  }
}
