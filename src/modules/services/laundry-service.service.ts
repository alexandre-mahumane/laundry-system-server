import { InternalException } from '../../helpers/GlobalException/internalServer.exception';
import { NotFoundException } from '../../helpers/GlobalException/notfound.exception';
import { LaundryServiceDTO } from '../../types/laundry.dto';
import { LaundryServiceRepository } from './service.repository';

export class LaundryServiceService {
  private laundryRepository = new LaundryServiceRepository();

  async create(dto: LaundryServiceDTO, laundryId: string) {
    const checkName = await this.laundryRepository.findByName(
      dto.name,
      laundryId,
    );

    if (checkName !== null) {
      throw new NotFoundException('O nome do serviço ja existe');
    }

    await this.laundryRepository.create(laundryId, dto);
  }

  async update(dto: LaundryServiceDTO, laundryId: string, serviceId: string) {
    const checkName = await this.laundryRepository.findByName(
      dto.name,
      laundryId,
    );

    if (checkName !== null) {
      throw new NotFoundException('O nome do serviço ja existe');
    }

    await this.laundryRepository.update(serviceId, dto);
  }

  async findById(serviceId: string) {
    try {
      
  
    const result = await this.laundryRepository.findById(serviceId);

    if (result == null) {
      throw new NotFoundException('Serviço não encontrado');
    }

    return result;
      } catch (error) {
        console.log(error)
        throw new InternalException('Erro ao buscar serviço');
    }
  }

  async findAllByLaundry(
    laundryId: string,
    page: number = 1,
    offset: number = 10,
  ) {
    return await this.laundryRepository.findAllByLaundryId(
      laundryId,
      page,
      offset,
    );
  }

  async deleteById(serviceId: string) {
    await this.laundryRepository.deleteById(serviceId);
  }
}
