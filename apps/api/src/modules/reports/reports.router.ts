import { Router } from 'express';
import { query } from '../../db/database.js';

export const reportsRouter = Router();

const MONTHLY_SPEND = [
  { month: 'Sep', naira: 420000 },
  { month: 'Oct', naira: 580000 },
  { month: 'Nov', naira: 510000 },
  { month: 'Dec', naira: 745000 },
];

reportsRouter.get('/summary', async (_req, res) => {
  const [tripsRes, itemsRes, requestsRes, leaveRes] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM trips'),
    query<{ count: string }>('SELECT COUNT(*) AS count FROM inventory_items'),
    query<{ count: string }>('SELECT COUNT(*) AS count FROM office_requests'),
    query<{ count: string }>('SELECT COUNT(*) AS count FROM leave_requests'),
  ]);

  res.json({
    monthlySpendNaira: MONTHLY_SPEND,
    totals: {
      trips: Number(tripsRes.rows[0].count),
      inventoryItems: Number(itemsRes.rows[0].count),
      officeRequests: Number(requestsRes.rows[0].count),
      leaveRequests: Number(leaveRes.rows[0].count),
    },
  });
});

reportsRouter.get('/export', async (req, res) => {
  const format = req.query.format === 'csv' ? 'csv' : 'json';

  const result = await query<{
    reference: string;
    type: string;
    title: string;
    amount_naira: number | null;
    requester_name: string;
    status: string;
    created_at: string;
  }>(
    'SELECT reference, type, title, amount_naira, requester_name, status, created_at FROM office_requests ORDER BY created_at DESC'
  );
  const requests = result.rows;

  if (format === 'csv') {
    const header = 'Reference,Type,Title,AmountNaira,Requester,Status,CreatedAt';
    const lines = requests.map((r) =>
      [
        r.reference,
        r.type,
        `"${r.title.replace(/"/g, '""')}"`,
        r.amount_naira ?? 0,
        `"${r.requester_name.replace(/"/g, '""')}"`,
        `"${r.status}"`,
        r.created_at,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cppoms-operations-report.csv"');
    res.send([header, ...lines].join('\n'));
    return;
  }

  res.json({
    generatedAt: new Date().toISOString(),
    monthlySpendNaira: MONTHLY_SPEND,
    requests,
  });
});
