import { and, between, eq, InferSelectModel, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import {
  laundryService,
  orders,
  ordersDailyHistoric,
  orderService,
} from '../../db/schemasPath';
import { OrdersDto, OrderUpdateDto } from '../../types/orders.dto';

type Order = InferSelectModel<typeof orders>;
export class OrdersRepository {
  async create(
    laundryId: string,
    operatorId: string,
    clientId: string,
    dto: OrdersDto,
    value: number,
  ): Promise<Order> {
    const totalOrders = await db
      .select({ total: sql<number>`COUNT(*)` })
      .from(orders)
      .where(eq(orders.laundryId, laundryId));

    const orderNumber = `PED ${Number(totalOrders[0].total) + 1000}`;
    const result = await db
      .insert(orders)
      .values({
        ...dto.order,
        orderNumber,
        value,
        laundryId,
        operatorId,
        clientId,
      })
      .returning();

    return result[0];
  }

  async saveOrdersDailyHistoric(
    laundryId: string,
    totalGain: number,
    totalServices: number,
    date: string,
  ) {
    await db
      .insert(ordersDailyHistoric)
      .values({ laundryId, totalGain, totalServices, date });
  }
  async saveOrderService(orderId: string, serviceId: string, quantity: number, price: number, description?: string) {
  
    return await db.insert(orderService).values({ orderId, serviceId, quantity, price, description });
  }

  async getOrderService(orderId: string) {
    return db
      .select()
      .from(orderService)
      .where(eq(orderService.orderId, orderId));
  }
  async update(orderId: string, dto: OrderUpdateDto) {
    await db.update(orders).set({status: dto.status, paymentStatus: dto.paymentStatus}).where(eq(orders.id, orderId));
  }

  async findById(orderId: string): Promise<Order | null> {
    const result = await db.select().from(orders).where(eq(orders.id, orderId));
    return result[0] || null;
  }

  async findByIdWithRelations(orderId: string): Promise<any | null> {
    const result = await db.execute(
      sql`
      SELECT 
        o.id,
        o.order_number AS "orderNumber",
        o.client_id AS "clientId",
        o.laundry_id AS "laundryId",
        o.operator_id AS "operatorId",
        o.status,
        o.description,
        o.value,
        o.payment_status AS "paymentStatus",
        o.order_date AS "orderDate",
        o.updated_at AS "updatedAt",
        jsonb_build_object(
          'id', c.id,
          'name', c.name,
          'phone', c.phone
        ) AS client,
        COALESCE(
          json_agg(DISTINCT jsonb_build_object(
            'id', s.id,
            'name', s.name,
            'price', os.price,
            'quantity', os.quantity,
            'description', os.description
          )) FILTER (WHERE s.id IS NOT NULL),
          '[]'
        ) AS services
      FROM orders o
      LEFT JOIN clients c ON c.id = o.client_id
      LEFT JOIN order_service os ON os.order_id = o.id
      LEFT JOIN laundry_service s ON s.id = os.service_id
      WHERE o.id = ${orderId}
      GROUP BY o.id, c.id
    `,
    );

    return result.rows[0] || null;
  }

  async findAllByOperatorId(
    operatorId: string,
    page: number = 1,
    limit: number = 10,
    paymentStatus?: 'paid' | 'not_paid',
    status?: 'in_processing' | 'ready' | 'delivered',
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
          'description', os.description

    )
  ) AS services

  FROM orders o
  LEFT JOIN clients c ON c.id = o.client_id
  LEFT JOIN order_service os ON os.order_id = o.id
  LEFT JOIN laundry_service s ON s.id =os.service_id
  WHERE o.operator_id = ${operatorId} 
  ${status ? sql`AND o.status = ${status}` : sql``}

  ${paymentStatus ? sql`AND o.payment_status = ${paymentStatus}` : sql``}


  GROUP BY o.id

  LIMIT ${limit}
  OFFSET ${offset}

  `,
    );

    const countResult = await db.execute(
      sql`
      SELECT COUNT(*) FROM orders WHERE orders.operator_id = ${operatorId}
        ${status ? sql`AND orders.status = ${status}` : sql``}

  ${paymentStatus ? sql`AND orders.payment_status = ${paymentStatus}` : sql``}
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
  async findAllByLaundryId(
    laundryId: string,
    page: number = 1,
    limit: number = 10,
    phone?: string,
    status?: 'in_processing' | 'ready' | 'delivered',
    paymentStatus?: 'paid' | 'not_paid',
    startDate?: string,
    endDate?: string,
    orderNumber?: string,
  ): Promise<{
    currentPage: number;
    totalItems: number;
    totalPages: number;
    nextPage: number | null;
    previousPage: number | null;

    data: any[];
  }> {
    const offset = (page - 1) * limit;
    const result = await db.execute(
      sql`
      SELECT 
        o.*,
        jsonb_build_object(
          'id', c.id,
          'name', c.name,
          'phone', c.phone
        ) AS client,
        json_agg(DISTINCT jsonb_build_object(
          'id', s.id,
          'name', s.name,
          'price', os.price,
          'quantity', os.quantity,
          'description', os.description
        )) AS services
      FROM orders o
      LEFT JOIN clients c ON c.id = o.client_id
      LEFT JOIN order_service os ON os.order_id = o.id
      LEFT JOIN laundry_service s ON s.id = os.service_id
      WHERE o.laundry_id = ${laundryId}
      ${status ? sql`AND o.status = ${status}` : sql``}
      ${phone ? sql`AND c.phone LIKE ${'%' + phone + '%'}` : sql``}
      ${paymentStatus ? sql`AND o.payment_status = ${paymentStatus}` : sql``}
      ${paymentStatus ? sql`AND o.payment_status = ${paymentStatus}` : sql``}
      ${
        orderNumber
          ? sql`AND o.order_number LIKE ${
              '%' + orderNumber.toUpperCase() + '%'
            }`
          : sql``
      }
      ${
        startDate && endDate
          ? sql`AND o.order_date BETWEEN ${startDate} AND ${endDate}`
          : sql``
      }

     GROUP BY o.id, c.id
ORDER BY o.order_date DESC
LIMIT ${limit}
OFFSET ${offset}
    `,
    );

    const countResult = await db.execute(
      sql`
      SELECT COUNT(*) AS total
      FROM orders o
      LEFT JOIN clients c ON c.id = o.client_id
      WHERE o.laundry_id = ${laundryId}
      ${status ? sql`AND o.status = ${status}` : sql``}
      ${phone ? sql`AND c.phone LIKE ${'%' + phone + '%'}` : sql``}
      ${paymentStatus ? sql`AND o.payment_status = ${paymentStatus}` : sql``}
      ${
        startDate && endDate
          ? sql`AND o.order_date BETWEEN ${startDate} AND ${endDate}`
          : sql``
      }

    `,
    );

    const totalItems = Number(countResult.rows[0].total);
    const totalPages = Math.ceil(totalItems / limit);

    return {
      currentPage: page,
      totalItems,
      totalPages,
      nextPage: page < totalPages ? page + 1 : null,
      previousPage: page > 1 ? page - 1 : null,
      data: result.rows,
    };
  }

  async findAll(year: number, month: number, day: number) {
    const startDate: Date = new Date(year, month, day, 0, 0, 0);
    const endDate: Date = new Date(year, month, day, 23, 59, 59);
    return db
      .select({
        laundryId: orders.laundryId,
        totalGain: sql<number>`SUM(${orders.value}) FILTER (WHERE ${orders.paymentStatus} = 'paid')`,
        totalServices: sql<number>`COUNT(*)`,
      })
      .from(orders)
      .where(between(orders.orderDate, startDate, endDate))
      .groupBy(orders.laundryId);
  }

  async getOrdersToday(laundryId: string) {
    const now = new Date();

    const startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(now);
    endDate.setHours(23, 59, 59, 999);

    return await db
      .select({
        totalReceived: sql<number>`COALESCE(SUM(${orders.value}) FILTER (WHERE ${orders.paymentStatus} = 'paid'), 0)`,
        totalServiceInProgress: sql<number>`COALESCE(COUNT(${orders.id}) FILTER (WHERE ${orders.status} = 'in_processing'), 0)`,
        totalServiceInReady: sql<number>`COALESCE(COUNT(${orders.id}) FILTER (WHERE ${orders.status} = 'ready'), 0)`,
        totalServiceInDelivered: sql<number>`COALESCE(COUNT(${orders.id}) FILTER (WHERE ${orders.status} = 'delivered'), 0)`,
        totalReceivable: sql<number>`COALESCE(SUM(${orders.value}) FILTER (WHERE ${orders.paymentStatus} = 'not_paid'), 0)`,
        totalServices: sql<number>`COALESCE(COUNT(*), 0)`,
      })
      .from(orders)
      .where(
        and(
          eq(orders.laundryId, laundryId),
          between(orders.orderDate, startDate, endDate),
        ),
      );
  }

  async ordersReceivedMoneyReportWeekly(laundryId: string) {
    const totalsByDay = await db.execute(
      sql`
    SELECT 
      DATE(o.order_date) AS day,
      COUNT(*) AS total_services,
      SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS total_gain
    FROM orders o
    WHERE o.laundry_id = ${laundryId}
      AND o.order_date >= NOW() - interval '7 days'
      AND o.order_date <= NOW()
    GROUP BY DATE(o.order_date)
    ORDER BY day ASC
  `,
    );

    return {
      totalsByDay: totalsByDay.rows,
    };
  }
}
