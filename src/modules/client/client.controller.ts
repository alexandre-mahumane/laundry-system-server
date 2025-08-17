import { Request, Response } from 'express';
import { ClientService } from './client.service';
export class ClientController {
  private clientService = new ClientService();

  async create(req: Request, res: Response) {
    const laundryId = req.params.laundryId;
    const operatorId = req.params.operatorId;
    const clientDto = req.body;

    await this.clientService.create(laundryId, operatorId, clientDto);

    return res.status(201).json({ message: 'Cliente criado com sucesso' });
  }

  async update(req: Request, res: Response) {
    const clientId = req.params.clientId;
    const clientDto = req.body;

    await this.clientService.update(clientId, clientDto);

    return res.status(200).json({ message: 'Cliente atualizado com sucesso' });
  }
 
  async findById(req: Request, res: Response) { 
    const clientId = req.params.clientId;

    const result = await this.clientService.findById(clientId);

    return res.status(200).json(result);
  } 

  async findByPhone(req: Request, res: Response) {
    const laundryId = req.params.laundryId;
    const phone = req.params.phone;

    const result = await this.clientService.findByPhone(laundryId, phone);

    return res.status(200).json(result[0]);
  } 

  async findAllByOperatorId(req: Request, res: Response) {
    const operatorId = req.params.operatorId;
    const page = Number(req.query.page);
    const offset = Number(req.query.offset);

    const result = await this.clientService.findAllByLaundry(
      operatorId,
      page,
      offset,
    );

    return res.status(200).json(result);
  }

  async findAllByLandry(req: Request, res: Response) {
    const laundryId = req.params.laundryId;
    const page = Number(req.query.page);
    const offset = Number(req.query.offset);

    const result = await this.clientService.findAllByLaundry(
      laundryId,
      page,
      offset,
    );

    return res.status(200).json(result);
  }
}
