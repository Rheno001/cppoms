import { Router } from 'express';
import { applyLeaveSchema, approvalDecisionSchema, LEAVE_TYPES } from '@cppoms/shared';
import type { ApprovalStep, LeaveBalance, LeaveRequest, LeaveStatus, LeaveType } from '@cppoms/shared';
import { query, withTransaction } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { calculateWorkingDays, createNotification, generateId } from '../../utils/helpers.js';

export const leaveRouter = Router();

interface LeaveBalanceRow {
  user_id: string;
  leave_type: LeaveType;
  entitlement: number;
  used: number;
  remaining: number;
}

interface LeaveRequestRow {
  id: string;
  user_id: string;
  user_name: string;
  type: LeaveType;
  start_date: string;
  end_date: string;
  working_days: number;
  reason: string;
  status: LeaveStatus;
  approvals_json: string;
}

function mapBalance(row: LeaveBalanceRow): LeaveBalance {
  return {
    userId: row.user_id,
    leaveType: row.leave_type,
    entitlement: row.entitlement,
    used: row.used,
    remaining: row.remaining,
  };
}

function mapLeaveRequest(row: LeaveRequestRow): LeaveRequest {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    type: row.type,
    startDate: row.start_date,
    endDate: row.end_date,
    workingDays: row.working_days,
    reason: row.reason,
    status: row.status,
    approvals: JSON.parse(row.approvals_json) as ApprovalStep[],
  };
}

async function ensureUserBalances(userId: string): Promise<void> {
  const existing = await query<{ count: string }>(
    'SELECT COUNT(*) AS count FROM leave_balances WHERE user_id = $1',
    [userId]
  );
  if (Number(existing.rows[0]?.count ?? 0) > 0) return;

  const defaults: Record<LeaveType, number> = {
    'Annual Leave': 20,
    'Sick Leave': 10,
    'Compassionate Leave': 5,
    'Study Leave': 5,
  };

  for (const lt of LEAVE_TYPES) {
    const days = defaults[lt];
    await query(
      `INSERT INTO leave_balances (user_id, leave_type, entitlement, used, remaining)
       VALUES ($1, $2, $3, 0, $4)
       ON CONFLICT (user_id, leave_type) DO NOTHING`,
      [userId, lt, days, days]
    );
  }
}

leaveRouter.get('/balances', async (req, res) => {
  const targetUserId = (req.query.userId as string | undefined) ?? req.currentUser.id;
  await ensureUserBalances(targetUserId);
  const result = await query<LeaveBalanceRow>(
    'SELECT * FROM leave_balances WHERE user_id = $1',
    [targetUserId]
  );
  res.json({ items: result.rows.map(mapBalance) });
});

leaveRouter.get('/requests', async (req, res) => {
  const userId = req.query.userId as string | undefined;
  const status = req.query.status as string | undefined;

  let sql = 'SELECT * FROM leave_requests';
  const params: string[] = [];
  const clauses: string[] = [];
  if (userId) {
    params.push(userId);
    clauses.push(`user_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }
  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(' AND ')}`;
  }
  sql += ' ORDER BY start_date DESC';

  const result = await query<LeaveRequestRow>(sql, params);
  res.json({ items: result.rows.map(mapLeaveRequest) });
});

leaveRouter.post('/requests', validateBody(applyLeaveSchema), async (req, res) => {
  const input = req.body as {
    type: LeaveType;
    startDate: string;
    endDate: string;
    workingDays?: number;
    reason: string;
  };
  const workingDays = input.workingDays ?? calculateWorkingDays(input.startDate, input.endDate);
  const id = generateId('lv');

  const [managerRes, hrRes] = await Promise.all([
    req.currentUser.lineManagerId
      ? query<{ name: string }>('SELECT name FROM users WHERE id = $1', [
          req.currentUser.lineManagerId,
        ])
      : query<{ name: string }>("SELECT name FROM users WHERE role = 'Line Manager' LIMIT 1"),
    query<{ name: string }>("SELECT name FROM users WHERE role = 'HR' LIMIT 1"),
  ]);

  const approvals: ApprovalStep[] = [
    {
      role: 'Line Manager',
      approverName: managerRes.rows[0]?.name ?? 'Sadiq Abdullahi',
      status: 'Pending',
    },
    {
      role: 'HR',
      approverName: hrRes.rows[0]?.name ?? 'Funke Akindele',
      status: 'Pending',
    },
  ];

  await query(
    `INSERT INTO leave_requests (id, user_id, user_name, type, start_date, end_date, working_days, reason, status, approvals_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      id,
      req.currentUser.id,
      req.currentUser.name,
      input.type,
      input.startDate,
      input.endDate,
      workingDays,
      input.reason,
      'Pending Line Manager',
      JSON.stringify(approvals),
    ]
  );

  await createNotification({
    title: `Leave Application: ${req.currentUser.name}`,
    message: `${input.type} (${workingDays} working days) from ${input.startDate} to ${input.endDate}.`,
    channel: 'Email',
    link: '/leave/approvals',
  });

  const created = await query<LeaveRequestRow>('SELECT * FROM leave_requests WHERE id = $1', [id]);
  res.status(201).json({ item: mapLeaveRequest(created.rows[0]) });
});

leaveRouter.post('/requests/:id/decision', validateBody(approvalDecisionSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<LeaveRequestRow>('SELECT * FROM leave_requests WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Leave request not found');

  if (row.status === 'Approved' || row.status === 'Rejected') {
    throw new HttpError(400, `Leave request is already ${row.status}`);
  }

  const { decision, comment } = req.body as {
    decision: 'Approved' | 'Rejected';
    comment?: string;
  };
  const approvals = JSON.parse(row.approvals_json) as ApprovalStep[];
  const now = new Date().toISOString().slice(0, 16);

  let nextStatus: LeaveStatus = row.status;
  let nextApprovals: ApprovalStep[];

  if (decision === 'Rejected') {
    nextStatus = 'Rejected';
    nextApprovals = approvals.map((a) =>
      a.status === 'Pending'
        ? { ...a, approverName: req.currentUser.name, status: 'Rejected', comment, actedAt: now }
        : a
    );
  } else {
    nextStatus = row.status === 'Pending Line Manager' ? 'Pending HR' : 'Approved';
    const targetIdx = row.status === 'Pending Line Manager' ? 0 : 1;
    nextApprovals = approvals.map((a, idx) =>
      idx === targetIdx
        ? { ...a, approverName: req.currentUser.name, status: 'Approved', comment, actedAt: now }
        : a
    );
  }

  if (nextStatus === 'Approved') {
    await ensureUserBalances(row.user_id);
  }

  await withTransaction(async (client) => {
    await client.query(
      'UPDATE leave_requests SET status = $1, approvals_json = $2 WHERE id = $3',
      [nextStatus, JSON.stringify(nextApprovals), row.id]
    );

    if (nextStatus === 'Approved') {
      await client.query(
        `UPDATE leave_balances
         SET used = used + $1, remaining = GREATEST(0, remaining - $1)
         WHERE user_id = $2 AND leave_type = $3`,
        [row.working_days, row.user_id, row.type]
      );
    }
  });

  await createNotification({
    title: `Leave ${nextStatus}: ${row.user_name}`,
    message: `${row.type} (${row.start_date} → ${row.end_date}) is now ${nextStatus}.`,
    channel: 'Email',
    link: '/leave/my-leave',
  });

  const updated = await query<LeaveRequestRow>('SELECT * FROM leave_requests WHERE id = $1', [
    row.id,
  ]);
  res.json({ item: mapLeaveRequest(updated.rows[0]) });
});

leaveRouter.get('/calendar', async (_req, res) => {
  const result = await query<LeaveRequestRow>(
    "SELECT * FROM leave_requests WHERE status != 'Rejected' ORDER BY start_date ASC"
  );
  res.json({ items: result.rows.map(mapLeaveRequest) });
});
