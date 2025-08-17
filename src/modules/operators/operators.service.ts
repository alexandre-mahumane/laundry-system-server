import { LaundryService } from '../laundry/laundry.service';
import { OperatorRepository } from './operators.repository';
import { UserService } from '../user/user.service';
import {
  ConflictException,
  NotFoundError,
} from '../../helpers/GlobalException/api.error';
import { UserDto } from '../../types/user.dto';

export class OperatorsService {
  private operatorsRepository = new OperatorRepository();
  private laundryService = new LaundryService();
  private userService = new UserService();

  async createAssociation(laundry: string, operator: string) {
    await this.laundryService.findById(laundry);

    const verifyOperator = await this.userService.findUserById(operator);

    if (verifyOperator.role != 'operator') {
      throw new ConflictException('O usuario não é um operador.');
    }
 
    const checkOperator = await this.findOperatorAndAssociateLaundry(operator);

    if (checkOperator !== null) {
      throw new ConflictException(
        'O operador ja esta associado a uma lavandaria',
      );
    }
    await this.operatorsRepository.createAssociation(operator, laundry);
  }

  async createOperator(userDto: UserDto, userId:string) {

    
    const res = await this.userService.createUserOperator(userDto);

    const {adminType, id} =await this.userService.findUserById(userId)
    const laundry= await this.laundryService.findByAdmin(id)
    if(adminType !== 'single'){
      return res
    }

    this.createAssociation(laundry[0].id, res.id)

    

  }
  async deleteAssociation(operator: string, laundry: string) {
    await this.laundryService.findById(laundry);

    const verifyOperator = await this.userService.findUserById(operator);

    if (verifyOperator.role != 'operator') {
      throw new ConflictException('O usuario não é um operador.');
    }

    await this.operatorsRepository.deleteAssociation(operator, laundry);
  }

  async findOperatorAndAssociateLaundry(operator: string) {
    const verifyOperator = await this.userService.findUserById(operator);

    if (verifyOperator.role != 'operator') {
      throw new ConflictException('O usuario não é um operador.');
    }

    return await this.operatorsRepository.findOperatorAndAssociateLaundry(
      operator,
    );
  }

  async findAllByLaundry(laundryId: string) {
    await this.laundryService.findById(laundryId);

    const result = await this.operatorsRepository.findAllOperatorsByLaundryId(
      laundryId,
    );
    if (result == null) {
      throw new NotFoundError('A lavandaria não tem operadores');
    }

    return result;
  }

  async findAllByAdmin(adminId: string) {
    const laundries = await this.laundryService.findByAdmin(adminId);

    if (laundries.length == 1) {
      return await this.findAllByLaundry(laundries[0].id);
    }

    const result: any = [];

    laundries.map(async (laundry) => {
      const data = await this.findAllByLaundry(laundry.id);
      result.push(data);
    });

    return result;
  }
}
