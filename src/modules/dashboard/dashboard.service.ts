import { LaundryService } from '../laundry/laundry.service';
import { OrdersService } from '../orders/orders.service';
import { OperatorsService } from '../operators/operators.service';
import { UserService } from '../user/user.service';

interface Alert {
  id: string;
  type: 'warning' | 'info' | 'error';
  laundryId?: string;
  laundryName: string;
  title: string;
  message: string;
  createdAt: string;
}

interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: string;
  available: boolean;
  route?: string;
}

export class DashboardService {
  private laundryService = new LaundryService();
  private ordersService = new OrdersService();
  private operatorsService = new OperatorsService();
  private userService = new UserService();

  async getAlerts(userId: string): Promise<Alert[]> {
    const user = await this.userService.findUserById(userId);
    const laundries = await this.laundryService.findByAdmin(userId);
    
    const alerts: Alert[] = [];
    
    for (const laundry of laundries) {
      // Check for low activity (last 3 days)
      const recentOrders = await this.ordersService.getOrdersByLaundryLast3Days(laundry.id);
      
      if (recentOrders.length < 5) {
        alerts.push({
          id: `Baixa Atividade-${laundry.id}`,
          type: 'warning',
          laundryId: laundry.id,
          laundryName: laundry.name,
          title: laundry.name,
          message: `Baixa atividade: Apenas ${recentOrders.length} pedidos nos últimos 3 dias. Verifique se há problemas operacionais ou considere ações de marketing.`,
          createdAt: new Date().toISOString()
        });
      }

      // Check for pending orders
      const pendingOrders = await this.ordersService.getPendingOrdersByLaundry(laundry.id);
      
      if (pendingOrders.length > 10) {
        alerts.push({
          id: `Pedidos pendentes-${laundry.id}`,
          type: 'warning',
          laundryId: laundry.id,
          laundryName: laundry.name,
          title: laundry.name,
          message: `Acúmulo de processamento: Existem ${pendingOrders.length} pedidos em estado de processamento. Aumente a capacidade ou verifique gargalos.`,
          createdAt: new Date().toISOString()
        });
      }
    }

    // Sort by type priority: error > warning > info
    const priorityOrder = { error: 0, warning: 1, info: 2 };
    return alerts.sort((a, b) => priorityOrder[a.type] - priorityOrder[b.type]);
  }

  async getQuickActions(userId: string): Promise<QuickAction[]> {
    const user = await this.userService.findUserById(userId);
    const isMultiAdmin = user.adminType === 'multi';
    const isSingleAdmin = user.adminType === 'single';
    
    const actions: QuickAction[] = [];

    if (isMultiAdmin) {
      actions.push(
        {
          id: 'add-laundry',
          title: 'Nova Lavandaria',
          description: 'Adicionar nova unidade',
          icon: 'Store',
          available: true,
          route: '/multi-admin/laundries'
        },
        {
          id: 'add-operator',
          title: 'Adicionar Operador',
          description: 'Contratar novo operador',
          icon: 'Users',
          available: true,
          route: '/multi-admin/operators'
        },
        {
          id: 'manage-services',
          title: 'Gerir Serviços',
          description: 'Atualizar preços e serviços',
          icon: 'Package',
          available: true,
          route: '/multi-admin/services'
        },
        {
          id: 'view-reports',
          title: 'Ver Relatórios',
          description: 'Estatísticas detalhadas',
          icon: 'TrendingUp',
          available: true,
          route: '/multi-admin/reports'
        }
      );
    }

    if (isSingleAdmin) {
      actions.push(
        {
          id: 'add-operator',
          title: 'Adicionar Operador',
          description: 'Contratar novo operador',
          icon: 'Users',
          available: true,
          route: '/admin/operadores'
        },
        {
          id: 'view-orders',
          title: 'Ver Pedidos',
          description: 'Gerir pedidos ativos',
          icon: 'Package',
          available: true,
          route: '/admin/pedidos'
        },
        {
          id: 'view-reports',
          title: 'Ver Relatórios',
          description: 'Esta estatísticas',
          icon: 'TrendingUp',
          available: true,
          route: '/admin/relatorios'
        },
        {
          id: 'settings',
          title: 'Configurações',
          description: 'Ajustar preferências',
          icon: 'Settings',
          available: true,
          route: '/admin/configuracoes'
        }
      );
    }

    return actions;
  }
}
