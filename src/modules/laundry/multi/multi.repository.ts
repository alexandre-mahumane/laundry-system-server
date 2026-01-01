import { eq, sql } from 'drizzle-orm';
import { db } from '../../../db/connection';
import { laundries } from '../../../db/schemasPath';

export class MultiRepository {
  async getTotal(adminId: string) {
    const query = await db.execute(
      sql`
SELECT 
   (laundry.name) AS laundries,
    COUNT(*) FILTER (
        WHERE DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)
    ) AS total_created_this_month
FROM laundry
WHERE laundry.admin_Id = ${adminId};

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
}
