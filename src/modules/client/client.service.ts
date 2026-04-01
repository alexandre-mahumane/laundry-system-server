import { ClientDto } from '../../types/client.dto';
import { ClientRepository } from './client.repository';
import { ConflictException } from '../../helpers/GlobalException/api.error';
import { NotFoundException } from '../../helpers/GlobalException/notfound.exception';
import { sendEmail } from '../../helpers/email';

export class ClientService {
  private clientRepository = new ClientRepository();

  async create(laundryId: string, operatorId: string, dto: ClientDto) {
    const checkPhone = await this.clientRepository.findByPhone(laundryId, dto.phone);

    if (checkPhone && checkPhone.length > 0) {
      throw new ConflictException(
        'Já existe um cliente com esse número de telefone',
      );
    }

    const client = await this.clientRepository.create(
      laundryId,
      operatorId,
      dto,
    );

    return client;
  }

  async update(clientId: string, dto: ClientDto) {
    const checkClient = this.clientRepository.findById(clientId);

    if (checkClient == null) {
      throw new NotFoundException('Usuario não encontrado');
    }

    this.clientRepository.update(clientId, dto);
  }

  async findAllByOperator(
    operatorId: string,
    page: number = 1,
    limit: number = 1,
    phone?: string,
  ) {
    return await this.clientRepository.findAllByOperatorId(
      operatorId,
      page,
      limit,
      phone,
    );
  }
  async findAllByLaundry(
    laundryId: string,
    page: number = 1,
    limit: number = 1,
    phone?: string,
  ) {
    return await this.clientRepository.findAllByLaundryId(
      laundryId,
      page,
      limit,
      phone,
    );
  }

  async findByPhone(laundryId: string, phone: string) {
    return await this.clientRepository.findByPhone(laundryId, phone);
  }

  async findById(clientId: string) {
    const client = await this.clientRepository.findById(clientId);
    if (!client) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return client;
  }
}
