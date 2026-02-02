import { sql } from 'drizzle-orm';
import { db } from '../../../db/connection';

export class MultiRepository {
  async getTotal(adminId: string) {
    const query = await db.execute(
      sql`
SELECT 
   l.*,
   COALESCE(sa.sms_allocated, 0) as sms_allocated,
   COALESCE(sa.sms_consumed, 0) as sms_consumed
FROM laundry l
LEFT JOIN sms_allocation sa ON sa.company_id = l.id
WHERE l.admin_Id = ${adminId}
    `,
    );

    return query.rows;
  }

  async getTotalProfit(adminId: string) {
    const query = await db.execute(sql`

SELECT
    SUM(
        CASE 
            WHEN o.payment_status = 'paid' 
             AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE)
            THEN o.value 
            ELSE 0 
        END
    ) AS total_gain,
    
    ROUND(
        (
            SUM(
                CASE 
                    WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE) 
                     AND o.payment_status = 'paid'
                    THEN o.value 
                    ELSE 0 
                END
            ) 
            - 
            SUM(
                CASE 
                    WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month') 
                     AND o.payment_status = 'paid'
                    THEN o.value 
                    ELSE 0 
                END
            )
        ) 
        / NULLIF(
            SUM(
                CASE 
                    WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month') 
                     AND o.payment_status = 'paid'
                    THEN o.value 
                    ELSE 0 
                END
            ), 0
        ) * 100,
    0) AS percentage_growth
FROM orders o
JOIN laundry l ON o.laundry_id = l.id
WHERE l.admin_id = ${adminId};

    `);
    return {
      totalGain: query.rows[0].total_gain || 0,
      percentage: query.rows[0].percentage_growth || 0,
    };
  }

  async getOrdersToday(adminID: string) {
    const query = await db.execute(sql`
   SELECT json_build_object(
    'total', COUNT(*)::int,
    'orders',COALESCE(json_agg(order_data),'[]')
) AS result
FROM (
    SELECT 
        o.id,
        o.order_number,
        o.order_date AS date,
        c.name AS client_name,
        c.phone AS client_phone,
        us.username AS operator,
        COALESCE(array_agg(DISTINCT ls.name), '{}') AS service_name,
        o.value
    FROM orders o
    JOIN laundry l 
        ON l.admin_Id = ${adminID} 
    LEFT JOIN order_service os 
        ON os.order_id = o.id
    LEFT JOIN laundry_service ls 
        ON ls.id = os.service_id
    LEFT JOIN clients c 
        ON c.id = o.client_id
    LEFT JOIN users us 
        ON us.id = o.operator_id

  WHERE l.admin_id = ${adminID}
  AND o.order_date::date = CURRENT_DATE

    GROUP BY 
        o.id, 
        o.order_number, 
        o.order_date, 
        c.name, 
        c.phone, 
        us.username, 
        o.value
) order_data;


    `);

    return query.rows;
  }

  async getTotalProfitAggregated(adminId: string) {
    const query = await db.execute(sql`

WITH laundries AS (
    SELECT
        l.id,
        l.name,
        SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS profit,
        COUNT(o.id) AS total_service
    FROM laundry l
    LEFT JOIN orders o ON o.laundry_id = l.id
    WHERE l.admin_id = ${adminId} 
      AND o.order_date >= DATE_TRUNC('month', CURRENT_DATE)
      AND o.order_date < (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month') 
    GROUP BY l.id, l.name
)
SELECT json_build_object(
    'total_profit', COALESCE((SELECT SUM(profit)::int FROM laundries),0 ),
    'data', COALESCE(json_agg(laundries), '[]')
) AS result
FROM laundries;



    `);

    return query.rows;
  }

  async getTopLaundries(adminId: string) {
    const query = await db.execute(sql`
        SELECT l.id, l.name AS name, SUM(
                CASE 
                    WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE) 
                     AND o.payment_status = 'paid'
                    THEN o.value 
                    ELSE 0 
                END
            )  AS profit,

        SUM(
                CASE 
                    WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE) 
                    THEN 1
                    ELSE 0 
                END
            )  AS total_orders

        FROM laundry l
        LEFT JOIN orders o ON o.laundry_id = l.id

        WHERE l.admin_id = ${adminId}
        GROUP BY l.id, name
        ORDER BY profit desc

        LIMIT 5
    
    `);

    return query.rows;
  }
  async getLaundriesProfit(adminId: string) {
    const query = await db.execute(sql`
        SELECT l.id, l.name AS name, SUM(
                CASE 
                    WHEN DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE) 
                     AND o.payment_status = 'paid'
                    THEN o.value 
                    ELSE 0 
                END
            )  AS profit

        FROM laundry l
        LEFT JOIN orders o ON o.laundry_id = l.id

        WHERE l.admin_id = ${adminId}
        GROUP BY l.id, name
        ORDER BY profit desc

    
    `);

    return query.rows;
  }

  async getLaundries(adminId: string) {
    const query = await db.execute(sql`
    SELECT 
        l.id,
        l.name, 
        l.phone, 
        l.email, 
        l.location, 
        l.status, 
        COUNT(DISTINCT op.id) AS operators, 
       ROUND(
        AVG(
               o.value 
        ), 
        2
    ) AS average_profit,
    SUM(o.value) AS total_profit,
    COUNT(DISTINCT o.id) AS total_orders

    FROM laundry l
    LEFT JOIN operators_laundries op 
        ON op.laundry_id = l.id
    LEFT JOIN orders o 
        ON o.laundry_id = l.id
    WHERE l.admin_id = ${adminId}
    GROUP BY l.id, l.name, l.phone, l.email, l.location, l.status

    `);

    return query.rows;
  }
  async getLaundriesCards(adminId: string) {
    const query = await db.execute(sql`
    SELECT 
        COUNT(DISTINCT l.id) AS laundries,
        COUNT(DISTINCT CASE WHEN l.status = 'active' THEN l.id END) AS active,
        SUM(o.value) AS profit, 
        COUNT(DISTINCT op.id) AS operators
    FROM laundry l
    LEFT JOIN operators_laundries op 
        ON op.laundry_id = l.id
    LEFT JOIN orders o 
        ON o.laundry_id = l.id
    WHERE l.admin_id = ${adminId};


    `);

    return query.rows;
  }
  async reportsCard(adminId: string) {
    const query = await db.execute(sql`
    WITH current_month AS (
        SELECT 
            COUNT(DISTINCT c.id) AS clients,
            COUNT(DISTINCT o.id) AS orders,
            SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS profit_total,
            SUM(CASE WHEN o.payment_status = 'not_paid' THEN o.value ELSE 0 END) AS not_paid,
            SUM(CASE WHEN o.payment_status = 'not_paid' THEN 1 ELSE 0 END) AS orders_not_paid,
            CASE 
                WHEN COUNT(DISTINCT o.id) > 0 THEN SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END)::numeric / COUNT(DISTINCT o.id)
                ELSE 0
            END AS average_profit
        FROM laundry l
        LEFT JOIN orders o 
            ON o.laundry_id = l.id
            AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE)
        LEFT JOIN clients c 
            ON c.laundry_id = l.id
            AND DATE_TRUNC('month', c.created_at) = DATE_TRUNC('month', CURRENT_DATE)
        WHERE l.admin_id = ${adminId}
    ),
    previous_month AS (
        SELECT 
            COUNT(DISTINCT c.id) AS clients,
            COUNT(DISTINCT o.id) AS orders,
            SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS profit_total,
            CASE 
                WHEN COUNT(DISTINCT o.id) > 0 THEN SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END)::numeric / COUNT(DISTINCT o.id)
                ELSE 0
            END AS average_profit
        FROM laundry l
        LEFT JOIN orders o 
            ON o.laundry_id = l.id
            AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
        LEFT JOIN clients c 
            ON c.laundry_id = l.id
            AND DATE_TRUNC('month', c.created_at) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
        WHERE l.admin_id = ${adminId}
    )
    SELECT jsonb_build_object(
        'clients', jsonb_build_object(
            'current', cm.clients,
            'change_pct', COALESCE(
                ROUND(
                    (cm.clients - pm.clients)::numeric / NULLIF(pm.clients, 0) * 100
                ,2), 0)
        ),
        'orders', jsonb_build_object(
            'current', cm.orders,
            'not_paid', cm.orders_not_paid,
            'paid',cm.orders - cm.orders_not_paid,
            'change_pct', COALESCE(
                ROUND(
                    (cm.orders - pm.orders)::numeric / NULLIF(pm.orders, 0) * 100
                ,2), 0)
        ),
        'profit', jsonb_build_object(
            'current', cm.profit_total,
            'not_paid', cm.not_paid,
            'change_pct', COALESCE(
                ROUND(
                    (cm.profit_total - pm.profit_total)::numeric / NULLIF(pm.profit_total, 0) * 100
                ,2), 0)
        ),
        'average_profit', jsonb_build_object(
            'current', cm.average_profit,
            'change_pct', COALESCE(
                ROUND(
                    (cm.average_profit - pm.average_profit)::numeric / NULLIF(pm.average_profit, 0) * 100
                ,2), 0)
        )
    ) AS metrics
    FROM current_month cm
    CROSS JOIN previous_month pm;

    `);

    return query.rows;
  }

  async monthlyEvolution(adminId: string, laundryId?: string) {
    const query = await db.execute(sql`
    WITH orders_agg AS (
        SELECT 
            EXTRACT(MONTH FROM order_date) AS month_number,
            TO_CHAR(order_date, 'Month') AS month_name,
            COUNT(*) AS total_services, 
            mode() WITHIN GROUP (ORDER BY os.service_id) AS most_requested_service,
            SUM(CASE WHEN payment_status = 'paid' THEN value ELSE 0 END) AS total_gain,
            laundry_id
        FROM orders
        LEFT JOIN order_service os ON os.order_id = orders.id
        WHERE EXTRACT(YEAR FROM order_date) = EXTRACT(YEAR FROM NOW())
        AND order_date <= NOW()
        GROUP BY laundry_id, month_number, month_name
    ),
    clients_agg AS (
        SELECT 
            EXTRACT(MONTH FROM created_at) AS month_number,
            COUNT(DISTINCT id) AS clients,
            laundry_id
        FROM clients
        WHERE EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW())
        GROUP BY laundry_id, month_number
    )
    SELECT 
        COALESCE(oa.month_name, 'Unknown') AS month_name,
        COALESCE(oa.month_number, 1) AS month_number,
        COALESCE(SUM(oa.total_services), 0) AS total_services,
        COALESCE(ls.name, 'Nenhum') AS most_requested_service,
        COALESCE(SUM(oa.total_gain), 0) AS total_gain,
        COALESCE(SUM(ca.clients), 0) AS new_clients
    FROM laundry l
    LEFT JOIN orders_agg oa ON oa.laundry_id = l.id
    LEFT JOIN laundry_service ls ON ls.id = oa.most_requested_service
    LEFT JOIN clients_agg ca ON ca.laundry_id = l.id AND ca.month_number = oa.month_number
    WHERE l.admin_id = ${adminId} ${
      laundryId ? sql`AND l.id = ${laundryId}` : sql``
    }
    GROUP BY oa.month_name, oa.month_number, ls.name
    ORDER BY oa.month_number DESC
    LIMIT 6;

    `);

    return query.rows;
  }

  async getAnalyticsService(adminId: string, month?: number, year?: number) {
    const query = await db.execute(sql`
        WITH filtered_orders AS (
            SELECT *
            FROM orders
            WHERE 1=1
            ${
              month
                ? sql`AND EXTRACT(MONTH FROM order_date) = ${month}`
                : sql`AND EXTRACT(MONTH FROM order_date) = EXTRACT(MONTH FROM CURRENT_DATE)`
            }
            ${
              year
                ? sql`AND EXTRACT(YEAR FROM order_date) = ${year}`
                : sql`AND EXTRACT(YEAR FROM order_date) = EXTRACT(YEAR FROM CURRENT_DATE)`
            }
        )
        SELECT 
            ls.name,
            ls.id,
            COALESCE(COUNT(os.service_id), 0) AS total_service,
            COALESCE(
                ROUND(
                    COUNT(os.service_id) * 100.0 / NULLIF(SUM(COUNT(os.service_id)) OVER (), 0),
                    0
                ), 
            0) AS service_percentage
        FROM laundry l
        JOIN laundry_service ls ON ls.laundry_id = l.id
        LEFT JOIN order_service os ON os.service_id = ls.id
        LEFT JOIN filtered_orders o ON o.id = os.order_id
        WHERE l.admin_id = ${adminId}
        GROUP BY ls.name, ls.id
    `);

    return query.rows;
  }

  async getLaundryServicePerformance(adminId: string) {
    const query = await db.execute(sql`
      WITH laundry_data AS (
        SELECT 
          l.id AS laundry_id,
          l.name AS laundry_name
        FROM laundry l
        WHERE l.admin_id = ${adminId}
      ),
      service_stats AS (
        SELECT 
          l.id AS laundry_id,
          ls.id AS service_id,
          ls.name AS service_name,
          COUNT(os.order_id) AS total_usage,
          SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END) AS revenue
        FROM laundry l
        JOIN laundry_service ls ON ls.laundry_id = l.id
        LEFT JOIN order_service os ON os.service_id = ls.id
        LEFT JOIN orders o ON o.id = os.order_id 
          AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE)
        WHERE l.admin_id = ${adminId}
        GROUP BY l.id, ls.id, ls.name
      ),
      service_stats_with_pct AS (
        SELECT 
          *,
          ROUND(total_usage * 100.0 / NULLIF(SUM(total_usage) OVER(PARTITION BY laundry_id), 0), 0) AS percentage
        FROM service_stats
      )
      SELECT 
        ld.laundry_name,
        ld.laundry_id,
        COALESCE(
          json_agg(
            json_build_object(
              'service_name', ss.service_name,
              'usage', ss.total_usage,
              'revenue', ss.revenue,
              'percentage', ss.percentage
            )
          ) FILTER (WHERE ss.service_id IS NOT NULL),
          '[]'
        ) AS services
      FROM laundry_data ld
      LEFT JOIN service_stats_with_pct ss ON ss.laundry_id = ld.laundry_id
      GROUP BY ld.laundry_id, ld.laundry_name
    `);
    return query.rows;
  }

  async getOrdersPerDay(adminId: string) {
    const query = await db.execute(sql`
      SELECT 
        TO_CHAR(day_series, 'DD/MM') AS day,
        TO_CHAR(day_series, 'Dy') AS day_name,
        EXTRACT(DOW FROM day_series) AS day_of_week,
        COALESCE(COUNT(o.id), 0)::int AS orders,
        COALESCE(SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END), 0)::numeric AS revenue
      FROM generate_series(
        CURRENT_DATE - INTERVAL '6 days',
        CURRENT_DATE,
        '1 day'::interval
      ) AS day_series
      LEFT JOIN (
        SELECT o.* 
        FROM orders o
        INNER JOIN laundry l ON l.id = o.laundry_id
        WHERE l.admin_id = ${adminId}
      ) o ON DATE(o.order_date) = DATE(day_series)
      GROUP BY day_series
      ORDER BY day_series ASC
    `);

    return query.rows;
  }

  async getOperatorPerformance(adminId: string) {
    const query = await db.execute(sql`
      SELECT 
          u.username AS name,
          COUNT(o.id)::int AS orders,
          SUM(CASE WHEN o.payment_status = 'paid' THEN o.value ELSE 0 END)::numeric AS revenue,
          95 AS efficiency
      FROM users u
      JOIN orders o ON o.operator_id = u.id
      JOIN laundry l ON o.laundry_id = l.id
      WHERE l.admin_id = ${adminId}
      AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE)
      GROUP BY u.id, u.username
      ORDER BY orders DESC
      LIMIT 5
    `);

    return query.rows;
  }
}
