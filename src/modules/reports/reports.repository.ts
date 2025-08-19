import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { users } from '../../db/schema/users';
import {
  clients,
  laundryService,
  orders,
  orderService,
} from '../../db/schemasPath';

export class ReportsRepository {
  async topClients(
    laundryId: string,
    groupBy: 'totalSpent' | 'totalService' = 'totalSpent',
  ) {
    const query = await db
      .select({
        id: clients.id,
        name: clients.name,
        totalSpent: sql<number>`SUM(${orders.value})`,
        totalServices: sql<number>`COUNT(${orders})`,
      })
      .from(clients)
      .where(eq(clients.laundryId, laundryId))
      .innerJoin(
        orders,
        and(
          eq(clients.id, orders.clientId),
          eq(clients.laundryId, orders.laundryId),
          eq(orders.paymentStatus, 'paid'),
        ),
      )

      .groupBy(clients.id, clients.name)
      .orderBy(
        groupBy == 'totalSpent'
          ? desc(sql`SUM(${orders.value})`)
          : desc(sql`COUNT(${orders.clientId})`),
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

    console.log(
      'mn',
      laundryId,
      clientId,
      await db.select().from(orders).where(eq(orders.laundryId, laundryId)),
    );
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

  async topServices(laundryId: string) {
    const query = await db.execute(
      sql`
    SELECT s.id, s.name, COUNT(os.id) AS total_service, os.created_at
    FROM laundry_service AS s
    LEFT JOIN order_service AS os ON os.service_id = s.id
    WHERE s.laundry_id = ${laundryId}
      AND os.created_at >= date_trunc('month', CURRENT_DATE - interval '1 month')
      AND os.created_at <= date_trunc('month', CURRENT_DATE)
    GROUP BY s.id, s.name, os.created_at
    ORDER BY total_service DESC
    LIMIT 3
  `,
    );

    return query.rows;
  }

  async topClientsMonth(
    laundryId: string,
    groupBy: 'totalSpent' | 'totalService' = 'totalSpent',
  ) {
    const query = await db
      .select({
        id: clients.id,
        name: clients.name,
        totalSpent: sql<number>`SUM(${orders.value})`,
        totalServices: sql<number>`COUNT(${orders})`,
      })
      .from(clients)
      .where(eq(clients.laundryId, laundryId))
      .innerJoin(
        orders,
        and(
          eq(clients.id, orders.clientId),
          eq(clients.laundryId, orders.laundryId),
          eq(orders.paymentStatus, 'paid'),
        ),
      )

      .groupBy(clients.id, clients.name)
      .orderBy(
        groupBy == 'totalSpent'
          ? desc(sql`SUM(${orders.value})`)
          : desc(sql`COUNT(${orders.clientId})`),
      )
      .limit(10);

    return query;
  }
}
