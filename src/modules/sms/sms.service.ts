import { SmsRepository } from './sms.repository';
import { AllocateSmsDto } from '../../types/sms.dto';
import { LaundryService } from '../laundry/laundry.service';
import { BadRequestException } from '../../helpers/GlobalException/badrequest.exception';
import { NotFoundException } from '../../helpers/GlobalException/notfound.exception';

export class SmsService {
  private smsRepository = new SmsRepository();
  private laundryService = new LaundryService();

  async createWallet(adminId: string) {
    const existing = await this.smsRepository.findWalletByAdminId(adminId);
    if (existing) return existing;
    return await this.smsRepository.createWallet(adminId);
  }

  async getWallet(adminId: string) {
    const wallet = await this.smsRepository.findWalletByAdminId(adminId);
    let finalWallet;
    if (!wallet) {
      finalWallet = await this.createWallet(adminId);
    } else {
      finalWallet = wallet;
    }

    const stats = await this.smsRepository.getAggregatedStats(finalWallet.id);

    return {
      ...finalWallet,
      ...stats,
    };
  }

  async getAllocation(laundryId: string) {
    const allocation =
      await this.smsRepository.findAllocationByCompanyId(laundryId);
    if (!allocation) {
      return null;
    }
    return allocation;
  }

  async distributeSms(adminId: string, dto: AllocateSmsDto) {
    const { companyId, amount } = dto;
    if (amount === 0)
      throw new BadRequestException('A quantidade deve ser diferente de zero');

    const laundry = await this.laundryService.findById(companyId);
    if (!laundry) {
      throw new NotFoundException('Lavandaria não encontrada');
    }
    if (laundry.adminId !== adminId) {
      throw new BadRequestException(
        'Esta lavandaria não pertence a este administrador',
      );
    }

    const wallet = await this.smsRepository.findWalletByAdminId(adminId); // Use basic find to avoid recursion or extra stats
    if (!wallet) {
      throw new BadRequestException('Carteira não encontrada');
    }

    let allocation = await this.smsRepository.findAllocationByWalletAndCompany(
      wallet.id,
      companyId,
    );
    if (!allocation) {
      if (amount < 0)
        throw new BadRequestException('Não há alovação para remover');
      allocation = await this.smsRepository.createAllocation(
        wallet.id,
        companyId,
      );
    }

    if (amount > 0) {
      if (wallet.totalBalance < amount) {
        throw new BadRequestException('Saldo insuficiente na carteira');
      }
      await this.smsRepository.updateWalletBalance(
        wallet.id,
        wallet.totalBalance - amount,
      );
      await this.smsRepository.updateAllocation(
        allocation.id,
        allocation.smsAllocated + amount,
        allocation.smsConsumed,
      );
    } else {
      const removeAmount = Math.abs(amount);
      const availableInAllocation =
        allocation.smsAllocated - allocation.smsConsumed;

      if (availableInAllocation < removeAmount) {
        throw new BadRequestException(
          'Saldo insuficiente na lavandaria para remover (apenas SMS não consumidas podem ser removidas)',
        );
      }

      await this.smsRepository.updateWalletBalance(
        wallet.id,
        wallet.totalBalance + removeAmount,
      );
      await this.smsRepository.updateAllocation(
        allocation.id,
        allocation.smsAllocated - removeAmount,
        allocation.smsConsumed,
      );
    }

    const updatedWallet = await this.smsRepository.findWalletByAdminId(adminId);
    const updatedAllocation =
      await this.smsRepository.findAllocationByCompanyId(companyId);

    return {
      walletBalance: updatedWallet?.totalBalance || 0,
      allocation: updatedAllocation,
    };
  }

  async sendOrderReadySms(
    laundryId: string,
    phone: string,
    orderNumber: string,
  ) {
    const allocation =
      await this.smsRepository.findAllocationByCompanyId(laundryId);
    if (!allocation) {
      console.warn(`No SMS allocation for laundry ${laundryId}`);
      return false;
    }

    const laundry = await this.laundryService.findById(laundryId);
    if (!laundry.hasSmSService) {
      console.warn(`Laundry ${laundryId} does not have SMS service enabled`);
      return false;
    }

    const available = allocation.smsAllocated - allocation.smsConsumed;
    if (available < 1) {
      console.warn(`Insufficient SMS credits for laundry ${laundryId}`);
      return false;
    }

    console.log(
      `[SMS MOCK] Sending to ${phone}: O seu pedido ${orderNumber} está pronto para levantamento.`,
    );

    await this.smsRepository.incrementConsumed(allocation.id);
    return true;
  }
}
