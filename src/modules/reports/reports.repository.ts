import { and, between, desc, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { users } from '../../db/schema/users';
import { monthReport, topServices } from '../../db/schema/laundries';
import {
  clients,
  laundryService,
  orders,
  orderService,
  topMonthlyClients,
} from '../../db/schemasPath';
import { OrdersService } from '../orders/orders.service';

export class ReportsRepository {
  async topClients(
    year: number,
    month: number,
    day: number,
    groupBy: 'totalSpent' | 'totalServices' = 'totalSpent',
  ) {
    const targetMonth = month;

    const startDate = new Date(2024, targetMonth, 1, 0, 0, 0);
    const endDate = new Date(year, targetMonth + 1, 0, 25, 59, 59);

    const query = await db
      .select({
        clientId: clients.id,
        phone: clients.phone,
        name: clients.name,
        laundryId: orders.laundryId,
        totalSpent: sql<number>`SUM(${orders.value})`,
        totalServices: sql<number>`COUNT(${orders.clientId})`,
      })
      .from(clients)
      .where(eq(clients.id, orders.clientId))
      .leftJoin(
        orders,
        and(
          between(orders.orderDate, startDate, endDate),
          eq(clients.id, orders.clientId),
          eq(clients.laundryId, orders.laundryId),
          eq(orders.paymentStatus, 'paid'),
          isNotNull(orders.value),
        ),
      )
      .groupBy(orders.laundryId, clients.id, clients.name)
      .orderBy(
        groupBy === 'totalSpent'
          ? desc(sql`SUM(${orders.value})`)
          : desc(sql`COUNT(${orders.id})`),
      )
      .limit(10);

    return query;
  }

  async clientReport(
    laundryId: string,
    clientId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<
    Promise<{
      currentPage: number;
      totalItems: number;
      totalPages: number;
      nextPage: number | null;
      previousPage: number | null;
      data: any[];
    }>
  > {
    const offset = (page - 1) * limit;

    const query = await db.execute(
      sql`
  SELECT o.*,
  json_agg(
   DISTINCT jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'phone', c.phone
    )
  ) AS client,

  json_agg(
    jsonb_build_object(
     'id', s.id,
          'name', s.name,
          'price', s.price,
          'description', s.description

    )
  ) AS services

  FROM orders o
  LEFT JOIN clients c ON c.id = o.client_id
  LEFT JOIN order_service os ON os.order_id = o.id
 
  LEFT JOIN laundry_service s ON s.id =os.service_id
  WHERE o.client_id = ${clientId} 
  AND o.laundry_id = ${laundryId} 
  AND o.status = 'delivered'
 AND o.payment_status = 'paid'


  GROUP BY o.id

  LIMIT ${limit}
  OFFSET ${offset}

  `,
    );

    const countResult = await db.execute(
      sql`
      SELECT COUNT(*) FROM orders WHERE orders.client_id = ${clientId}
        AND orders.laundry_id = ${laundryId} 
        AND orders.status = 'delivered'
        AND orders.payment_status = 'paid'
    `,
    );

    const totalItems = Number(countResult.rows[0].count);
    const totalPages = Math.ceil(totalItems / limit);

    return {
      currentPage: page,
      totalItems,
      totalPages,
      nextPage: page < totalPages ? page + 1 : null,
      previousPage: page > 1 ? page - 1 : null,
      data: query.rows,
    };
  }

  async topEmployees(laundryId: string) {
    const query = await db
      .select({
        id: users.id,
        name: users.username,
        totalServices: sql<number>`COUNT(${orders})`,
      })
      .from(orders)
      .where(eq(orders.laundryId, laundryId))
      .innerJoin(
        users,
        and(
          eq(users.id, orders.operatorId),
          // eq(users.laundryId, orders.laundryId),
        ),
      )

      .groupBy(users.id, users.username)
      .orderBy(desc(sql`COUNT(${orders.operatorId})`))
      .limit(3);

    return query;
  }

  async topWeeklyDay(laundryId: string) {
    const query = await db.execute(sql`

    SELECT 
    o.date AS _day,
    o.total_service,
    o.total_GAIN
FROM orders_daily_historic o
WHERE o.laundry_id = ${laundryId}
  AND o.total_service > (
        SELECT AVG(total_service)
        FROM orders_daily_historic
        WHERE laundry_id = ${laundryId}
    )
ORDER BY o.total_service DESC
LIMIT 1
    
    -- GROUP BY o.id
    `);

    return query.rows;
  }

  async topServices() {
    const query = await db.execute(
      sql`
      SELECT 
        s.id, 
        s.name, 
        s.price, 
        s.laundry_id,
        COUNT(os.id) AS total_service, 
        COUNT(CASE WHEN o.payment_status = 'paid' THEN 1 END) AS total_paid,
        COUNT(CASE WHEN o.payment_status = 'not_paid' THEN 1 END) AS total_not_paid,
        SUM(CASE WHEN o.payment_status = 'paid' THEN s.price ELSE 0 END) AS total_gain
      FROM laundry_service AS s
      LEFT JOIN order_service AS os ON os.service_id = s.id
      LEFT JOIN orders AS o ON o.id = os.order_id
      WHERE os.created_at >= date_trunc('month', CURRENT_DATE - interval '1 month')
        AND os.created_at < date_trunc('month', CURRENT_DATE) + interval '1 month'
      GROUP BY s.id, s.name, s.price
      ORDER BY total_service DESC
      -- LIMIT 3
      `,
    );

    return query.rows;
  }

  async topServicesByLaundry(laundryId: string) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // zero-based

    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 1);

    const totalRequests = sql<number>`COUNT(${orderService.id})`.as(
      'totalRequests',
    );
    const totalGain = sql<number>`
    COALESCE(SUM(${laundryService.price}), 0)
  `.as('totalGain');

    const result = await db
      .select({
        serviceId: laundryService.id,
        serviceName: laundryService.name,
        price: laundryService.price,
        totalRequests,
        totalGain,
      })
      .from(laundryService)
      .leftJoin(orderService, eq(orderService.serviceId, laundryService.id))
      .innerJoin(
        orders,
        and(
          eq(orders.id, orderService.orderId),
          eq(orders.laundryId, laundryId),
          eq(orders.paymentStatus, 'paid'),
          gte(orders.orderDate, startDate),
          lt(orders.orderDate, endDate),
        ),
      )
      .groupBy(laundryService.id, laundryService.name, laundryService.price)
      .orderBy(desc(totalGain));

    return result;
  }

  async laundryReportById(laundryId: string) {
    const now = new Date();
    now.toLocaleString('pt-PT');
    const year = now.getFullYear();
    const month = now.getMonth();
    return await db
      .select()
      .from(monthReport)
      .where(
        and(
          eq(monthReport.laundryId, laundryId),
          eq(monthReport.date, `${month}-${year}`),
        ),
      )
      .limit(1);
  }
  async topMonthlyClientsByLaundry(laundryId: string) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 1);

    const totalSpent = sql<number>`COALESCE(SUM(${orders.value}), 0)`.as(
      'totalSpent',
    );
    const totalOrders = sql<number>`COUNT(${orders.id})`.as('totalOrders');

    const result = await db
      .select({
        clientId: clients.id,
        clientName: clients.name,
        totalSpent,
        totalOrders,
      })
      .from(clients)
      .leftJoin(
        orders,
        and(
          eq(orders.clientId, clients.id),
          eq(orders.laundryId, laundryId),
          eq(orders.paymentStatus, 'paid'),
          gte(orders.orderDate, startDate),
          lt(orders.orderDate, endDate),
        ),
      )
      .groupBy(clients.id)
      .orderBy(desc(totalSpent))
      .limit(10);

    return result;
  }

  async laundryReport() {
    const query = await db.execute(sql`
    SELECT 
      o.laundry_id AS laundry_id,
      SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS total_gain,
      COUNT(o.id) AS total_services
    FROM orders o 
    WHERE o.order_date >= date_trunc('month', CURRENT_DATE - interval '1 month')
      AND o.order_date < date_trunc('month', CURRENT_DATE)
    GROUP BY o.laundry_id
  `);

    return query.rows;
  }

  async getMonthsUntilNow(laundryId: string) {
    const query = await db.execute(sql`
    SELECT 
      TO_CHAR(o.order_date, 'Month') AS month_name,
      EXTRACT(MONTH FROM o.order_date) AS month_number,
      COUNT(*) AS total_services,
      SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS total_gain,
      COUNT(CASE WHEN o.payment_status = 'not_paid' THEN 1 END) AS total_services_not_paid,
      COUNT(CASE WHEN o.payment_status = 'paid' THEN 1 END) AS total_services_paid
    FROM orders o
    WHERE o.laundry_id = ${laundryId}
      AND EXTRACT(YEAR FROM o.order_date) = EXTRACT(YEAR FROM NOW()) 
      AND o.order_date <= NOW() 
    GROUP BY month_name, month_number
    ORDER BY month_number ASC
  `);

    return query.rows;
  }

  async getTodayAnalytics(laundryId: string) {
    const query = await db.execute(sql`
    SELECT 
      o.order_number,
      c.name,
      o.value,
      COALESCE(
        json_agg(ls.name) FILTER (WHERE ls.id IS NOT NULL),
        '[]'
      ) AS services
    FROM orders AS o
    LEFT JOIN clients AS c ON c.id = o.client_id
    LEFT JOIN order_service AS os ON os.order_id = o.id
    LEFT JOIN laundry_service AS ls ON ls.id = os.service_id
    WHERE o.laundry_id = ${laundryId}
      AND o.order_date >= NOW() - interval '1 days'
    GROUP BY o.id, o.order_number, c.name, o.value
    ORDER BY o.value DESC
    LIMIT 5
  `);

    return query.rows;
  }
  async ordersThisMonthVsLastMonth(laundryId: string) {
    const query = await db.execute(sql`
        
    SELECT  ROUND(
  (
    (
      SUM(
        CASE 
          WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE) 
          THEN 1 ELSE 0 
        END
      )::numeric 
      - 
      SUM(
        CASE 
          WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month') 
          THEN 1 ELSE 0 
        END
      )::numeric
    )
    / NULLIF(
        SUM(
          CASE 
            WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month') 
            THEN 1 ELSE 0 
          END
        ), 0
      ) * 100
  ), 
  2
) AS percentage_growth



            FROM orders AS o

            WHERE o.laundry_id = ${laundryId}

    `);

    return query.rows[0];
  }
  async profitThisMonthVsLastMonth(laundryId: string) {
    const query = await db.execute(sql`
        
    SELECT  ROUND(
  (
    (
      SUM(
        CASE 
          WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE) AND o.payment_status = 'paid'
          THEN o.value ELSE 0 
        END
      )::numeric 
      - 
      SUM(
        CASE 
          WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month') AND o.payment_status = 'paid'
          THEN 1 ELSE 0 
        END
      )::numeric
    )
    / NULLIF(
        SUM(
          CASE 
            WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month') AND o.payment_status = 'paid'
            THEN 1 ELSE 0 
          END
        ), 0
      ) * 100
  ), 
  2
) AS percentage_growth



            FROM orders AS o

            WHERE o.laundry_id = ${laundryId}

    `);

    return query.rows[0];
  }
  async getMonthAnalytics(laundryId: string) {
    const query = await db.execute(sql`
    SELECT 
      COUNT(*) AS total_services,
      COUNT(DISTINCT c.id) AS new_clients,
      SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS total_gain,
      COUNT(CASE WHEN o.payment_status = 'not_paid' THEN 1 END) AS total_services_not_paid,
      COUNT(CASE WHEN o.payment_status = 'paid' THEN 1 END) AS total_services_paid
    FROM orders AS o
    LEFT JOIN clients AS c ON c.laundry_id = ${laundryId} AND c.created_at >= NOW() - interval '1 month'
    WHERE o.laundry_id = ${laundryId}
      AND o.order_date >= NOW() - interval '1 month'

  `);

    return query.rows;
  }

  async getAnalyticsService(laundryId: string, month?: number, year?: number) {
    const query = await db.execute(sql`
        SELECT 
            ls.name,
            ls.id,
            COUNT(os.service_id) AS total_service,
            ROUND(
                (COUNT(os.service_id) * 100.0 / SUM(COUNT(o.id)) OVER ()), 
                0
            ) AS service_percentage
        FROM orders AS o
        LEFT JOIN order_service AS os ON os.order_id = o.id
        LEFT JOIN laundry_service AS ls ON ls.id = os.service_id
        WHERE o.laundry_id = ${laundryId}
            ${
              month
                ? sql`AND EXTRACT(MONTH FROM o.order_date) = ${month}`
                : sql``
            }
            ${year ? sql`AND EXTRACT(YEAR FROM o.order_date) = ${year}` : sql``}
        GROUP BY ls.name, ls.id
    `);

    return query.rows;
  }
}
