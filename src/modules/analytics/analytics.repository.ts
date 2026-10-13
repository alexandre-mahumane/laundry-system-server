import { sql, SQL } from 'drizzle-orm';
import { db } from '../../db/connection';
import { APP_TIMEZONE } from '../../config/env';
import { Period } from './period';

const TZ = sql.raw(`'${APP_TIMEZONE}'`);
const at = (date: string) => sql`(${date}::date::timestamp AT TIME ZONE ${TZ})`;
const ids = (laundryIds: string[]) => sql`(${sql.join(laundryIds.map((id) => sql`${id}::uuid`), sql`, `)})`;

/** Pedido conta para faturação quando criado no período e não cancelado. */
const billedIn = (from: string, to: string) =>
  sql`o.status <> 'cancelled' AND o.order_date >= ${at(from)} AND o.order_date < ${at(to)}`;
/** Receita = pagamentos válidos (inclui parciais) na data em que o dinheiro entrou. Alias p (order_payments) + o (orders). */
const receivedIn = (from: string, to: string) =>
  sql`p.voided_at IS NULL AND o.status <> 'cancelled' AND p.created_at >= ${at(from)} AND p.created_at < ${at(to)}`;
const expenseIn = (from: string, to: string) => sql`e.expense_date >= ${from}::date AND e.expense_date < ${to}::date`;
const OUTSTANDING = sql`o.status <> 'cancelled' AND o.payment_status <> 'paid'`;

async function rows<T>(query: SQL): Promise<T[]> {
  const result = await db.execute(query);
  return result.rows as T[];
}

export class AnalyticsRepository {
  async summary(laundryIds: string[], p: Period) {
    const [totals] = await rows<Record<string, number>>(sql`
      SELECT
        COUNT(*) FILTER (WHERE ${billedIn(p.from, p.to)})::int AS orders,
        COUNT(*) FILTER (WHERE ${billedIn(p.previousFrom, p.previousTo)})::int AS previous_orders,
        COALESCE(SUM(o.value) FILTER (WHERE ${billedIn(p.from, p.to)}), 0)::float AS billed,
        COALESCE(SUM(o.value) FILTER (WHERE ${billedIn(p.previousFrom, p.previousTo)}), 0)::float AS previous_billed,
        COUNT(*) FILTER (WHERE o.status = 'delivered' AND o.delivered_at >= ${at(p.from)} AND o.delivered_at < ${at(p.to)})::int AS delivered,
        COUNT(*) FILTER (WHERE o.status = 'cancelled' AND o.order_date >= ${at(p.from)} AND o.order_date < ${at(p.to)})::int AS cancelled,
        -- Situação atual (independente do período)
        COUNT(*) FILTER (WHERE o.status = 'in_processing')::int AS in_processing,
        COUNT(*) FILTER (WHERE o.status = 'ready')::int AS ready,
        COUNT(*) FILTER (WHERE o.status = 'in_processing' AND o.due_date < now())::int AS overdue,
        COUNT(*) FILTER (WHERE ${OUTSTANDING})::int AS outstanding_orders,
        COALESCE(SUM(o.value - o.paid_amount) FILTER (WHERE ${OUTSTANDING}), 0)::float AS outstanding
      FROM orders o
      WHERE o.laundry_id IN ${ids(laundryIds)}
    `);

    const [money] = await rows<Record<string, number>>(sql`
      SELECT
        (SELECT COALESCE(SUM(p.amount) FILTER (WHERE ${receivedIn(p.from, p.to)}), 0)::float
           FROM order_payments p JOIN orders o ON o.id = p.order_id WHERE p.laundry_id IN ${ids(laundryIds)}) AS received,
        (SELECT COALESCE(SUM(p.amount) FILTER (WHERE ${receivedIn(p.previousFrom, p.previousTo)}), 0)::float
           FROM order_payments p JOIN orders o ON o.id = p.order_id WHERE p.laundry_id IN ${ids(laundryIds)}) AS previous_received,
        (SELECT COALESCE(SUM(e.amount) FILTER (WHERE ${expenseIn(p.from, p.to)}), 0)::float
           FROM expenses e WHERE e.laundry_id IN ${ids(laundryIds)}) AS expenses,
        (SELECT COALESCE(SUM(e.amount) FILTER (WHERE ${expenseIn(p.previousFrom, p.previousTo)}), 0)::float
           FROM expenses e WHERE e.laundry_id IN ${ids(laundryIds)}) AS previous_expenses
    `);

    const [clients] = await rows<Record<string, number>>(sql`
      SELECT
        COUNT(*) FILTER (WHERE c.created_at >= ${at(p.from)} AND c.created_at < ${at(p.to)})::int AS new_clients,
        COUNT(*) FILTER (WHERE c.created_at >= ${at(p.previousFrom)} AND c.created_at < ${at(p.previousTo)})::int AS previous_new_clients,
        (SELECT COUNT(DISTINCT o.client_id)::int FROM orders o
          WHERE o.laundry_id IN ${ids(laundryIds)} AND ${billedIn(p.from, p.to)}) AS active_clients
      FROM clients c
      WHERE c.laundry_id IN ${ids(laundryIds)}
    `);

    return { ...totals, ...money, ...clients };
  }

  async timeseries(laundryIds: string[], p: Period) {
    const unit = sql.raw(`'${p.granularity}'`);
    const step = sql.raw(`'1 ${p.granularity}'`);
    return rows<{ bucket: string; orders: number; billed: number; received: number; expenses: number }>(sql`
      WITH buckets AS (
        SELECT generate_series(date_trunc(${unit}, ${p.from}::date), ${p.to}::date - 1, ${step}::interval)::date AS bucket
      ),
      billed AS (
        SELECT date_trunc(${unit}, o.order_date AT TIME ZONE ${TZ})::date AS bucket, COUNT(*)::int AS orders, SUM(o.value)::float AS billed
        FROM orders o
        WHERE o.laundry_id IN ${ids(laundryIds)} AND ${billedIn(p.from, p.to)}
        GROUP BY 1
      ),
      received AS (
        SELECT date_trunc(${unit}, p.created_at AT TIME ZONE ${TZ})::date AS bucket, SUM(p.amount)::float AS received
        FROM order_payments p JOIN orders o ON o.id = p.order_id
        WHERE p.laundry_id IN ${ids(laundryIds)} AND ${receivedIn(p.from, p.to)}
        GROUP BY 1
      ),
      spent AS (
        SELECT date_trunc(${unit}, e.expense_date)::date AS bucket, SUM(e.amount)::float AS expenses
        FROM expenses e
        WHERE e.laundry_id IN ${ids(laundryIds)} AND ${expenseIn(p.from, p.to)}
        GROUP BY 1
      )
      SELECT to_char(b.bucket, 'YYYY-MM-DD') AS bucket,
        COALESCE(bi.orders, 0) AS orders,
        COALESCE(bi.billed, 0) AS billed,
        COALESCE(r.received, 0) AS received,
        COALESCE(s.expenses, 0) AS expenses
      FROM buckets b
      LEFT JOIN billed bi ON bi.bucket = b.bucket
      LEFT JOIN received r ON r.bucket = b.bucket
      LEFT JOIN spent s ON s.bucket = b.bucket
      ORDER BY b.bucket
    `);
  }

  /** Serviços mais vendidos. Em várias lavandarias, serviços com o mesmo nome são agrupados. */
  async services(laundryIds: string[], p: Period) {
    return rows<{ name: string; quantity: number; orders: number; revenue: number; share: number }>(sql`
      SELECT
        MIN(ls.name) AS name,
        SUM(os.quantity)::int AS quantity,
        COUNT(DISTINCT o.id)::int AS orders,
        SUM(os.total)::float AS revenue,
        ROUND(SUM(os.total) * 100.0 / NULLIF(SUM(SUM(os.total)) OVER (), 0), 1)::float AS share
      FROM order_service os
      JOIN orders o ON o.id = os.order_id
      JOIN laundry_service ls ON ls.id = os.service_id
      WHERE o.laundry_id IN ${ids(laundryIds)} AND ${billedIn(p.from, p.to)}
      GROUP BY LOWER(TRIM(ls.name))
      ORDER BY revenue DESC
      LIMIT 20
    `);
  }

  async topClients(laundryIds: string[], p: Period, limit = 10) {
    return rows(sql`
      SELECT c.id, c.name, c.phone, l.name AS laundry_name,
        COUNT(o.id)::int AS orders,
        SUM(o.value)::float AS spent,
        to_char((MAX(o.order_date)) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS last_order_at
      FROM orders o
      JOIN clients c ON c.id = o.client_id
      JOIN laundry l ON l.id = o.laundry_id
      WHERE o.laundry_id IN ${ids(laundryIds)} AND ${billedIn(p.from, p.to)}
      GROUP BY c.id, l.name
      ORDER BY spent DESC
      LIMIT ${limit}
    `);
  }

  /** Por operador: pedidos registados (faturado) e dinheiro que recebeu (pagamentos). */
  async operators(laundryIds: string[], p: Period) {
    return rows(sql`
      WITH registered AS (
        SELECT o.operator_id AS id, COUNT(*)::int AS orders, SUM(o.value)::float AS billed,
          COUNT(*) FILTER (WHERE o.status = 'delivered')::int AS delivered
        FROM orders o
        WHERE o.laundry_id IN ${ids(laundryIds)} AND ${billedIn(p.from, p.to)}
        GROUP BY 1
      ),
      collected AS (
        SELECT p.received_by AS id, SUM(p.amount)::float AS received,
          COALESCE(SUM(p.amount) FILTER (WHERE p.method = 'cash'), 0)::float AS cash
        FROM order_payments p JOIN orders o ON o.id = p.order_id
        WHERE p.laundry_id IN ${ids(laundryIds)} AND ${receivedIn(p.from, p.to)}
        GROUP BY 1
      )
      SELECT u.id, u.username AS name,
        COALESCE(r.orders, 0) AS orders,
        COALESCE(r.billed, 0) AS billed,
        COALESCE(r.delivered, 0) AS delivered,
        COALESCE(c.received, 0) AS received,
        COALESCE(c.cash, 0) AS cash
      FROM users u
      LEFT JOIN registered r ON r.id = u.id
      LEFT JOIN collected c ON c.id = u.id
      WHERE r.id IS NOT NULL OR c.id IS NOT NULL
      ORDER BY billed DESC
    `);
  }

  async paymentMethods(laundryIds: string[], p: Period) {
    return rows<{ method: string; count: number; amount: number; share: number }>(sql`
      SELECT p.method, COUNT(*)::int AS count, SUM(p.amount)::float AS amount,
        ROUND(SUM(p.amount) * 100.0 / NULLIF(SUM(SUM(p.amount)) OVER (), 0), 1)::float AS share
      FROM order_payments p JOIN orders o ON o.id = p.order_id
      WHERE p.laundry_id IN ${ids(laundryIds)} AND ${receivedIn(p.from, p.to)}
      GROUP BY p.method
      ORDER BY amount DESC
    `);
  }

  async expenseCategories(laundryIds: string[], p: Period) {
    return rows<{ category: string; count: number; amount: number; share: number }>(sql`
      SELECT e.category, COUNT(*)::int AS count, SUM(e.amount)::float AS amount,
        ROUND(SUM(e.amount) * 100.0 / NULLIF(SUM(SUM(e.amount)) OVER (), 0), 1)::float AS share
      FROM expenses e
      WHERE e.laundry_id IN ${ids(laundryIds)} AND ${expenseIn(p.from, p.to)}
      GROUP BY e.category
      ORDER BY amount DESC
    `);
  }

  /** Comparação entre lavandarias (sem multiplicar linhas: cada métrica numa subconsulta). */
  async laundries(laundryIds: string[], p: Period) {
    return rows(sql`
      SELECT l.id, l.name, l.location, l.status,
        (SELECT COUNT(*)::int FROM operators_laundries ol WHERE ol.laundry_id = l.id) AS operators,
        (SELECT COUNT(*)::int FROM orders o WHERE o.laundry_id = l.id AND ${billedIn(p.from, p.to)}) AS orders,
        (SELECT COALESCE(SUM(o.value), 0)::float FROM orders o WHERE o.laundry_id = l.id AND ${billedIn(p.from, p.to)}) AS billed,
        (SELECT COALESCE(SUM(p.amount), 0)::float FROM order_payments p JOIN orders o ON o.id = p.order_id WHERE p.laundry_id = l.id AND ${receivedIn(p.from, p.to)}) AS received,
        (SELECT COALESCE(SUM(p.amount), 0)::float FROM order_payments p JOIN orders o ON o.id = p.order_id WHERE p.laundry_id = l.id AND ${receivedIn(p.previousFrom, p.previousTo)}) AS previous_received,
        (SELECT COALESCE(SUM(e.amount), 0)::float FROM expenses e WHERE e.laundry_id = l.id AND ${expenseIn(p.from, p.to)}) AS expenses,
        (SELECT COALESCE(SUM(o.value - o.paid_amount), 0)::float FROM orders o WHERE o.laundry_id = l.id AND ${OUTSTANDING}) AS outstanding,
        (SELECT COUNT(*)::int FROM orders o WHERE o.laundry_id = l.id AND o.status IN ('in_processing', 'ready')) AS open_orders
      FROM laundry l
      WHERE l.id IN ${ids(laundryIds)}
      ORDER BY received DESC, l.name
    `);
  }

  /** Movimento por dia da semana (0 = domingo). */
  async weekdays(laundryIds: string[], p: Period) {
    return rows<{ weekday: number; orders: number; billed: number }>(sql`
      SELECT d.weekday,
        COALESCE(x.orders, 0) AS orders,
        COALESCE(x.billed, 0) AS billed
      FROM generate_series(0, 6) AS d(weekday)
      LEFT JOIN (
        SELECT EXTRACT(DOW FROM o.order_date AT TIME ZONE ${TZ})::int AS weekday, COUNT(*)::int AS orders, SUM(o.value)::float AS billed
        FROM orders o
        WHERE o.laundry_id IN ${ids(laundryIds)} AND ${billedIn(p.from, p.to)}
        GROUP BY 1
      ) x ON x.weekday = d.weekday
      ORDER BY d.weekday
    `);
  }

  /** Indicadores operacionais usados para gerar alertas. */
  async health(laundryIds: string[]) {
    return rows<{
      id: string;
      name: string;
      orders_last_7_days: number;
      orders_previous_7_days: number;
      stuck_in_processing: number;
      ready_not_collected: number;
      outstanding: number;
      old_outstanding: number;
      overdue: number;
    }>(sql`
      SELECT l.id, l.name,
        COUNT(o.id) FILTER (WHERE o.status <> 'cancelled' AND o.order_date >= now() - interval '7 days')::int AS orders_last_7_days,
        COUNT(o.id) FILTER (WHERE o.status <> 'cancelled' AND o.order_date >= now() - interval '14 days' AND o.order_date < now() - interval '7 days')::int AS orders_previous_7_days,
        COUNT(o.id) FILTER (WHERE o.status = 'in_processing' AND o.order_date < now() - interval '3 days')::int AS stuck_in_processing,
        COUNT(o.id) FILTER (WHERE o.status = 'ready' AND COALESCE(o.ready_at, o.updated_at) < now() - interval '7 days')::int AS ready_not_collected,
        COALESCE(SUM(o.value - o.paid_amount) FILTER (WHERE ${OUTSTANDING}), 0)::float AS outstanding,
        COALESCE(SUM(o.value - o.paid_amount) FILTER (WHERE o.status = 'delivered' AND o.payment_status <> 'paid'), 0)::float AS old_outstanding,
        COUNT(o.id) FILTER (WHERE o.status = 'in_processing' AND o.due_date < now())::int AS overdue
      FROM laundry l
      LEFT JOIN orders o ON o.laundry_id = l.id
      WHERE l.id IN ${ids(laundryIds)}
      GROUP BY l.id
    `);
  }
}
