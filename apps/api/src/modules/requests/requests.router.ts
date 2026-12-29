import { Router } from 'express';
import { approvalDecisionSchema, createOfficeRequestSchema } from '@cppoms/shared';
import type { ApprovalStep, OfficeRequest, RequestStatus, RequestType } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { createNotification, generateId, generateReference } from '../../utils/helpers.js';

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
  const type = req.query.type as string | undefined;
  const status = req.query.status as string | undefined;

  let sql = 'SELECT * FROM office_requests';
  const params: string[] = [];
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
    sql += ` WHERE ${clauses.join(' AND ')}`;
  }
  sql += ' ORDER BY created_at DESC';

  const result = await query<RequestRow>(sql, params);
  res.json({ items: result.rows.map(mapRequest) });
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

  await createNotification({
    title: `New Office Request: ${reference}`,
    message: `${input.type} request "${input.title}" submitted by ${req.currentUser.name}.`,
    channel: 'Email',
    link: `/requests/${id}`,
  });

  const created = await query<RequestRow>('SELECT * FROM office_requests WHERE id = $1', [id]);
  res.status(201).json({ item: mapRequest(created.rows[0]) });
});

requestsRouter.post('/:id/decision', validateBody(approvalDecisionSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<RequestRow>('SELECT * FROM office_requests WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Office request not found');

  if (row.status === 'Approved' || row.status === 'Rejected') {
    throw new HttpError(400, `Request is already ${row.status}`);
  }

  const { decision, comment } = req.body as {
    decision: 'Approved' | 'Rejected';
    comment?: string;
  };
  const chain = JSON.parse(row.approval_chain_json) as ApprovalStep[];
  const now = new Date().toISOString().slice(0, 16);

  let nextStatus: RequestStatus = row.status;
  let nextChain: ApprovalStep[];

  if (decision === 'Rejected') {
    nextStatus = 'Rejected';
    nextChain = chain.map((step) =>
      step.status === 'Pending'
        ? { ...step, approverName: req.currentUser.name, status: 'Rejected', comment, actedAt: now }
        : step
    );
  } else {
    nextStatus = row.status === 'Pending Line Manager' ? 'Pending Admin/Finance' : 'Approved';
    const targetIdx = row.status === 'Pending Line Manager' ? 0 : 1;
    nextChain = chain.map((step, idx) =>
      idx === targetIdx
        ? { ...step, approverName: req.currentUser.name, status: 'Approved', comment, actedAt: now }
        : step
    );
  }

  await query(
    'UPDATE office_requests SET status = $1, approval_chain_json = $2 WHERE id = $3',
    [nextStatus, JSON.stringify(nextChain), row.id]
  );

  await createNotification({
    title: `Request ${row.reference} ${nextStatus}`,
    message: `"${row.title}" updated by ${req.currentUser.name}.`,
    channel: 'Email',
    link: `/requests/${row.id}`,
  });

  const updated = await query<RequestRow>('SELECT * FROM office_requests WHERE id = $1', [row.id]);
  res.json({ item: mapRequest(updated.rows[0]) });
});
