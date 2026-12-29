import type {
  ActivityEntry,
  ApprovalStep,
  LeaveStatus,
  LeaveType,
  LegStatus,
  RequestStatus,
  RequestType,
  TripStatus,
} from '@cppoms/shared';
import { query, withTransaction } from '../../db/database.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { logAction } from '../../middleware/responseHandler.js';
import { generateId } from '../../utils/helpers.js';
import {
  buildEmailConfirmUrl,
  findUserById,
  findUsersByRoles,
  getFrontendUrl,
  notifyUserWithEmail,
} from './dispatcher.js';

export async function executeTripLegStatusUpdate(input: {
  tripId: string;
  legId: string;
  status: LegStatus;
  actorName: string;
  actorUserId?: string;
}): Promise<{ tripReference: string; nextTripStatus: TripStatus }> {
  const tripRes = await query<{
    id: string;
    reference: string;
    traveller_name: string;
    purpose: string;
    status: TripStatus;
    activity_log_json: string;
    created_by_user_id: string | null;
  }>('SELECT * FROM trips WHERE id = $1', [input.tripId]);
  const tripRow = tripRes.rows[0];
  if (!tripRow) throw new HttpError(404, 'Trip not found');

  const legRes = await query<{
    id: string;
    pickup: string;
    dropoff: string;
    date_time: string;
  }>('SELECT id, pickup, dropoff, date_time FROM trip_legs WHERE id = $1 AND trip_id = $2', [
    input.legId,
    input.tripId,
  ]);
  const legRow = legRes.rows[0];
  if (!legRow) throw new HttpError(404, 'Trip leg not found');

  await query('UPDATE trip_legs SET status = $1 WHERE id = $2', [input.status, legRow.id]);

  const allLegsRes = await query<{ status: LegStatus }>(
    'SELECT status FROM trip_legs WHERE trip_id = $1',
    [tripRow.id]
  );
  let nextTripStatus: TripStatus = tripRow.status;
  if (allLegsRes.rows.every((l) => l.status === 'Completed')) {
    nextTripStatus = 'Completed';
  } else if (
    allLegsRes.rows.some((l) => l.status === 'In Progress' || l.status === 'Acknowledged')
  ) {
    nextTripStatus = 'In Progress';
  }

  const log = JSON.parse(tripRow.activity_log_json) as ActivityEntry[];
  log.push({
    id: generateId('act'),
    timestamp: new Date().toISOString().slice(0, 16),
    actor: input.actorName,
    action: `Updated leg (${legRow.pickup} → ${legRow.dropoff}) to ${input.status}`,
  });

  await query('UPDATE trips SET status = $1, activity_log_json = $2 WHERE id = $3', [
    nextTripStatus,
    JSON.stringify(log),
    tripRow.id,
  ]);
  logAction(input.actorName, `Trip ${tripRow.reference} leg updated to ${input.status}`, {
    tripId: tripRow.id,
    legId: legRow.id,
    nextTripStatus,
  });

  // Notify trip creator (if known) and Admin/Facilities
  const recipients = await findUsersByRoles(['Admin/Facilities']);
  if (tripRow.created_by_user_id) {
    const creator = await findUserById(tripRow.created_by_user_id);
    if (creator && !recipients.some((r) => r.id === creator.id)) {
      recipients.unshift(creator);
    }
  }

  for (const recipient of recipients) {
    if (recipient.id === input.actorUserId) continue;
    await notifyUserWithEmail({
      userId: recipient.id,
      email: recipient.email,
      name: recipient.name,
      badge: `Trip ${input.status}`,
      subject: `Trip ${tripRow.reference} Confirmed: ${input.status}`,
      title: `${input.actorName} marked leg as ${input.status}`,
      intro: `Driver ${input.actorName} confirmed the leg "${legRow.pickup} → ${legRow.dropoff}" for ${tripRow.traveller_name}.`,
      dashboardMessage: `${input.actorName} updated ${tripRow.reference} leg to ${input.status}.`,
      dashboardLink: `/transport/trips/${tripRow.id}`,
      details: [
        { label: 'Trip Reference', value: tripRow.reference },
        { label: 'Traveller', value: tripRow.traveller_name },
        { label: 'Route', value: `${legRow.pickup} → ${legRow.dropoff}` },
        { label: 'Pickup Time', value: legRow.date_time },
        { label: 'Leg Status', value: input.status },
        { label: 'Trip Status', value: nextTripStatus },
      ],
      buttons: [
        {
          label: 'View Trip in CPPOMS',
          url: `${getFrontendUrl()}/transport/trips/${tripRow.id}`,
        },
      ],
      template: 'trip-leg-confirmed',
      entityType: 'trip',
      entityId: tripRow.id,
    });
  }

  return { tripReference: tripRow.reference, nextTripStatus };
}

export async function executeLeaveDecision(input: {
  leaveRequestId: string;
  decision: 'Approved' | 'Rejected';
  comment?: string;
  actorName: string;
  actorUserId?: string;
}): Promise<{ nextStatus: LeaveStatus }> {
  const existing = await query<{
    id: string;
    user_id: string;
    user_name: string;
    type: LeaveType;
    start_date: string;
    end_date: string;
    working_days: number;
    status: LeaveStatus;
    approvals_json: string;
  }>('SELECT * FROM leave_requests WHERE id = $1', [input.leaveRequestId]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Leave request not found');
  if (row.status === 'Approved' || row.status === 'Rejected') {
    throw new HttpError(400, `Leave request is already ${row.status}`);
  }

  const approvals = JSON.parse(row.approvals_json) as ApprovalStep[];
  const now = new Date().toISOString().slice(0, 16);

  let nextStatus: LeaveStatus = row.status;
  let nextApprovals: ApprovalStep[];

  if (input.decision === 'Rejected') {
    nextStatus = 'Rejected';
    nextApprovals = approvals.map((a) =>
      a.status === 'Pending'
        ? {
            ...a,
            approverName: input.actorName,
            status: 'Rejected',
            comment: input.comment,
            actedAt: now,
          }
        : a
    );
  } else {
    nextStatus = row.status === 'Pending Line Manager' ? 'Pending HR' : 'Approved';
    const targetIdx = row.status === 'Pending Line Manager' ? 0 : 1;
    nextApprovals = approvals.map((a, idx) =>
      idx === targetIdx
        ? {
            ...a,
            approverName: input.actorName,
            status: 'Approved',
            comment: input.comment,
            actedAt: now,
          }
        : a
    );
  }

  await withTransaction(async (client) => {
    await client.query('UPDATE leave_requests SET status = $1, approvals_json = $2 WHERE id = $3', [
      nextStatus,
      JSON.stringify(nextApprovals),
      row.id,
    ]);

    if (nextStatus === 'Approved') {
      const balRes = await client.query<{ used: number; remaining: number }>(
        'SELECT used, remaining FROM leave_balances WHERE user_id = $1 AND leave_type = $2',
        [row.user_id, row.type]
      );
      const bal = balRes.rows[0];
      if (bal) {
        const nextUsed = bal.used + row.working_days;
        const nextRemaining = Math.max(0, bal.remaining - row.working_days);
        await client.query(
          `UPDATE leave_balances
           SET used = $1, remaining = $2
           WHERE user_id = $3 AND leave_type = $4`,
          [nextUsed, nextRemaining, row.user_id, row.type]
        );
      }
    }
  });
  logAction(input.actorName, `Leave request ${row.id} ${input.decision}`, {
    nextStatus,
    employee: row.user_name,
  });

  // Notify applicant
  const applicant = await findUserById(row.user_id);
  if (applicant) {
    await notifyUserWithEmail({
      userId: applicant.id,
      email: applicant.email,
      name: applicant.name,
      badge: nextStatus,
      subject: `Leave Request ${nextStatus}: ${row.type}`,
      title: `Your ${row.type} request is now ${nextStatus}`,
      intro: `${input.actorName} marked your leave request (${row.start_date} to ${row.end_date}) as ${input.decision}.`,
      dashboardLink: '/leave/my-leave',
      details: [
        { label: 'Leave Type', value: row.type },
        { label: 'Dates', value: `${row.start_date} → ${row.end_date}` },
        { label: 'Working Days', value: String(row.working_days) },
        { label: 'Status', value: nextStatus },
        ...(input.comment ? [{ label: 'Comment', value: input.comment }] : []),
      ],
      buttons: [{ label: 'View My Leave', url: `${getFrontendUrl()}/leave/my-leave` }],
      template: 'leave-status-update',
      entityType: 'leave_request',
      entityId: row.id,
    });
  }

  // If forwarded to HR, notify HR with one-click Approve/Reject buttons
  if (nextStatus === 'Pending HR') {
    const hrUsers = await findUsersByRoles(['HR']);
    for (const hr of hrUsers) {
      await notifyUserWithEmail({
        userId: hr.id,
        email: hr.email,
        name: hr.name,
        badge: 'Pending HR Approval',
        subject: `HR Approval Needed: ${row.user_name} (${row.type})`,
        title: `Leave request awaiting HR approval`,
        intro: `${input.actorName} approved ${row.user_name}'s ${row.type} request. It is now awaiting HR confirmation.`,
        dashboardLink: '/leave/approvals',
        details: [
          { label: 'Employee', value: row.user_name },
          { label: 'Leave Type', value: row.type },
          { label: 'Dates', value: `${row.start_date} → ${row.end_date}` },
          { label: 'Working Days', value: String(row.working_days) },
        ],
        buttons: [
          {
            label: 'Approve Leave',
            url: buildEmailConfirmUrl({
              action: 'leave_decision',
              entityId: row.id,
              actorUserId: hr.id,
              decision: 'Approved',
            }),
          },
          {
            label: 'Reject Leave',
            variant: 'secondary',
            url: buildEmailConfirmUrl({
              action: 'leave_decision',
              entityId: row.id,
              actorUserId: hr.id,
              decision: 'Rejected',
            }),
          },
        ],
        template: 'leave-hr-approval',
        entityType: 'leave_request',
        entityId: row.id,
        enableReplyConfirmation: true,
      });
    }
  }

  return { nextStatus };
}

export async function executeOfficeRequestDecision(input: {
  requestId: string;
  decision: 'Approved' | 'Rejected';
  comment?: string;
  actorName: string;
}): Promise<{ nextStatus: RequestStatus; reference: string }> {
  const existing = await query<{
    id: string;
    reference: string;
    type: RequestType;
    title: string;
    amount_naira: number | null;
    requester_id: string;
    requester_name: string;
    status: RequestStatus;
    approval_chain_json: string;
  }>('SELECT * FROM office_requests WHERE id = $1', [input.requestId]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Office request not found');
  if (row.status === 'Approved' || row.status === 'Rejected') {
    throw new HttpError(400, `Request is already ${row.status}`);
  }

  const chain = JSON.parse(row.approval_chain_json) as ApprovalStep[];
  const now = new Date().toISOString().slice(0, 16);

  let nextStatus: RequestStatus = row.status;
  let nextChain: ApprovalStep[];

  if (input.decision === 'Rejected') {
    nextStatus = 'Rejected';
    nextChain = chain.map((step) =>
      step.status === 'Pending'
        ? {
            ...step,
            approverName: input.actorName,
            status: 'Rejected',
            comment: input.comment,
            actedAt: now,
          }
        : step
    );
  } else {
    nextStatus = row.status === 'Pending Line Manager' ? 'Pending Admin/Finance' : 'Approved';
    const targetIdx = row.status === 'Pending Line Manager' ? 0 : 1;
    nextChain = chain.map((step, idx) =>
      idx === targetIdx
        ? {
            ...step,
            approverName: input.actorName,
            status: 'Approved',
            comment: input.comment,
            actedAt: now,
          }
        : step
    );
  }

  await query('UPDATE office_requests SET status = $1, approval_chain_json = $2 WHERE id = $3', [
    nextStatus,
    JSON.stringify(nextChain),
    row.id,
  ]);
  logAction(input.actorName, `Office request ${row.reference} ${input.decision}`, {
    nextStatus,
    requester: row.requester_name,
  });

  const requester = await findUserById(row.requester_id);
  if (requester) {
    await notifyUserWithEmail({
      userId: requester.id,
      email: requester.email,
      name: requester.name,
      badge: nextStatus,
      subject: `Request ${row.reference} ${nextStatus}`,
      title: `Office request "${row.title}" is now ${nextStatus}`,
      intro: `${input.actorName} updated your ${row.type} request (${row.reference}).`,
      dashboardLink: `/requests/${row.id}`,
      details: [
        { label: 'Reference', value: row.reference },
        { label: 'Type', value: row.type },
        { label: 'Title', value: row.title },
        ...(row.amount_naira !== null
          ? [{ label: 'Amount', value: `₦${row.amount_naira.toLocaleString()}` }]
          : []),
        { label: 'Status', value: nextStatus },
      ],
      buttons: [{ label: 'View Request', url: `${getFrontendUrl()}/requests/${row.id}` }],
      template: 'office-request-update',
      entityType: 'office_request',
      entityId: row.id,
    });
  }

  if (nextStatus === 'Pending Admin/Finance') {
    const approvers = await findUsersByRoles(['Admin/Facilities', 'Executive Office']);
    for (const approver of approvers) {
      await notifyUserWithEmail({
        userId: approver.id,
        email: approver.email,
        name: approver.name,
        badge: 'Admin/Finance Approval',
        subject: `Approval Needed: ${row.reference} — ${row.title}`,
        title: `${row.type} request awaiting Admin/Finance approval`,
        intro: `${input.actorName} approved ${row.requester_name}'s request. Please confirm or reject.`,
        dashboardLink: `/requests/${row.id}`,
        details: [
          { label: 'Reference', value: row.reference },
          { label: 'Requester', value: row.requester_name },
          { label: 'Title', value: row.title },
          ...(row.amount_naira !== null
            ? [{ label: 'Amount', value: `₦${row.amount_naira.toLocaleString()}` }]
            : []),
        ],
        buttons: [
          {
            label: 'Approve Request',
            url: buildEmailConfirmUrl({
              action: 'request_decision',
              entityId: row.id,
              actorUserId: approver.id,
              decision: 'Approved',
            }),
          },
          {
            label: 'Reject Request',
            variant: 'secondary',
            url: buildEmailConfirmUrl({
              action: 'request_decision',
              entityId: row.id,
              actorUserId: approver.id,
              decision: 'Rejected',
            }),
          },
        ],
        template: 'office-request-approval',
        entityType: 'office_request',
        entityId: row.id,
        enableReplyConfirmation: true,
      });
    }
  }

  return { nextStatus, reference: row.reference };
}
