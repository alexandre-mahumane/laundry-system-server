import { Request, Response } from 'express';
import { OperatorsService } from './operators.service';
import { UserDto } from '../../types/user.dto';

export class OperatorController {
  private operatorsService = new OperatorsService();

  async createAssociation(req: Request, res: Response) {
    const laundryId = req.params.laundryId;
    const operatorId = req.params.operatorId;

    await this.operatorsService.createAssociation(laundryId, operatorId);

    res.status(201).json({ message: 'Associação criada com sucesso' });
  }

  async createOperator(req: Request, res: Response) {
    const userDto: UserDto = req.body;
    await this.operatorsService.createOperator(userDto);

    return res.status(201).json({ message: 'Operador criado com sucesso' });
  }
  async findOperatorAndAssociateLaundry(req: Request, res: Response) {
    const operatorId = req.params.operatorId;

    const result = await this.operatorsService.findOperatorAndAssociateLaundry(
      operatorId,
    );

    return res.status(200).json(result);
  }
  async findAllByAdmin(req: Request, res: Response) {
    const adminId = req.params.adminId;

    const result = await this.operatorsService.findAllByAdmin(adminId);

    return res.status(200).json(result);
  }

  async deleteAssociation(req: Request, res: Response) {
    const laundryId = req.params.laundryId;
    const operatorId = req.params.operatorId;

    await this.operatorsService.deleteAssociation(operatorId, laundryId);

    res.status(200).json({ message: 'Associação apagada com sucesso' });
  }
}
