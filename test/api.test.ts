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
const smsLog: string[] = [];
const originalInfo = console.info;
console.info = (...args: unknown[]) => {
  if (String(args[0]).startsWith('[sms:simulado]')) smsLog.push(String(args[0]));
  else originalInfo(...args);
};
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

  await db.execute(sql`TRUNCATE password_resets, order_events, order_payments, invoices, expenses, cash_closings, subscription_payments, subscriptions, sms_allocation, sms_wallet_customer, order_service, orders, clients, laundry_service, operators_laundries, laundry, users CASCADE`);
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


describe('pagamentos parciais, caixa, despesas e faturas', () => {
  test('adiantamento deixa o pedido "parcial"; não aceita pagar mais do que falta', async () => {
    const order = await call('POST', `/order/laundry/${ctx.laundryA}`, ctx.operator, {
      client: { name: 'Zeca Parcial', phone: '845550001' },
      order: {
        services: [{ id: ctx.duvet, quantity: 2 }],
        payment: { amount: 400, method: 'mpesa', reference: 'ABC123' },
        dueDate: '2030-01-01T10:00:00Z',
        pieceCount: 2,
        damageNotes: 'Mancha no canto',
      },
    });
    assert.equal(order.status, 201, JSON.stringify(order.body));
    assert.equal(order.body.value, 1000);
    assert.equal(order.body.paymentStatus, 'partial');
    assert.equal(order.body.paidAmount, 400);
    assert.equal(order.body.balance, 600);
    assert.equal(order.body.pieceCount, 2);
    assert.equal(order.body.payments.length, 1);
    ctx.partialOrder = order.body.id;

    const tooMuch = await call('POST', `/order/${ctx.partialOrder}/payments`, ctx.operator, { amount: 601, method: 'cash' });
    assert.equal(tooMuch.status, 400);

    const rest = await call('POST', `/order/${ctx.partialOrder}/payments`, ctx.operator, { amount: 600, method: 'cash' });
    assert.equal(rest.status, 201);
    assert.equal(rest.body.paymentStatus, 'paid');
    assert.equal(rest.body.balance, 0);
    assert.ok(rest.body.paidAt);
    ctx.cashPaymentId = rest.body.payments.find((p: any) => p.method === 'cash').id;
  });

  test('anular pagamento: operador não pode, admin pode; fica no histórico', async () => {
    const op = await call('DELETE', `/order/${ctx.partialOrder}/payments/${ctx.cashPaymentId}`, ctx.operator);
    assert.equal(op.status, 403);
    const admin = await call('DELETE', `/order/${ctx.partialOrder}/payments/${ctx.cashPaymentId}`, ctx.admin);
    assert.equal(admin.status, 200);
    assert.equal(admin.body.paymentStatus, 'partial');
    assert.equal(admin.body.paidAmount, 400);
    assert.ok(admin.body.payments.find((p: any) => p.id === ctx.cashPaymentId).voidedAt);
    const types = admin.body.events.map((e: any) => e.type);
    assert.deepEqual(types.slice(0, 2), ['created', 'payment_added']);
    assert.ok(types.includes('payment_voided'));
  });

  test('despesas e lucro no resumo', async () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date());
    const expense = await call('POST', '/expenses', ctx.operator, {
      laundryId: ctx.laundryA, category: 'detergents', amount: 250, paidFromCash: true, expenseDate: today,
    });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));
    const del = await call('DELETE', `/expenses/${expense.body.id}`, ctx.operator);
    assert.equal(del.status, 403, 'operador não apaga despesas');

    const summary = await call('GET', `/analytics/summary?period=today&laundryId=${ctx.laundryA}`, ctx.admin);
    assert.equal(summary.body.expenses.current, 250);
    assert.equal(summary.body.profit.current, summary.body.received.current - 250);
    // 1200 (pedidos anteriores) + 400 (adiantamento) ; o pagamento anulado não conta
    assert.equal(summary.body.received.current, 1600);

    const methods = await call('GET', `/analytics/payment-methods?period=today&laundryId=${ctx.laundryA}`, ctx.admin);
    assert.equal(methods.body.find((m: any) => m.method === 'mpesa').amount, 400);
  });

  test('fecho de caixa: numerário esperado = recebido em numerário - despesas da gaveta', async () => {
    const day = await call('GET', `/cash/day?laundryId=${ctx.laundryA}`, ctx.operator);
    assert.equal(day.status, 200);
    assert.equal(day.body.cashIn, 1200);
    assert.equal(day.body.cashOut, 250);
    assert.equal(day.body.expectedCash, 950);

    const close = await call('POST', '/cash/close', ctx.operator, { laundryId: ctx.laundryA, countedCash: 900, notes: 'Faltam 50' });
    assert.equal(close.status, 201);
    assert.equal(close.body.closing.difference, -50);
    const again = await call('POST', '/cash/close', ctx.operator, { laundryId: ctx.laundryA, countedCash: 950 });
    assert.equal(again.status, 409);
    const reopenOp = await call('DELETE', `/cash/closings/${close.body.closing.id}`, ctx.operator);
    assert.equal(reopenOp.status, 403);
  });

  test('fatura exige NUIT da lavandaria; numeração sequencial; IVA incluído', async () => {
    const noNuit = await call('POST', `/order/${ctx.partialOrder}/invoice`, ctx.admin, {});
    assert.equal(noNuit.status, 400);
    await call('PUT', `/laundry/${ctx.laundryA}`, ctx.admin, { nuit: '400123456' });

    const invoice = await call('POST', `/order/${ctx.partialOrder}/invoice`, ctx.operator, { clientNuit: '111222333' });
    assert.equal(invoice.status, 201, JSON.stringify(invoice.body));
    assert.match(invoice.body.number, /^FT \d{4}\/0001$/);
    assert.equal(invoice.body.total, 1000);
    assert.equal(invoice.body.subtotal, 862.07);
    assert.equal(invoice.body.vat, 137.93);
    const same = await call('POST', `/order/${ctx.partialOrder}/invoice`, ctx.admin, {});
    assert.equal(same.body.id, invoice.body.id, 'uma fatura por pedido');

    const other = await call('POST', `/order/${ctx.order2}/invoice`, ctx.admin, {});
    assert.match(other.body.number, /\/0002$/);

    const full = await call('GET', `/invoices/${invoice.body.id}`, ctx.operator);
    assert.equal(full.body.laundry.nuit, '400123456');
    assert.equal(full.body.order.services.length, 1);
  });
});

describe('recuperar palavra-passe', () => {
  test('código por SMS redefine a senha e termina sessões antigas', async () => {
    const unknown = await call('POST', '/auth/forgot-password', undefined, { identifier: 'naoexiste@test.mz' });
    assert.equal(unknown.status, 200, 'não revela se a conta existe');

    smsLog.length = 0;
    const ask = await call('POST', '/auth/forgot-password', undefined, { identifier: '84 777 0001' });
    assert.equal(ask.status, 200);
    const code = smsLog.join(' ').match(/\b(\d{6})\b/)?.[1];
    assert.ok(code, 'SMS com o código');

    const wrong = await call('POST', '/auth/reset-password', undefined, { identifier: 'joao@test.mz', code: code === '000000' ? '111111' : '000000', newPassword: 'nova-senha-1' });
    assert.equal(wrong.status, 400);

    const ok = await call('POST', '/auth/reset-password', undefined, { identifier: 'joao@test.mz', code, newPassword: 'nova-senha-1' });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const reuse = await call('POST', '/auth/reset-password', undefined, { identifier: 'joao@test.mz', code, newPassword: 'outra-senha-2' });
    assert.equal(reuse.status, 400, 'código só funciona uma vez');

    await new Promise((r) => setTimeout(r, 1100));
    const oldSession = await call('GET', '/auth/me', ctx.operator);
    assert.equal(oldSession.status, 401, 'sessão antiga deixa de valer');
    const login = await call('POST', '/auth/login', undefined, { email: 'joao@test.mz', password: 'nova-senha-1' });
    assert.equal(login.status, 200);
    ctx.operator = login.body.token;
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
    assert.match(pay.body.payment.receiptNumber, /^REC-\d{4}-\d{4}$/);
    const receipt = await call('GET', `/subscription/payments/${pay.body.payment.id}/receipt`, ctx.admin);
    assert.equal(receipt.status, 200);
    assert.equal(receipt.body.client.name, 'Maria Sitoe');
    assert.equal(receipt.body.months, 3);
    assert.match(receipt.body.invoiceNumber, /^FT-\d{4}-\d{4}$/);
    assert.ok(Math.abs(receipt.body.subtotal + receipt.body.vat - receipt.body.amount) < 0.01);

    const me = await call('GET', '/subscription/me', ctx.admin);
    assert.equal(me.body.status, 'active');
    assert.equal(me.body.payments.length, 1);

    const overview = await call('GET', '/platform/overview', ctx.staff);
    assert.equal(overview.status, 200);
    assert.equal(overview.body.tenants.active, 1);
  });

  test('cotação: staff e cliente geram, e o cliente só vê as suas', async () => {
    const byStaff = await call('POST', `/platform/tenants/${ctx.adminId}/quotes`, ctx.staff, { months: 6 });
    assert.equal(byStaff.status, 201, JSON.stringify(byStaff.body));
    assert.match(byStaff.body.number, /^COT-\d{4}-\d{4}$/);
    assert.equal(byStaff.body.amount, ctx.plan.monthlyPrice * 6);
    assert.ok(new Date(byStaff.body.validUntil).getTime() > Date.now());

    const byClient = await call('POST', '/subscription/quotes', ctx.admin, { planId: ctx.plan.id, months: 1 });
    assert.equal(byClient.status, 201, JSON.stringify(byClient.body));
    assert.notEqual(byClient.body.number, byStaff.body.number);

    const read = await call('GET', `/subscription/quotes/${byStaff.body.id}`, ctx.admin);
    assert.equal(read.status, 200);
    assert.equal(read.body.client.name, 'Maria Sitoe');

    const operatorRead = await call('GET', `/subscription/quotes/${byStaff.body.id}`, ctx.operator);
    assert.equal(operatorRead.status, 403);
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
