import { Request, Response } from 'express';
import { LaundryServiceService } from './laundry-service.service';
import { LaundryServiceDTO } from '../../types/laundry.dto';

export class LaundryServiceController {
  private laundryService = new LaundryServiceService();

  async create(req: Request, res: Response) {
    const laundryId = req.params.laundryId;
    const dto: LaundryServiceDTO = req.body;
    await this.laundryService.create(dto, laundryId);

    return res.status(201).json({ mesage: 'Serviço criado com sucesso' });
  }

  async update(req: Request, res: Response) {
    const { serviceId, laundryId } = req.params;
    const dto: LaundryServiceDTO = req.body;
    await this.laundryService.update(dto, laundryId, serviceId);

    return res.status(200).json({ mesage: 'Serviço atualizado com sucesso' });
  }
  async findById(req: Request, res: Response) {
    const { serviceId } = req.params;
    const result = await this.laundryService.findById(serviceId);

    return res.status(200).json(result);
  }
  async deleteById(req: Request, res: Response) {
    const { serviceId } = req.params;
    await this.laundryService.deleteById(serviceId);

    return res.status(200).json({ mesage: 'Serviço apagado com sucesso' });
  }
  async findAllByLaundry(req: Request, res: Response) {
    const { laundryId } = req.params;
    const result = await this.laundryService.findAllByLaundry(laundryId);

    return res.status(200).json(result);
  }
}
