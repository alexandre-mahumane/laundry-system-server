import { Request, Response } from 'express';
import { UserService } from './user.service';
import { UserDto } from '../../types/user.dto';
import { CreateUserWithLaundryDTO } from '../../types/create-user-with-laundry';

export class UserController {
  private userService = new UserService();

  async register(req: Request, res: Response) {
    const data: CreateUserWithLaundryDTO = req.body;
    await this.userService.register(data);
    return res
      .status(201)
      .json({ message: 'Usuário e lavandaria criado com sucesso' });
  }

  async update(req: Request, res: Response) {
    const userId: string = req.params.id;
    const user: UserDto = req.body;
    await this.userService.update(userId, user);
    return res.status(201).json({ message: 'Usuário atualizado com sucesso' });
  }

  async getAll(req: Request, res: Response) {
    const offset: number = Number(req.query.offset);
    const page: number = Number(req.query.page);
    const status: any = req.query.status;
    const result = await this.userService.getAll(page, offset, status);

    return res.status(200).json(result);
  }

  async getById(req: Request, res: Response) {
    const id: string = req.params.id;

    const result = await this.userService.findUserById(id);

    return res.status(200).json(result);
  }

  async getByEmail(req: Request, res: Response) {
    const email: string = req.params.email;

    const result = await this.userService.findUserByEmail(email);

    return res.status(200).json(result);
  }
  async getByPhone(req: Request, res: Response) {
    const phone: string = req.params.phone;

    const result = await this.userService.findUserByPhone(phone);

    return res.status(200).json(result);
  }
  async delete(req: Request, res: Response) {
    const id: string = req.params.id;

    await this.userService.deleteById(id);

    return res.status(200).json({ message: 'Usuario apagado com sucesso' });
  }
}
