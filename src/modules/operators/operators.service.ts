import { LaundryService } from '../laundry/laundry.service';
import { OperatorRepository } from './operators.repository';
import { UserService } from '../user/user.service';
import {
  ConflictException,
  NotFoundError,
} from '../../helpers/GlobalException/api.error';
import { UserDto } from '../../types/user.dto';
import { BadRequestException } from '../../helpers/GlobalException/badrequest.exception';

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

  if(!userDto?.laundryId){
    throw new BadRequestException('Lavandaria invalida')
  }
  return await this.createAssociation(userDto?.laundryId, res.id)

    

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
    
    if (laundries.length === 0) {
      return [];
    }

    if (laundries.length === 1) {
      return await this.findAllByLaundry(laundries[0].id);
    }

    const operatorsPromises = laundries.map(async (laundry) => {
      return await this.findAllByLaundry(laundry.id);
    });

    const operatorsArrays = await Promise.all(operatorsPromises);
    
    const result = operatorsArrays.flat().filter(Boolean);
    
    return result;
  }

  async transferOperator(operatorId: string, newLaundryId: string) {
    const verifyOperator = await this.userService.findUserById(operatorId);
    if (verifyOperator.role !== 'operator') {
      throw new ConflictException('O usuário não é um operador.');
    }

    await this.laundryService.findById(newLaundryId);

    const currentAssociation = await this.findOperatorAndAssociateLaundry(operatorId);
    
    if (!currentAssociation) {
      await this.operatorsRepository.createAssociation(operatorId, newLaundryId);
      return { message: 'Operador associado à lavandaria com sucesso' };
    }

    const currentLaundryId = await this.operatorsRepository.findLaundryIdByOperator(operatorId);
    
    if (!currentLaundryId) {
      throw new ConflictException('Não foi possível encontrar a lavandaria atual do operador.');
    }
    
    if (currentLaundryId === newLaundryId) {
      throw new ConflictException('O operador já está associado a esta lavandaria.');
    }

    await this.operatorsRepository.deleteAssociation(operatorId, currentLaundryId);
    
    await this.operatorsRepository.createAssociation(operatorId, newLaundryId);

    return { 
      message: 'Operador transferido com sucesso',
      oldLaundryId: currentLaundryId,
      newLaundryId 
    };
  }
}
