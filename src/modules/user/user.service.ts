import { ConflictException } from '../../helpers/GlobalException/api.error';
import { BadRequestException } from '../../helpers/GlobalException/badrequest.exception';
// import { ConflictException } from '../helpers/GlobalException/Conflict.exception';
import { NotFoundException } from '../../helpers/GlobalException/notfound.exception';
import { Transactional } from '../../helpers/transactional.decorator';
import { CreateUserWithLaundryDTO } from '../../types/create-user-with-laundry';
import { LaundryDTO } from '../../types/laundry.dto';
import { UserDto } from '../../types/user.dto';
import { LaundryService } from '../laundry/laundry.service';
import { UsersRepository } from './user.repository';
import bcrypt from 'bcrypt';

export class UserService {
  private usersRepository = new UsersRepository();
  private laundryService = new LaundryService();

  @Transactional()
  async register(dto: CreateUserWithLaundryDTO, tx?: any) {
    try {
      
 
    const { user, laundry }: any = dto;
    const verifyPhone = await this.usersRepository.getByPhone(user.phone, tx);
    const verifyEmail = await this.usersRepository.getUserByEmail(user.email, tx);

    if (verifyPhone != null)
      throw new ConflictException(
        'Ja existe um usuario com esse número de telefone.',
      );
    if (verifyEmail != null)
      throw new ConflictException('Ja existe um usuario com esse email.');

    user.password = await bcrypt.hash(user.password, 10);

    if (
      user.role == 'admin' &&
      user.adminType != 'multi' &&
      user.adminType != 'single'
    ) {
      throw new BadRequestException('O tipo de admin deve ser multi ou single');
    }

    const saveUser = await this.usersRepository.create(user, tx);

    if (saveUser == null) {
      throw new BadRequestException('Erro ao criar o usuário.');
    }

    if (laundry.length >= 2 && saveUser.adminType == 'single') {
      throw new BadRequestException(
        'Admin do tipo single so pode cadastrar uma lavandaria.',
      );
    }

    if (laundry.length == 1 && saveUser.adminType == 'single') {
      await this.laundryService.create(laundry[0], saveUser.id, tx);
    }
    if (laundry.length >= 1 && saveUser.adminType == 'multi') {
      // Usando for...of para garantir que todas sejam processadas e a função espere por todas
      for (const item of laundry) {
        await this.laundryService.create(item, saveUser.id, tx);
      }
    }
    } catch (error) {
      console.log('Erro no registro:', error);
      if (error instanceof ConflictException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Erro ao criar o usuário e lavandaria.');
    }
  }

  async createUserOperator(user: UserDto){
    const verifyPhone = await this.usersRepository.getByPhone(user.phone);
    const verifyEmail = await this.usersRepository.getUserByEmail(user.email);

    if (verifyPhone != null)
      throw new ConflictException('Número de telefone indisponivel.');
    if (verifyEmail != null) throw new ConflictException('Email indisponivel.');

    user.password = await bcrypt.hash(user.password, 10);

  const {laundryId, ...rest} = user

  console.log({...rest, role:'operator'})
   return await this.usersRepository.create({...rest, role:'operator'})
  }
  async update(userId: string, dto: UserDto) {
    const user = await this.usersRepository.getById(userId);

    if (user == null) throw new NotFoundException('Usuario não encontrado.');

    if (dto.email && user?.email != dto.email) {
      const verifyEmail = await this.usersRepository.getUserByEmail(dto.email);
      if (verifyEmail != null) {
        throw new ConflictException('Ja existe um usuario com esse email.');
      }
    }
    if (user?.phone != dto.phone) {
      const verifyPhone = await this.usersRepository.getByPhone(dto.phone);
      if (verifyPhone != null) {
        throw new ConflictException(
          'Ja existe um usuario com esse  número de telefone.',
        );
      }
    }

    await this.usersRepository.update(userId, dto);
  }

  async getAll(
    page: number,
    limit: number = 10,
    status?: 'active' | 'inactive' | undefined,
  ) {
    const user = await this.usersRepository.getAll(page, limit, status);

    if (user == null) throw new NotFoundException('Usuario não encontrado.');

    return user;
  }

  async findUserById(userId: string) {
    const user = await this.usersRepository.getById(userId);

    if (user == null) throw new NotFoundException('Usuario não encontrado.');

    return user;
  }

  async findUserByPhone(phone: string) {
    const user = await this.usersRepository.getByPhone(phone);

    if (user == null) throw new NotFoundException('Usuario não encontrado.');

    return user;
  }

  async findUserByEmail(email: string) {
    const user = await this.usersRepository.getUserByEmail(email);

    if (user == null) throw new NotFoundException('Usuario não encontrado.');

    return user;
  }

  async deleteById(userId: string) {
    const user = await this.usersRepository.getById(userId);

    const isAdmin = user?.role == 'admin' ? true : false;
    if (user == null) throw new NotFoundException('Usuario não encontrado.');

    await this.usersRepository.delete(userId);

    if (isAdmin) {
      await this.laundryService.deleteAllByAdmin(userId);
    }
  }
}
