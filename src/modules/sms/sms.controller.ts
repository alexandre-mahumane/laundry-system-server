import { Request, Response } from 'express';
import { SmsService } from './sms.service';
import { AllocateSmsDto } from '../../types/sms.dto';

export class SmsController {
  private smsService = new SmsService(); 

  createWallet = async (req: Request, res: Response) => {
      try {
          const adminId = req.user.userId; 
          const wallet = await this.smsService.createWallet(adminId);
          return res.status(201).json(wallet);
      } catch (error: any) {
          const statusCode = error.statusCode || 500;
          const message = error.message || 'Erro ao criar carteira SMS';
          return res.status(statusCode).json({ message });
      }
  }

  getWallet = async (req: Request, res: Response) => {
      try {
          const adminId = req.user.userId;
          const wallet = await this.smsService.getWallet(adminId);
          return res.status(200).json(wallet);
      } catch (error: any) {
          const statusCode = error.statusCode || 500;
          const message = error.message || 'Erro ao buscar carteira SMS';
          return res.status(statusCode).json({ message });
      }
  }

  distributeSms = async (req: Request, res: Response) => {
      try {
          const adminId = req.user.userId;
          const dto: AllocateSmsDto = req.body;
          const result = await this.smsService.distributeSms(adminId, dto);
          return res.status(200).json(result);
      } catch (error: any) {
          const statusCode = error.statusCode || 500;
          const message = error.message || 'Erro ao distribuir SMS';
          console.error('Error in distributeSms:', error);
          return res.status(statusCode).json({ message });
      }
  }

  getAllocation = async (req: Request, res: Response) => {
      try {
          const { laundryId } = req.params;
          const allocation = await this.smsService.getAllocation(laundryId);
          return res.status(200).json(allocation || { smsAllocated: 0, smsConsumed: 0 });
      } catch (error: any) {
          const statusCode = error.statusCode || 500;
          const message = error.message || 'Erro ao buscar alocação SMS';
          return res.status(statusCode).json({ message });
      }
  }
}
