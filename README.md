# API — SaaS de Gestão de Lavandarias

Node 22 · Express 5 · TypeScript · Drizzle ORM · PostgreSQL. Hora de referência: **Africa/Maputo**. Moeda: **Meticais (MZN)**.

Contrato completo dos endpoints: [docs/API.md](docs/API.md).

## Conceitos

| Perfil | Quem é | O que faz |
|---|---|---|
| `staff` | Dono da plataforma | Cria clientes (tenants), planos, regista pagamentos de subscrição, carrega SMS |
| `admin` | Cliente do SaaS (dono da lavandaria) | `single` (1 lavandaria) ou `multi` (rede). Gere serviços, operadores, relatórios |
| `operator` | Funcionário | Regista e atualiza pedidos e clientes da sua lavandaria |

**Subscrições**: cada admin tem uma subscrição (`trial` → `active`). Quando expira há `SUBSCRIPTION_GRACE_DAYS` dias de tolerância.
Depois disso, o admin e os operadores continuam a conseguir **consultar** os dados, mas a API recusa escritas com `402 SUBSCRIPTION_EXPIRED`.
Os pagamentos (M-Pesa, e-Mola, mKesh, transferência, numerário) são registados pelo staff e prolongam a data de fim.
O plano define o limite de lavandarias e operadores, e quantos SMS são creditados por mês pago.

Um cron diário (08:00, Maputo) marca subscrições expiradas e envia SMS de aviso 3 dias antes.

## Desenvolvimento

### Arranque rápido (Postgres + API em Docker)

```bash
cp .env.example .env          # preencher JWT_SECRET (gerar com o comando abaixo)
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

docker compose up -d --build  # Postgres em localhost:5433 + API em localhost:4000
docker compose logs -f api    # as migrações são aplicadas no arranque

curl http://localhost:4000/api/v1/health   # {"status":"ok"}

# Dados de demonstração (contas staff@demo.mz, rede@demo.mz, lavamais@demo.mz,
# operador@demo.mz — senha demo1234). Corre no host, contra o Postgres do Docker:
npm install && npm run seed:demo
```

O serviço `api` usa `DATABASE_URL` com o host `postgres` (rede interna do Compose); fora do Docker,
o `.env` deve apontar para `localhost:5433`.

### Sem Docker para a API

```bash
cp .env.example .env          # DATABASE_URL=postgresql://laundry:laundry@localhost:5433/laundry
npm install
npm run db:migrate            # aplica migrações
STAFF_EMAIL=eu@exemplo.co.mz STAFF_PHONE=840000000 STAFF_PASSWORD='senha-forte' npm run create-staff
npm run dev                   # http://localhost:4000/api/v1
```

### Frontend

```bash
cd ../laundry-front
npm install
npm run dev                   # http://localhost:5173 (lê .env.development.local → API em localhost:4000)
```

Dados de demonstração (só em desenvolvimento): `npm run seed:demo` (contas `staff@demo.mz`, `rede@demo.mz`, `lavamais@demo.mz`, `operador@demo.mz`, senha `demo1234`).

Testes de ponta a ponta (apagam a BD indicada!):

```bash
TEST_DATABASE_URL=postgresql://.../laundry_test npm test
```

## Migrações

- Alterar `src/db/schema/*` → `npm run db:generate` → rever o SQL gerado → `npm run db:migrate`.
- **Não usar `drizzle-kit push` em produção.** Algumas tabelas antigas foram criadas com `push`; o script `db:migrate`
  deteta uma BD sem histórico e marca as migrações até `0014` como aplicadas antes de correr as novas.
- A migração `0015` converte as datas para `timestamptz` assumindo que os valores antigos estavam em **UTC**
  (o normal em servidores/BDs alojados). Se a BD de produção estava configurada com outro fuso, ajuste o `USING ... AT TIME ZONE` antes de aplicar.
- **Faça backup da BD antes de aplicar em produção.**

## Produção

```bash
docker build -t laundry-api .
docker run --env-file .env -p 4000:4000 laundry-api   # aplica migrações e arranca
```

Variáveis obrigatórias: `DATABASE_URL`, `JWT_SECRET` (≥ 16 caracteres, aleatório), `CORS_ORIGINS` (domínio do frontend), `NODE_ENV=production`.
