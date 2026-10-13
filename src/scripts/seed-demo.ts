import bcrypt from 'bcrypt';
import { eq, sql } from 'drizzle-orm';
import { env } from '../config/env';
import { closeDb, db } from '../db/connection';
import {
  clients,
  expenses,
  laundries,
  orderEvents,
  orderPayments,
  laundryService,
  operatorsLaundries,
  orders,
  orderService,
  smsWalletCustomer,
  subscriptionPlans,
  subscriptions,
  users,
} from '../db/schemasPath';

/**
 * Dados de demonstração (NUNCA em produção):
 *  staff@demo.mz / demo1234        - dono da plataforma
 *  rede@demo.mz / demo1234         - admin multi (2 lavandarias)
 *  lavamais@demo.mz / demo1234     - admin single
 *  operador@demo.mz / demo1234     - operador da Lava Mais
 */
const NAMES = ['Ana Machava', 'Carlos Mondlane', 'Fátima Cossa', 'João Tembe', 'Lurdes Sitoe', 'Pedro Nhantumbo', 'Rosa Mabunda', 'Tomás Chissano', 'Helena Muianga', 'Abel Macuácua', 'Celeste Matsinhe', 'Dércio Langa', 'Elsa Bila', 'Filipe Manjate', 'Graça Ubisse', 'Hélder Massingue'];
const SERVICES = [
  ['Lavar e passar (kg)', 120],
  ['Só passar (peça)', 40],
  ['Fato completo', 450],
  ['Edredão', 600],
  ['Cortinados (par)', 350],
  ['Lavagem a seco', 300],
] as const;

let seed = 42;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];

async function main() {
  if (env.NODE_ENV === 'production') throw new Error('Não use dados de demonstração em produção.');
  const password = await bcrypt.hash('demo1234', 10);
  const [existing] = await db.select().from(users).where(eq(users.email, 'staff@demo.mz'));
  if (existing) return console.info('Dados de demonstração já existem.');

  const plans = await db.select().from(subscriptionPlans);
  const planByName = (name: string) => plans.find((p) => p.name === name)!;

  await db.insert(users).values({ username: 'Suporte', email: 'staff@demo.mz', phone: '820000001', password, role: 'staff' });

  const tenants = [
    { email: 'rede@demo.mz', name: 'Marta Rede', phone: '840000010', type: 'multi' as const, plan: 'Profissional', laundries: [['Lava Bem Sommerschield', 'Av. Julius Nyerere, Maputo', '843000011'], ['Lava Bem Matola', 'Av. União Africana, Matola', '843000012']] },
    { email: 'lavamais@demo.mz', name: 'Jorge Lava Mais', phone: '840000020', type: 'single' as const, plan: 'Básico', laundries: [['Lava Mais Malhangalene', 'Rua de Tchamba, Maputo', '843000021']] },
  ];

  for (const [index, tenant] of tenants.entries()) {
    const [admin] = await db.insert(users).values({ username: tenant.name, email: tenant.email, phone: tenant.phone, password, role: 'admin', adminType: tenant.type }).returning();
    const now = Date.now();
    await db.insert(subscriptions).values({
      adminId: admin.id,
      planId: planByName(tenant.plan).id,
      status: index === 0 ? 'active' : 'trial',
      startedAt: new Date(now - 100 * 86_400_000),
      expiresAt: new Date(now + (index === 0 ? 40 : 5) * 86_400_000),
    });
    await db.insert(smsWalletCustomer).values({ adminId: admin.id, totalBalance: 150 });

    for (const [li, [name, location, phone]] of tenant.laundries.entries()) {
      const [laundry] = await db.insert(laundries).values({ name, location, phone, adminId: admin.id, hasSmSService: true }).returning();
      const catalog = await db.insert(laundryService).values(SERVICES.map(([n, price]) => ({ name: n, price: price + li * 10, laundryId: laundry.id }))).returning();

      const operatorIds: string[] = [];
      for (let o = 0; o < 2; o++) {
        const email = index === 1 && o === 0 ? 'operador@demo.mz' : `op${index}${li}${o}@demo.mz`;
        const [op] = await db.insert(users).values({ username: `${pick(NAMES).split(' ')[0]} (operador)`, email, phone: `8700${index}${li}${o}000`, password, role: 'operator' }).returning();
        await db.insert(operatorsLaundries).values({ operatorId: op.id, laundryId: laundry.id });
        operatorIds.push(op.id);
      }

      const laundryClients = await db
        .insert(clients)
        .values(NAMES.map((n, ci) => ({ name: n, phone: `84${index}${li}${String(ci).padStart(5, "0")}`, laundryId: laundry.id, operatorId: operatorIds[0], createdAt: new Date(now - (120 - ci * 6) * 86_400_000) })))
        .returning();

      let seq = 999;
      for (let day = 120; day >= 0; day--) {
        const perDay = Math.floor(random() * (li === 0 ? 7 : 4)) + (new Date(now - day * 86_400_000).getDay() === 6 ? 3 : 0);
        for (let k = 0; k < perDay; k++) {
          const orderDate = new Date(now - day * 86_400_000 - Math.floor(random() * 10 * 3_600_000));
          const lines = Array.from({ length: 1 + Math.floor(random() * 2) }, () => {
            const s = pick(catalog);
            const quantity = 1 + Math.floor(random() * 4);
            return { s, quantity, total: s.price * quantity };
          });
          const value = lines.reduce((sum, l) => sum + l.total, 0);
          const age = day;
          const status = age > 4 ? (random() < 0.04 ? 'cancelled' : 'delivered') : age > 1 ? pick(['ready', 'delivered', 'in_processing'] as const) : 'in_processing';
          const paid = status !== 'cancelled' && (status === 'delivered' ? random() < 0.92 : random() < 0.4);
          const paidAtRaw = paid ? new Date(orderDate.getTime() + (status === 'delivered' ? 2 : 0) * 86_400_000) : null;
          const paidAt = paidAtRaw && paidAtRaw.getTime() > now ? new Date(now) : paidAtRaw;
          // Alguns clientes deixam um adiantamento de metade
          const deposit = !paid && status !== 'cancelled' && random() < 0.35 ? Math.round(value / 2) : 0;
          const method = pick(['cash', 'cash', 'cash', 'mpesa', 'mpesa', 'emola', 'mkesh'] as const);
          seq += 1;
          const [order] = await db
            .insert(orders)
            .values({
              orderNumber: `PED-${seq}`,
              laundryId: laundry.id,
              clientId: pick(laundryClients).id,
              operatorId: pick(operatorIds),
              status,
              value,
              paymentStatus: paid ? 'paid' : deposit > 0 ? 'partial' : 'not_paid',
              paidAmount: paid ? value : deposit,
              dueDate: new Date(orderDate.getTime() + 2 * 86_400_000),
              pieceCount: lines.reduce((sum, l) => sum + l.quantity, 0),
              orderDate,
              paidAt,
              readyAt: status === 'ready' || status === 'delivered' ? new Date(orderDate.getTime() + 86_400_000) : null,
              deliveredAt: status === 'delivered' ? new Date(Math.min(now, orderDate.getTime() + 2 * 86_400_000)) : null,
              cancelledAt: status === 'cancelled' ? orderDate : null,
            })
            .returning();
          await db.insert(orderService).values(lines.map((l) => ({ orderId: order.id, serviceId: l.s.id, quantity: l.quantity, price: l.s.price, total: l.total })));
          await db.insert(orderEvents).values({ orderId: order.id, userId: order.operatorId, type: 'created', details: { value }, createdAt: orderDate });
          if (deposit > 0) {
            await db.insert(orderPayments).values({ orderId: order.id, laundryId: laundry.id, amount: deposit, method, receivedBy: order.operatorId, createdAt: orderDate });
          }
          if (paid && paidAt) {
            await db.insert(orderPayments).values({ orderId: order.id, laundryId: laundry.id, amount: value, method, receivedBy: order.operatorId, createdAt: paidAt });
          }
        }
      }
      await db.update(laundries).set({ orderSeq: seq, nuit: `40012345${li}` }).where(eq(laundries.id, laundry.id));

      // Despesas semanais típicas
      for (let week = 16; week >= 0; week--) {
        const expenseDate = new Date(now - week * 7 * 86_400_000).toISOString().slice(0, 10);
        await db.insert(expenses).values([
          { laundryId: laundry.id, category: 'detergents', amount: 1500 + Math.round(random() * 800), description: 'Detergente e amaciador', paidFromCash: true, expenseDate },
          { laundryId: laundry.id, category: 'transport', amount: 300 + Math.round(random() * 300), description: 'Chapa / combustível', paidFromCash: true, expenseDate },
        ]);
        if (week % 4 === 0) {
          await db.insert(expenses).values([
            { laundryId: laundry.id, category: 'electricity', amount: 4500 + Math.round(random() * 1500), description: 'Credelec', expenseDate },
            { laundryId: laundry.id, category: 'water', amount: 1800 + Math.round(random() * 600), description: 'FIPAG', expenseDate },
            { laundryId: laundry.id, category: 'rent', amount: 15000, description: 'Renda do espaço', expenseDate },
          ]);
        }
      }
    }
  }

  const [{ total }] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(orders);
  console.info(`Dados de demonstração criados (${total} pedidos). Palavra-passe de todas as contas: demo1234`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
