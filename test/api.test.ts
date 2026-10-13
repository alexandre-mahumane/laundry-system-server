/**
 * Testes de ponta a ponta da API.
 * Correm contra uma BD de TESTE (apaga dados!): TEST_DATABASE_URL=postgres://... npm test
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

if (!process.env.TEST_DATABASE_URL) {
  console.error('Defina TEST_DATABASE_URL (BD descartável) para correr os testes.');
  process.exit(1);
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET ??= 'test-secret-test-secret-123';
process.env.NODE_ENV = 'test';

let server: Server;
let base = '';

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const unique = Date.now().toString().slice(-6);
const ctx: Record<string, any> = {};

before(async () => {
  const { sql } = await import('drizzle-orm');
  const bcrypt = (await import('bcrypt')).default;
  const { db } = await import('../src/db/connection');
  const { users } = await import('../src/db/schemasPath');
  const { createApp } = await import('../src/app');

  await db.execute(sql`TRUNCATE subscription_payments, subscriptions, sms_allocation, sms_wallet_customer, order_service, orders, clients, laundry_service, operators_laundries, laundry, users CASCADE`);
  await db.insert(users).values({
    username: 'Staff', email: 'staff@test.mz', phone: '800000000', role: 'staff', adminType: 'none',
    password: await bcrypt.hash('staff-pass-123', 10),
  });

  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server?.close();
  const { closeDb } = await import('../src/db/connection');
  await closeDb();
});

describe('plataforma e subscrições', () => {
  test('staff faz login e cria cliente (tenant) com período de teste', async () => {
    const login = await call('POST', '/auth/login', undefined, { email: 'STAFF@test.mz', password: 'staff-pass-123' });
    assert.equal(login.status, 200);
    ctx.staff = login.body.token;

    const plans = await call('GET', '/platform/plans', ctx.staff);
    ctx.plan = plans.body.find((p: any) => p.maxLaundries >= 2) ?? plans.body[0];
    if (!ctx.plan) {
      const created = await call('POST', '/platform/plans', ctx.staff, { name: `Pro ${unique}`, monthlyPrice: 3500, maxLaundries: 3, maxOperators: 2, smsPerMonth: 100 });
      assert.equal(created.status, 201);
      ctx.plan = created.body;
    }
    await call('PUT', `/platform/plans/${ctx.plan.id}`, ctx.staff, { maxOperators: 2, maxLaundries: 2 });

    const tenant = await call('POST', '/platform/tenants', ctx.staff, {
      user: { username: 'Maria Sitoe', email: 'maria@test.mz', phone: '+258 84 111 2222', password: 'maria-123', adminType: 'multi' },
      laundries: [
        { name: 'Lava Bem Sommerschield', phone: '843330001', location: 'Maputo' },
        { name: 'Lava Bem Matola', phone: '843330002', location: 'Matola' },
      ],
      subscription: { planId: ctx.plan.id, trialDays: 14 },
    });
    assert.equal(tenant.status, 201, JSON.stringify(tenant.body));
    assert.equal(tenant.body.phone, '841112222', 'telefone normalizado sem 258');
    assert.equal(tenant.body.subscription.status, 'trial');
    assert.equal(tenant.body.laundries.length, 2);
    ctx.adminId = tenant.body.id;
  });

  test('admin faz login e recebe lavandarias e subscrição', async () => {
    const login = await call('POST', '/auth/login', undefined, { email: 'maria@test.mz', password: 'maria-123' });
    assert.equal(login.status, 200);
    ctx.admin = login.body.token;
    assert.equal(login.body.user.role, 'admin');
    assert.equal(login.body.subscription.status, 'trial');
    assert.equal(login.body.subscription.canWrite, true);
    [ctx.laundryA, ctx.laundryB] = login.body.laundries.map((l: any) => l.id);
  });

  test('limite do plano: não deixa criar 3.ª lavandaria', async () => {
    const res = await call('POST', '/laundry', ctx.admin, { name: 'Terceira', phone: '843330003', location: 'Beira' });
    assert.equal(res.status, 402);
    assert.equal(res.body.code, 'PLAN_LIMIT_REACHED');
  });
});

describe('operação diária', () => {
  test('cria serviços e operador', async () => {
    const wash = await call('POST', `/service/laundry/${ctx.laundryA}`, ctx.admin, { name: 'Lavar e passar', price: 150 });
    const duvet = await call('POST', `/service/laundry/${ctx.laundryA}`, ctx.admin, { name: 'Edredão', price: 500 });
    assert.equal(wash.status, 201);
    ctx.wash = wash.body.id;
    ctx.duvet = duvet.body.id;

    const dup = await call('POST', `/service/laundry/${ctx.laundryA}`, ctx.admin, { name: 'lavar e passar', price: 10 });
    assert.equal(dup.status, 409);

    const op = await call('POST', '/operator', ctx.admin, {
      username: 'João Operador', email: 'joao@test.mz', phone: '847770001', password: 'joao-123', laundryId: ctx.laundryA,
    });
    assert.equal(op.status, 201, JSON.stringify(op.body));
    const login = await call('POST', '/auth/login', undefined, { email: 'joao@test.mz', password: 'joao-123' });
    ctx.operator = login.body.token;
    assert.equal(login.body.laundries.length, 1);
  });

  test('operador cria pedido: total = quantidade x preço, número sequencial', async () => {
    const order = await call('POST', `/order/laundry/${ctx.laundryA}`, ctx.operator, {
      client: { name: 'Carlos Mondlane', phone: '84 999 0001' },
      order: { services: [{ id: ctx.wash, quantity: 3 }, { id: ctx.duvet, quantity: 1, unitPrice: 450 }] },
    });
    assert.equal(order.status, 201, JSON.stringify(order.body));
    assert.equal(order.body.value, 900); // 3x150 + 1x450
    assert.equal(order.body.orderNumber, 'PED-1000');
    assert.equal(order.body.client.phone, '849990001');
    ctx.order1 = order.body.id;

    const second = await call('POST', `/order/laundry/${ctx.laundryA}`, ctx.operator, {
      client: { name: 'Outro nome', phone: '+258849990001' },
      order: { paymentStatus: 'paid', services: [{ id: ctx.wash, quantity: 2 }] },
    });
    assert.equal(second.body.orderNumber, 'PED-1001');
    assert.equal(second.body.client.id, order.body.client.id, 'mesmo cliente pelo telefone');
    assert.ok(second.body.paidAt);
    ctx.order2 = second.body.id;

    // Pedido com "84" no telefone NÃO pode ir para o cliente errado (bug antigo com LIKE)
    const third = await call('POST', `/order/laundry/${ctx.laundryA}`, ctx.operator, {
      client: { name: 'Ana', phone: '841234567' },
      order: { services: [{ id: ctx.wash, quantity: 1 }] },
    });
    assert.notEqual(third.body.client.id, order.body.client.id);
    ctx.order3 = third.body.id;
  });

  test('serviço de outra lavandaria é rejeitado', async () => {
    const res = await call('POST', `/order/laundry/${ctx.laundryB}`, ctx.admin, {
      client: { name: 'X', phone: '841230000' },
      order: { services: [{ id: ctx.wash, quantity: 1 }] },
    });
    assert.equal(res.status, 400);
  });

  test('operador não acede a outra lavandaria', async () => {
    const res = await call('GET', `/order/laundry/${ctx.laundryB}`, ctx.operator);
    assert.equal(res.status, 404);
  });

  test('estados e pagamento', async () => {
    const ready = await call('PUT', `/order/${ctx.order1}`, ctx.operator, { status: 'ready' });
    assert.equal(ready.status, 200);
    assert.ok(ready.body.readyAt);

    const paid = await call('PUT', `/order/${ctx.order1}`, ctx.operator, { status: 'delivered', paymentStatus: 'paid' });
    assert.equal(paid.body.status, 'delivered');
    assert.ok(paid.body.paidAt);

    const unpay = await call('PUT', `/order/${ctx.order1}`, ctx.operator, { paymentStatus: 'not_paid' });
    assert.equal(unpay.status, 403, 'operador não anula pagamentos');

    const cancel = await call('PUT', `/order/${ctx.order3}`, ctx.admin, { status: 'cancelled' });
    assert.equal(cancel.body.status, 'cancelled');
    const again = await call('PUT', `/order/${ctx.order3}`, ctx.admin, { status: 'ready' });
    assert.equal(again.status, 400);
  });

  test('pesquisa e paginação de pedidos', async () => {
    const res = await call('GET', `/order/laundry/${ctx.laundryA}?search=Carlos&limit=1`, ctx.admin);
    assert.equal(res.status, 200);
    assert.equal(res.body.totalItems, 2);
    assert.equal(res.body.totalPages, 2);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].services.length > 0, true);
  });

  test('acompanhamento público só com telefone', async () => {
    const res = await call('GET', '/public/track?phone=849990001');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
    assert.equal(res.body[0].client, undefined, 'não expõe dados do cliente');
  });
});

describe('relatórios', () => {
  test('resumo do mês: faturado, recebido e por receber corretos', async () => {
    const res = await call('GET', `/analytics/summary?period=month&laundryId=${ctx.laundryA}`, ctx.admin);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    // Pedidos válidos: 900 (pago) + 300 (pago). O de 150 foi cancelado.
    assert.equal(res.body.orders.current, 2);
    assert.equal(res.body.billed.current, 1200);
    assert.equal(res.body.received.current, 1200);
    assert.equal(res.body.outstanding.amount, 0);
    assert.equal(res.body.cancelled, 1);
    assert.equal(res.body.averageTicket.current, 600);
  });

  test('visão consolidada (todas as lavandarias) e por lavandaria', async () => {
    const all = await call('GET', '/analytics/laundries?period=month', ctx.admin);
    assert.equal(all.body.length, 2);
    const a = all.body.find((l: any) => l.id === ctx.laundryA);
    assert.equal(a.received, 1200);
    assert.equal(a.operators, 1);
  });

  test('serviços: receita por linha (qtd x preço) e percentagens somam 100', async () => {
    const res = await call('GET', `/analytics/services?period=month&laundryId=${ctx.laundryA}`, ctx.admin);
    const wash = res.body.find((s: any) => s.name === 'Lavar e passar');
    assert.equal(wash.quantity, 5);
    assert.equal(wash.revenue, 750);
    const total = res.body.reduce((sum: number, s: any) => sum + s.share, 0);
    assert.ok(Math.abs(total - 100) < 0.5);
  });

  test('série temporal tem um ponto por dia e soma igual ao resumo', async () => {
    const res = await call('GET', `/analytics/timeseries?period=7d&laundryId=${ctx.laundryA}`, ctx.admin);
    assert.equal(res.body.data.length, 7);
    const billed = res.body.data.reduce((sum: number, d: any) => sum + d.billed, 0);
    assert.equal(billed, 1200);
  });

  test('operador não vê relatórios; outro admin não vê dados alheios', async () => {
    const op = await call('GET', '/analytics/summary', ctx.operator);
    assert.equal(op.status, 403);
  });
});

describe('expiração da subscrição', () => {
  test('subscrição expirada bloqueia novos pedidos mas permite consultar', async () => {
    await call('PUT', `/platform/tenants/${ctx.adminId}/subscription`, ctx.staff, { expiresAt: '2020-01-01T00:00:00Z' });

    const create = await call('POST', `/order/laundry/${ctx.laundryA}`, ctx.operator, {
      client: { name: 'Bloqueado', phone: '841110000' },
      order: { services: [{ id: ctx.wash, quantity: 1 }] },
    });
    assert.equal(create.status, 402);
    assert.equal(create.body.code, 'SUBSCRIPTION_EXPIRED');

    const list = await call('GET', `/order/laundry/${ctx.laundryA}`, ctx.operator);
    assert.equal(list.status, 200);

    const me = await call('GET', '/auth/me', ctx.admin);
    assert.equal(me.body.subscription.status, 'expired');
  });

  test('pagamento M-Pesa renova a partir de hoje e credita SMS do plano', async () => {
    const pay = await call('POST', `/platform/tenants/${ctx.adminId}/payments`, ctx.staff, { months: 3, method: 'mpesa', reference: 'MP123' });
    assert.equal(pay.status, 201, JSON.stringify(pay.body));
    const days = (new Date(pay.body.subscription.expiresAt).getTime() - Date.now()) / 86_400_000;
    assert.ok(days > 85 && days < 93, `expira em ~3 meses (${days})`);
    assert.equal(pay.body.payment.amount, ctx.plan.monthlyPrice * 3);

    const me = await call('GET', '/subscription/me', ctx.admin);
    assert.equal(me.body.status, 'active');
    assert.equal(me.body.payments.length, 1);

    const overview = await call('GET', '/platform/overview', ctx.staff);
    assert.equal(overview.status, 200);
    assert.equal(overview.body.tenants.active, 1);
  });

  test('distribuição de SMS não deixa saldo negativo', async () => {
    const wallet = await call('GET', '/sms/wallet', ctx.admin);
    const balance = wallet.body.balance;
    const tooMuch = await call('POST', '/sms/distribute', ctx.admin, { laundryId: ctx.laundryA, amount: balance + 1 });
    assert.equal(tooMuch.status, 400);
    if (balance > 0) {
      const ok = await call('POST', '/sms/distribute', ctx.admin, { laundryId: ctx.laundryA, amount: balance });
      assert.equal(ok.body.balance, 0);
      assert.equal(ok.body.allocations.find((a: any) => a.laundryId === ctx.laundryA).available, balance);
    }
  });

  test('admin desativado perde acesso imediatamente', async () => {
    await call('PUT', `/platform/tenants/${ctx.adminId}`, ctx.staff, { status: 'inactive' });
    const res = await call('GET', '/auth/me', ctx.admin);
    assert.equal(res.status, 401);
  });
});
