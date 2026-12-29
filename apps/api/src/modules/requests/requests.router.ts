import { Router } from 'express';
import { approvalDecisionSchema, createOfficeRequestSchema } from '@cppoms/shared';
import type { ApprovalStep, OfficeRequest, RequestStatus, RequestType } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { generateId, generateReference } from '../../utils/helpers.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import {
  buildEmailConfirmUrl,
  findUsersByRoles,
  notifyUserWithEmail,
} from '../../services/notifications/dispatcher.js';
import { executeOfficeRequestDecision } from '../../services/notifications/actions.js';

export const requestsRouter = Router();

interface RequestRow {
  id: string;
  reference: string;
  type: RequestType;
  title: string;
  description: string;
  amount_naira: number | null;
  requester_id: string;
  requester_name: string;
  created_at: string;
  due_date: string;
  is_overdue: boolean;
  status: RequestStatus;
  approval_chain_json: string;
}

function mapRequest(row: RequestRow): OfficeRequest {
  return {
    id: row.id,
    reference: row.reference,
    type: row.type,
    title: row.title,
    description: row.description,
    ...(row.amount_naira !== null ? { amountNaira: row.amount_naira } : {}),
    requesterId: row.requester_id,
    requesterName: row.requester_name,
    createdAt: row.created_at,
    dueDate: row.due_date,
    isOverdue: Boolean(row.is_overdue),
    status: row.status,
    approvalChain: JSON.parse(row.approval_chain_json) as ApprovalStep[],
  };
}

requestsRouter.get('/', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const type = req.query.type as string | undefined;
  const status = req.query.status as string | undefined;

  let whereClause = '';
  const params: unknown[] = [];
  const clauses: string[] = [];
  if (type) {
    params.push(type);
    clauses.push(`type = $${params.length}`);
  }
  if (status) {
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }
  if (clauses.length > 0) {
    whereClause = ` WHERE ${clauses.join(' AND ')}`;
  }

  const countSql = `SELECT COUNT(*) AS count FROM office_requests${whereClause}`;
  const dataSql = `SELECT * FROM office_requests${whereClause} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;

  const [countRes, result] = await Promise.all([
    query<{ count: string }>(countSql, params),
    query<RequestRow>(dataSql, [...params, limit, offset]),
  ]);

  const total = Number(countRes.rows[0].count);
  res.json({
    items: result.rows.map(mapRequest),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

requestsRouter.get('/:id', async (req, res) => {
  const result = await query<RequestRow>('SELECT * FROM office_requests WHERE id = $1', [
    String(req.params.id),
  ]);
  const row = result.rows[0];
  if (!row) throw new HttpError(404, 'Office request not found');
  res.json({ item: mapRequest(row) });
});

requestsRouter.post('/', validateBody(createOfficeRequestSchema), async (req, res) => {
  const input = req.body as {
    type: RequestType;
    title: string;
    description: string;
    amountNaira?: number;
    dueDate?: string;
  };

  const id = generateId('req');
  const reference = generateReference('REQ');
  const createdAt = new Date().toISOString().slice(0, 10);
  const due =
    input.dueDate ?? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const approvalChain: ApprovalStep[] = [
    { role: 'Line Manager', approverName: 'Sadiq Abdullahi', status: 'Pending' },
    { role: 'Admin/Finance', approverName: 'Amina Bello', status: 'Pending' },
  ];

  await query(
    `INSERT INTO office_requests (id, reference, type, title, description, amount_naira, requester_id, requester_name, created_at, due_date, is_overdue, status, approval_chain_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      id,
      reference,
      input.type,
      input.title,
      input.description,
      input.amountNaira ?? null,
      req.currentUser.id,
      req.currentUser.name,
      createdAt,
      due,
      false,
      'Pending Line Manager',
      JSON.stringify(approvalChain),
    ]
  );

  const managers = await findUsersByRoles(['Line Manager']);
  for (const manager of managers) {
    await notifyUserWithEmail({
      userId: manager.id,
      email: manager.email,
      name: manager.name,
      badge: 'New Request',
      subject: `Approval Needed: ${reference} — ${input.title}`,
      title: `${req.currentUser.name} submitted a ${input.type} request`,
      intro: input.description,
      dashboardLink: `/requests/${id}`,
      details: [
        { label: 'Reference', value: reference },
        { label: 'Type', value: input.type },
        { label: 'Requester', value: req.currentUser.name },
        ...(input.amountNaira !== undefined
          ? [{ label: 'Amount', value: `₦${input.amountNaira.toLocaleString()}` }]
          : []),
        { label: 'Due Date', value: due },
      ],
      buttons: [
        {
          label: 'Approve Request',
          url: buildEmailConfirmUrl({
            action: 'request_decision',
            entityId: id,
            actorUserId: manager.id,
            decision: 'Approved',
          }),
        },
        {
          label: 'Reject Request',
          variant: 'secondary',
          url: buildEmailConfirmUrl({
            action: 'request_decision',
            entityId: id,
            actorUserId: manager.id,
            decision: 'Rejected',
          }),
        },
      ],
      template: 'office-request-created',
      entityType: 'office_request',
      entityId: id,
      enableReplyConfirmation: true,
    });
  }

  const created = await query<RequestRow>('SELECT * FROM office_requests WHERE id = $1', [id]);
  res.status(201).json({ item: mapRequest(created.rows[0]) });
});

requestsRouter.post('/:id/decision', validateBody(approvalDecisionSchema), async (req, res) => {
  const id = String(req.params.id);
  const { decision, comment } = req.body as {
    decision: 'Approved' | 'Rejected';
    comment?: string;
  };

  await executeOfficeRequestDecision({
    requestId: id,
    decision,
    comment,
    actorName: req.currentUser.name,
  });

  const updated = await query<RequestRow>('SELECT * FROM office_requests WHERE id = $1', [id]);
  res.json({ item: mapRequest(updated.rows[0]) });
});
