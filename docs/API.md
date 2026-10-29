# API — SaaS de Lavandarias

Base: `/api/v1`. Autenticação: `Authorization: Bearer <token>`.
Todas as datas são ISO 8601 (UTC). Valores monetários são números em **Meticais (MZN)**.
Telefones são guardados normalizados: só dígitos, sem `258` (ex: `841234567`). A API aceita `+258 84 123 4567`.

## Erros

```json
{ "statusCode": 402, "code": "SUBSCRIPTION_EXPIRED", "message": "A subscrição expirou...", "details": [...] }
```

| code | status | significado |
|---|---|---|
| `BAD_REQUEST` | 400 | validação; `details` = `[{ field, message }]` |
| `UNAUTHORIZED` | 401 | token inválido/expirado ou conta desativada → fazer logout |
| `SUBSCRIPTION_EXPIRED` | 402 | subscrição expirada: só leituras são permitidas |
| `PLAN_LIMIT_REACHED` | 402 | limite de lavandarias/operadores do plano |
| `FORBIDDEN` | 403 | perfil sem permissão |
| `NOT_FOUND` | 404 | não existe ou não pertence ao utilizador |
| `CONFLICT` | 409 | duplicado (telefone, email, nome) |
| `TOO_MANY_REQUESTS` | 429 | demasiadas tentativas |

Listagens paginadas devolvem: `{ data, page, limit, totalItems, totalPages }` (query `page`, `limit` ≤ 100).

## Perfis

- `staff`: dono da plataforma (super admin). Gere clientes (tenants), planos e pagamentos.
- `admin`: cliente do SaaS. `adminType` = `single` (1 lavandaria) ou `multi`.
- `operator`: funcionário de uma lavandaria.

## Auth

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/login` | `{ email, password }` → `Session & { token }` |
| GET | `/auth/me` | `Session` (usar ao abrir a app para atualizar subscrição/lavandarias) |
| PUT | `/auth/password` | `{ currentPassword, newPassword }` → `{ message, token }` — **guardar o token novo**: as outras sessões terminam |
| POST | `/auth/forgot-password` | `{ identifier }` (email ou telefone) → `{ message, destination? }` (ex: `"84 *** **67"`). Resposta igual exista ou não a conta. Envia código de 6 dígitos por SMS (+ email se SMTP). Máx. 3 códigos/hora |
| POST | `/auth/reset-password` | `{ identifier, code, newPassword }` → `{ message }`. Código válido 15 min, 5 tentativas |

```ts
type Session = {
  user: { id: string; username: string; role: 'staff' | 'admin' | 'operator'; adminType: 'single' | 'multi' | 'none' };
  laundries: Laundry[];               // vazio para staff; 1 para operador
  subscription: null | {              // null para staff
    status: 'trial' | 'active' | 'grace' | 'expired' | 'cancelled' | 'none';
    canWrite: boolean;                // false => esconder/desativar ações de escrita
    expiresAt: string; graceEndsAt: string; daysLeft: number;
    plan: { id, name, maxLaundries, maxOperators };
  };
};
type Laundry = { id, name, email, phone, location, adminId, status: 'active'|'inactive',
  hasBilling, hasEmailService, hasSmSService, nuit, vatRate, createdAt, operators: number };
```

`grace` = expirou há menos de `SUBSCRIPTION_GRACE_DAYS` dias: tudo funciona, mas deve mostrar-se aviso.

## Subscrição (admin)

| GET | `/subscription/me` | estado + `usage: { laundries, operators }` + `payments[]` |
|---|---|---|
| GET | `/subscription/payments/:paymentId/receipt` | `Receipt` (do próprio cliente) |
| GET | `/subscription/plans` | planos ativos `{ id, name, description, monthlyPrice, maxLaundries, maxOperators, smsPerMonth }` |

## Plataforma (staff)

| Método | Rota | Corpo / Query |
|---|---|---|
| GET | `/platform/overview` | `{ tenants: { total, trial, active, grace, expired, cancelled, expiringIn7Days, newThisMonth, mrr }, payments: { thisMonth, lastMonth, total }, usage: { laundries, ordersThisMonth }, recentPayments[], expiringSoon[] }` |
| GET | `/platform/tenants` | `?search&status&page&limit` → paginado de `{ id, username, email, phone, status, adminType, createdAt, subscription: { status, expiresAt, planId, planName, monthlyPrice }, laundries, laundryNames[], lastOrderAt }` |
| POST | `/platform/tenants` | `{ user: { username, email, phone, password, adminType }, laundries: [{ name, phone, location, email? }], subscription: { planId, trialDays? } }` |
| GET | `/platform/tenants/:adminId` | detalhe: utilizador + `subscription` (como `/subscription/me`) + `laundries[]` + `smsBalance` |
| PUT | `/platform/tenants/:adminId` | `{ username?, email?, phone?, password?, status?, adminType? }` |
| PUT | `/platform/tenants/:adminId/subscription` | `{ planId?, expiresAt?, status?: 'trial'|'active'|'cancelled' }` |
| POST | `/platform/tenants/:adminId/payments` | `{ months, method: 'mpesa'|'emola'|'mkesh'|'bank_transfer'|'cash'|'other', planId?, amount?, reference?, notes? }` — prolonga a partir da data de fim (ou de hoje se expirada); `amount` por omissão = preço × meses; credita `smsPerMonth × meses` |
| POST | `/platform/tenants/:adminId/sms` | `{ amount }` (pode ser negativo) |
| GET | `/platform/payments` | últimos 200 pagamentos (inclui `receiptNumber`) |
| GET | `/platform/payments/:paymentId/receipt` | `Receipt` |

```ts
type Receipt = { receiptNumber /* REC-2026-0001 */, issuedAt,
  platform: { name, nuit, phone, email, address },        // variáveis PLATFORM_* do servidor
  client: { name, email, phone, laundries: string[], nuit },
  plan: { name, monthlyPrice }, months, amount, method, reference, notes, periodStart, periodEnd };
```
| GET/POST | `/platform/plans` | todos os planos / criar `{ name, description?, monthlyPrice, maxLaundries, maxOperators, smsPerMonth }` |
| PUT | `/platform/plans/:planId` | parcial + `isActive` |

## Lavandarias

| GET | `/laundry/mine` | admin/operador |
|---|---|---|
| GET | `/laundry` | staff: `?search&page&limit` |
| POST | `/laundry` | admin (respeita limite do plano) `{ name, phone, location, email?, hasSmSService?, hasEmailService?, nuit?, vatRate? }` |
| GET/PUT/DELETE | `/laundry/:laundryId` | PUT aceita os mesmos campos + `status` |

## Operadores (admin)

| GET | `/operator?laundryId=` | `[{ id, username, email, phone, status, createdAt, laundryId, laundryName }]` |
|---|---|---|
| POST | `/operator` | `{ username, email, phone, password, laundryId }` (respeita limite do plano) |
| GET/PUT | `/operator/:id` | PUT: `{ username?, email?, phone?, password?, status? }` |
| PUT | `/operator/:id/transfer` | `{ laundryId }` |
| DELETE | `/operator/:id` | desativa e desassocia |

## Serviços (catálogo de preços)

| GET | `/service/laundry/:laundryId?includeInactive=true` | `[{ id, name, price, description, isActive, laundryId }]` |
|---|---|---|
| POST | `/service/laundry/:laundryId` | admin: `{ name, price, description? }` |
| PUT | `/service/:serviceId` | admin: parcial + `isActive` |
| DELETE | `/service/:serviceId` | apaga, ou desativa se já usado (`{ deactivated: true }`) |

## Clientes

| GET | `/client/laundry/:laundryId?search&page&limit` | paginado de `Client` |
|---|---|---|
| GET | `/client/phone/:laundryId/:phone` | procura exata (404 se não existe) — para autopreencher o nome no novo pedido |
| POST | `/client/laundry/:laundryId` | `{ name, phone, email? }` |
| GET/PUT | `/client/:clientId` | |

`Client = { id, name, phone, email, nuit, laundryId, createdAt, totalOrders, totalSpent, outstanding, lastOrderAt }`
Histórico do cliente: `GET /order?laundryId=..&clientId=..`

## Pedidos

| GET | `/order/laundry/:laundryId` | paginado. Query: `status, paymentStatus, search (nº pedido, nome ou telefone), from, to (YYYY-MM-DD), operatorId, clientId` |
|---|---|---|
| GET | `/order` | igual, para todas as lavandarias do utilizador (multi) |
| POST | `/order/laundry/:laundryId` | ver abaixo |
| GET | `/order/:orderId` | |
| PUT | `/order/:orderId` | `{ status?, paymentStatus?, description? }` |

```ts
// POST
{ client: { name, phone, email?, nuit? },
  order: { description?, dueDate?: ISO, pieceCount?: number, damageNotes?: string,
           payment?: { amount, method, reference? },     // adiantamento ou pagamento total no ato
           services: [{ id, quantity, unitPrice?, description? }] } }   // unitPrice omitido = preço do catálogo
// method: 'cash' | 'mpesa' | 'emola' | 'mkesh' | 'card' | 'bank_transfer' | 'other'

type Order = {
  id, orderNumber /* PED-1000 */, laundryId, laundryName,
  status: 'in_processing' | 'ready' | 'delivered' | 'cancelled',
  paymentStatus: 'not_paid' | 'partial' | 'paid',
  description, value /* total */, paidAmount, balance /* em falta */,
  dueDate, pieceCount, damageNotes,
  orderDate, paidAt /* quando ficou totalmente pago */, readyAt, deliveredAt, cancelledAt, updatedAt,
  client: { id, name, phone, email, nuit }, operator: { id, name },
  services: [{ id, serviceId, name, quantity, unitPrice, total, description }],
  // Só no detalhe (GET /order/:id e respostas de escrita):
  payments: [{ id, amount, method, reference, createdAt, receivedBy, voidedAt, voidedBy }],
  events: [{ id, type: 'created'|'status_changed'|'payment_added'|'payment_voided'|'details_changed'|'invoice_issued', details, createdAt, user }],
  invoice: Invoice | null
};
```

| POST | `/order/:orderId/payments` | `{ amount, method, reference? }` — não pode exceder o valor em falta |
|---|---|---|
| DELETE | `/order/:orderId/payments/:paymentId` | anula (só admin); fica no histórico |
| POST | `/order/:orderId/invoice` | `{ clientName?, clientNuit? }` → `Invoice`. Exige NUIT da lavandaria. Idempotente (1 fatura por pedido). Numeração `FT 2026/0001` por lavandaria/ano. IVA incluído no preço: `subtotal = total / (1 + vatRate/100)` |

Filtro extra na listagem: `overdue=true` (data prometida ultrapassada e ainda em processamento).
`PUT /order/:id` aceita também `dueDate, pieceCount, damageNotes`, e `paymentStatus: 'paid'` (+ `paymentMethod`) regista o valor em falta.

## Faturas

| GET | `/invoices?laundryId&from&to&page` | admin: `{ data: [{ id, number, orderId, orderNumber, laundryName, clientName, clientNuit, subtotal, vat, total, issuedAt }], totals: { subtotal, vat, total }, ...paginação }` |
|---|---|---|
| GET | `/invoices/:id` | para imprimir: `Invoice & { laundry: { name, nuit, location, phone, email }, order: { orderNumber, orderDate, paidAmount, balance, paymentStatus, services, payments } }` |

`Invoice = { id, laundryId, orderId, number, clientName, clientNuit, clientPhone, vatRate, subtotal, vat, total, issuedAt }`

## Caixa (admin e operador)

| GET | `/cash/day?laundryId&date=YYYY-MM-DD` (hoje por omissão) | `{ date, total, cashIn, cashOut, expectedCash, byMethod: [{ method, count, amount }], byOperator: [{ operatorId, operator, count, amount, cash }], payments: [{ id, orderId, orderNumber, clientName, amount, method, reference, receivedBy, time }], expenses: [{ id, category, amount, description, paidFromCash }], closing: null \| { id, expectedCash, countedCash, difference, notes, closedBy, createdAt } }` |
|---|---|---|
| POST | `/cash/close` | `{ laundryId, date?, countedCash, notes? }` → igual a `/cash/day`. Um fecho por lavandaria/dia (409 se já fechado) |
| DELETE | `/cash/closings/:id` | reabrir (só admin) |
| GET | `/cash/closings?laundryId&from&to` | histórico de fechos |

`expectedCash` = pagamentos em numerário do dia − despesas pagas com dinheiro da gaveta.

## Despesas

| GET | `/expenses?laundryId&category&from&to&page` | admin: paginado + `totalAmount`. Item: `{ id, laundryId, laundryName, category, amount, description, paidFromCash, expenseDate, createdAt, createdBy }` |
|---|---|---|
| POST | `/expenses` | admin **e operador**: `{ laundryId, category, amount, description?, paidFromCash, expenseDate }` |
| PUT/DELETE | `/expenses/:id` | admin |

`category`: `detergents | water | electricity | rent | salaries | maintenance | transport | other`

Regras: pedidos cancelados não se alteram; operador não pode anular pagamento nem cancelar pedido entregue.
Ao passar a `ready` envia SMS ao cliente (se a lavandaria tem SMS ativo e saldo).

## Público

`GET /public/track?phone=841234567&code=PED-1001` (code opcional; sem code devolve pedidos dos últimos 90 dias)
→ `[{ orderNumber, status, paymentStatus, value, orderDate, readyAt, deliveredAt, laundry: { name, phone, location }, services: [{ name, quantity }] }]`

## Relatórios (admin/staff)

Query comum: `period=today|yesterday|7d|30d|month|last_month|year|custom` (+ `from`, `to` para custom), `laundryId` opcional
(sem `laundryId` = todas as lavandarias do admin). Os dias são contados na hora de Maputo.
O período anterior é equivalente (ex: `month` a 13/10 compara 1–13/10 com 1–13/09).

Definições:
- **Faturado** (`billed`): soma dos pedidos criados no período, exceto cancelados.
- **Recebido** (`received`): soma dos pedidos pagos no período (pela data do pagamento).
- **Recebido** conta todos os pagamentos (incluindo adiantamentos), na data em que o dinheiro entrou.
- **Por receber** (`outstanding`): valor em falta (total − pago) de todos os pedidos não cancelados, até hoje.
- **Despesas**: pela data da despesa. **Lucro** = recebido − despesas.

| GET | `/analytics/summary` | `{ period, orders, billed, received, averageTicket, newClients, expenses, profit: { current, previous, change }, activeClients, delivered, cancelled, overdue, pipeline: { inProcessing, ready }, outstanding: { amount, orders } }` — `change` em % ou `null` |
|---|---|---|
| GET | `/analytics/timeseries` | `{ period, data: [{ bucket: 'YYYY-MM-DD', orders, billed, received, expenses }] }` (diário, ou mensal se > 62 dias) |
| GET | `/analytics/payment-methods` | `[{ method, count, amount, share }]` |
| GET | `/analytics/expenses` | `[{ category, count, amount, share }]` |
| GET | `/analytics/services` | `[{ name, quantity, orders, revenue, share }]` |
| GET | `/analytics/top-clients` | `[{ id, name, phone, laundry_name, orders, spent, last_order_at }]` |
| GET | `/analytics/operators` | `[{ id, name, orders, billed, delivered, received, cash }]` (received/cash = dinheiro que o operador recebeu) |
| GET | `/analytics/laundries` | `[{ id, name, location, status, operators, orders, billed, received, previous_received, change, expenses, outstanding, open_orders }]` |
| GET | `/analytics/weekdays` | `[{ weekday: 0..6 (0=domingo), orders, billed }]` |
| GET | `/analytics/alerts` | `[{ type, laundryId, laundryName, title, message }]` |

## Push (admin)

| GET | `/notifications/push/vapid-public-key` | `{ publicKey }` — chave pública VAPID |
|---|---|---|
| POST | `/notifications/push/subscribe` | `{ endpoint, keys: { p256dh, auth }, userAgent? }` — regista o browser do admin |
| DELETE | `/notifications/push/subscribe` | `{ endpoint }` — remove a subscrição |

Quando um pedido fica **totalmente pago**, o admin da lavandaria recebe uma notificação push (se tiver ativado no browser). Requer `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`.

## SMS (admin)

| GET | `/sms/wallet` | `{ balance, planSmsPerMonth, packs: [{ id, name, quantity, price }], purchases: [{ id, packName, quantity, amount, method, reference, createdAt }], allocations: [{ laundryId, laundryName, smsServiceEnabled, allocated, consumed, available }] }` |
|---|---|---|
| POST | `/sms/purchases` | `{ packId, method, reference? }` — compra um pacote ativo e credita a quantidade na carteira (os SMS do plano, creditados na renovação, usam a mesma carteira). `reference` é obrigatória excepto em `cash`. Devolve a carteira. |
| POST | `/sms/distribute` | `{ laundryId, amount }` (negativo devolve à carteira) → igual a `/sms/wallet` |

Os SMS são descontados da alocação da lavandaria e, se não houver, diretamente da carteira.

Pacotes à venda (staff): `GET/POST /platform/sms-packs`, `PUT /platform/sms-packs/:packId` com `{ name, quantity, price, isActive? }`.
