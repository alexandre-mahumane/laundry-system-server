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
    console.log(query.rows);
    return {
      totalGain: query.rows[0].total_gain || 0,
      percentage: query.rows[0].percentage_growth || 0,
    };
  }
}
