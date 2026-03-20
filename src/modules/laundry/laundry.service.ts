import { ConflictException } from '../../helpers/GlobalException/api.error';
import { BadRequestException } from '../../helpers/GlobalException/badrequest.exception';
import { NotFoundException } from '../../helpers/GlobalException/notfound.exception';
import { LaundryDTO } from '../../types/laundry.dto';
import { LaundryRepository } from './laundry.repository';
export class LaundryService {
  private laundryRepository = new LaundryRepository();

  async create(dto: LaundryDTO, adminId: string, tx?: any) {
    try {
      
   
    const verifyLaundryName = await this.laundryRepository.findByName(
      dto.name,
      adminId,
      tx
    );

    const verifyLaundryPhone = await this.laundryRepository.findByPhone(
      dto.phone,
      adminId,
      tx
    );

    if (dto.email) {
      const verifyLaundryEmail = await this.laundryRepository.findByEmail(
        dto.email,
        adminId,
        tx
      );

      if (verifyLaundryEmail !== null) {
        throw new ConflictException(
          'O email ja existe numa das suas lavandarias',
        );
      }
       
    }

    if (verifyLaundryName !== null) {
      throw new ConflictException('O nome ja existe numa das suas lavandarias');
    }

    if (verifyLaundryPhone !== null) {
      throw new ConflictException('O número de telefone indisponivel');
    }

    return await this.laundryRepository.create(adminId, dto, tx);
     } catch (error) {
      console.log(error)
      throw new BadRequestException('Erro ao criar a lavandaria.');
    }
  }

  async update(dto: LaundryDTO, laundryId: string) {
    await this.findById(laundryId);

    await this.laundryRepository.update(laundryId, dto);
  }

  async findAll(page: number = 1, offset: number = 10, laundryName?: string) {
    return await this.laundryRepository.findAll(page, offset, laundryName);
  }

  async findById(laundryId: string) {
    const laundry = await this.laundryRepository.findById(laundryId);
    if (laundry == null)
      throw new NotFoundException('Lavandaria não encontrada');

    return laundry;
  }

  async findByAdmin(adminId: string) {
    console.log(adminId)
    const laundry = await this.laundryRepository.findByAdmin(adminId);

    if (laundry == null)
      throw new NotFoundException('Lavandaria não encontrada');

    return laundry;
  }

  async findByOperator(operatorId: string) {
    const laundry = await this.laundryRepository.findByOperator(operatorId);

    if (laundry == null)
      throw new NotFoundException('Lavandaria não encontrada para este operador');

    return laundry;
  }

  async deleteById(laundryId: string) {
    await this.findById(laundryId);

    this.laundryRepository.deleteById(laundryId);
  }

  async deleteAllByAdmin(adminId: string) {
    this.laundryRepository.deleteAllByAdmin(adminId);
  }
}
