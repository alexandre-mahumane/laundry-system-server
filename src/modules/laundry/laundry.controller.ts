import { Request, Response } from 'express';
import { LaundryDTO } from '../../types/laundry.dto';
import { LaundryService } from './laundry.service';
import { recoveryUserInformation } from '../../Middleware/auth.middleware';

export class LaundryController {
  private laundryService = new LaundryService();

  //Um admin ainda nao pode criar uma lavandaria sozinho, talvez um dia não hoje bebe
  // async create(request: Request, response: Response) {
  //   const dto: LaundryDTO = request.body;
  //   const adminId = await recoveryUserInformation(request, response).id

  //   await this.laundryService.create(dto, adminId);

  //   response.status(201).json({ message: 'Lavandaria criada com sucesso' });
  // }

  async update(request: Request, response: Response) {
    const laundryId = request.params.laundryId;
    const dto: LaundryDTO = request.body;

    await this.laundryService.update(dto, laundryId);
    response.status(200).json({ message: 'Lavandaria atualizada com sucesso' });
  }

  async findAll(request: Request, response: Response) {
    const laundryName = request.query?.laundryName as string | undefined;
    const page = Number(request.query.page);
    const limit = Number(request.query.limit);

    const result = await this.laundryService.findAll(page, limit, laundryName);

    return response.status(200).json(result);
  }

  async findById(request: Request, response: Response) {
    const laundryId = request.params.laundryId;

    const result = await this.laundryService.findById(laundryId);

    return response.status(200).json(result);
  }
  async findByAdmin(request: Request, response: Response) {
    const adminId = request.user.userId;

    const result = await this.laundryService.findByAdmin(adminId);
    return response.status(200).json(result);
  }

  async findByOperator(request: Request, response: Response) {
    const operatorId = request.user.userId;

    const result = await this.laundryService.findByOperator(operatorId);
    return response.status(200).json(result);
  }

  async deleteById(request: Request, response: Response) {
    const laundryId = request.params.laundryId;

    await this.laundryService.deleteById(laundryId);

    return response
      .status(200)
      .json({ message: 'Lavandaria apagada com sucesso' });
  }
}
