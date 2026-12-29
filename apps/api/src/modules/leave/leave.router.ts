import { Router } from 'express';
import { applyLeaveSchema, approvalDecisionSchema, LEAVE_TYPES } from '@cppoms/shared';
import type { ApprovalStep, LeaveBalance, LeaveRequest, LeaveStatus, LeaveType } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { calculateWorkingDays, generateId } from '../../utils/helpers.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import {
  buildEmailConfirmUrl,
  findUserById,
  findUsersByRoles,
  notifyUserWithEmail,
} from '../../services/notifications/dispatcher.js';
import { executeLeaveDecision } from '../../services/notifications/actions.js';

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
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const userId = req.query.userId as string | undefined;
  const status = req.query.status as string | undefined;

  let whereClause = '';
  const params: unknown[] = [];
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
    whereClause = ` WHERE ${clauses.join(' AND ')}`;
  }

  const countSql = `SELECT COUNT(*) AS count FROM leave_requests${whereClause}`;
  const dataSql = `SELECT * FROM leave_requests${whereClause} ORDER BY start_date DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;

  const [countRes, result] = await Promise.all([
    query<{ count: string }>(countSql, params),
    query<LeaveRequestRow>(dataSql, [...params, limit, offset]),
  ]);

  const total = Number(countRes.rows[0].count);
  res.json({
    items: result.rows.map(mapLeaveRequest),
    pagination: buildPaginationMeta(total, page, limit),
  });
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
      ? query<{ id: string; name: string; email: string }>(
          'SELECT id, name, email FROM users WHERE id = $1',
          [req.currentUser.lineManagerId]
        )
      : query<{ id: string; name: string; email: string }>(
          "SELECT id, name, email FROM users WHERE role = 'Line Manager' LIMIT 1"
        ),
    query<{ id: string; name: string; email: string }>(
      "SELECT id, name, email FROM users WHERE role = 'HR' LIMIT 1"
    ),
  ]);

  const manager = managerRes.rows[0];
  const approvals: ApprovalStep[] = [
    {
      role: 'Line Manager',
      approverName: manager?.name ?? 'Sadiq Abdullahi',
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

  if (manager) {
    await notifyUserWithEmail({
      userId: manager.id,
      email: manager.email,
      name: manager.name,
      badge: 'Leave Approval',
      subject: `Leave Application: ${req.currentUser.name} (${input.type})`,
      title: `${req.currentUser.name} applied for ${input.type}`,
      intro: `Please review and approve or reject this leave request (${workingDays} working days).`,
      dashboardLink: '/leave/approvals',
      details: [
        { label: 'Employee', value: req.currentUser.name },
        { label: 'Leave Type', value: input.type },
        { label: 'Dates', value: `${input.startDate} → ${input.endDate}` },
        { label: 'Working Days', value: String(workingDays) },
        { label: 'Reason', value: input.reason },
      ],
      buttons: [
        {
          label: 'Approve Leave',
          url: buildEmailConfirmUrl({
            action: 'leave_decision',
            entityId: id,
            actorUserId: manager.id,
            decision: 'Approved',
          }),
        },
        {
          label: 'Reject Leave',
          variant: 'secondary',
          url: buildEmailConfirmUrl({
            action: 'leave_decision',
            entityId: id,
            actorUserId: manager.id,
            decision: 'Rejected',
          }),
        },
      ],
      template: 'leave-applied',
      entityType: 'leave_request',
      entityId: id,
      enableReplyConfirmation: true,
    });
  } else {
    const admins = await findUsersByRoles(['HR']);
    for (const hr of admins) {
      const target = await findUserById(hr.id);
      if (target) {
        await notifyUserWithEmail({
          userId: target.id,
          email: target.email,
          name: target.name,
          badge: 'Leave Approval',
          subject: `Leave Application: ${req.currentUser.name}`,
          title: `${req.currentUser.name} applied for ${input.type}`,
          intro: `${input.startDate} → ${input.endDate} (${workingDays} working days).`,
          dashboardLink: '/leave/approvals',
          template: 'leave-applied',
          entityType: 'leave_request',
          entityId: id,
        });
      }
    }
  }

  const created = await query<LeaveRequestRow>('SELECT * FROM leave_requests WHERE id = $1', [id]);
  res.status(201).json({ item: mapLeaveRequest(created.rows[0]) });
});

leaveRouter.post('/requests/:id/decision', validateBody(approvalDecisionSchema), async (req, res) => {
  const id = String(req.params.id);
  const { decision, comment } = req.body as {
    decision: 'Approved' | 'Rejected';
    comment?: string;
  };

  await executeLeaveDecision({
    leaveRequestId: id,
    decision,
    comment,
    actorName: req.currentUser.name,
    actorUserId: req.currentUser.id,
  });

  const updated = await query<LeaveRequestRow>('SELECT * FROM leave_requests WHERE id = $1', [id]);
  res.json({ item: mapLeaveRequest(updated.rows[0]) });
});

leaveRouter.get('/calendar', async (_req, res) => {
  const result = await query<LeaveRequestRow>(
    "SELECT * FROM leave_requests WHERE status != 'Rejected' ORDER BY start_date ASC"
  );
  res.json({ items: result.rows.map(mapLeaveRequest) });
});
