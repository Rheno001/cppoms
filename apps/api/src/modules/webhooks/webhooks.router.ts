import { Router } from 'express';
import { inboundReplyWebhookSchema } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { parseAndVerifyReplyToAddress, verifyEmailActionToken } from '../../utils/jwt.js';
import { renderActionConfirmationPage } from '../../services/email/templates.js';
import { findUserById, getFrontendUrl } from '../../services/notifications/dispatcher.js';
import {
  executeLeaveDecision,
  executeOfficeRequestDecision,
  executeTripLegStatusUpdate,
} from '../../services/notifications/actions.js';

export const webhooksRouter = Router();

/**
 * One-click signed confirmation links embedded in SendLib emails
 * GET /api/actions/email/confirm?token=...
 */
webhooksRouter.get('/actions/email/confirm', async (req, res) => {
  const token = String(req.query.token ?? '');
  const frontendUrl = getFrontendUrl();

  try {
    const payload = verifyEmailActionToken(token);
    const actor = await findUserById(payload.actorUserId);
    const actorName = actor?.name ?? 'Staff Member';

    if (payload.action === 'trip_leg_confirm') {
      if (!payload.subEntityId) throw new Error('Missing leg ID in token');
      const status =
        payload.decision === 'In Progress' || payload.decision === 'Completed'
          ? payload.decision
          : 'Acknowledged';
      const result = await executeTripLegStatusUpdate({
        tripId: payload.entityId,
        legId: payload.subEntityId,
        status,
        actorName,
        actorUserId: actor?.id,
      });
      res.status(200).send(
        renderActionConfirmationPage({
          success: true,
          title: `Trip ${result.tripReference} — ${status}`,
          message: `Thank you, ${actorName}. Your confirmation has been recorded and the trip requester has been notified via email and dashboard.`,
          appUrl: `${frontendUrl}/transport/trips/${payload.entityId}`,
        })
      );
      return;
    }

    if (payload.action === 'leave_decision') {
      const decision = payload.decision === 'Rejected' ? 'Rejected' : 'Approved';
      const result = await executeLeaveDecision({
        leaveRequestId: payload.entityId,
        decision,
        comment: 'Confirmed via email action button',
        actorName,
        actorUserId: actor?.id,
      });
      res.status(200).send(
        renderActionConfirmationPage({
          success: true,
          title: `Leave Request ${result.nextStatus}`,
          message: `Thank you, ${actorName}. The leave decision (${decision}) has been saved and the employee has been notified.`,
          appUrl: `${frontendUrl}/leave/approvals`,
        })
      );
      return;
    }

    if (payload.action === 'request_decision') {
      const decision = payload.decision === 'Rejected' ? 'Rejected' : 'Approved';
      const result = await executeOfficeRequestDecision({
        requestId: payload.entityId,
        decision,
        comment: 'Confirmed via email action button',
        actorName,
      });
      res.status(200).send(
        renderActionConfirmationPage({
          success: true,
          title: `Request ${result.reference} — ${result.nextStatus}`,
          message: `Thank you, ${actorName}. Your decision has been recorded and the requester has been notified.`,
          appUrl: `${frontendUrl}/requests/${payload.entityId}`,
        })
      );
      return;
    }

    throw new Error('Unsupported action type');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid or expired confirmation link';
    res.status(400).send(
      renderActionConfirmationPage({
        success: false,
        title: 'Unable to Confirm Action',
        message,
        appUrl: frontendUrl,
      })
    );
  }
});

/**
 * SendLib delivery & bounce lifecycle webhook
 * POST /api/webhooks/sendlib
 */
webhooksRouter.post('/webhooks/sendlib', async (req, res) => {
  const expectedSecret = process.env.SENDLIB_WEBHOOK_SECRET;
  const providedSecret = req.header('x-sendlib-signature') || req.header('x-webhook-secret');
  if (expectedSecret && providedSecret && providedSecret !== expectedSecret) {
    res.status(401).json({ error: 'Unauthorized', message: 'Invalid SendLib webhook secret' });
    return;
  }

  const event = req.body as {
    type?: string;
    event?: string;
    message_id?: string;
  };
  const eventType = event.type ?? event.event;
  const messageId = event.message_id;

  if (messageId && eventType) {
    await query(
      'UPDATE email_logs SET status = $1, updated_at = NOW() WHERE sendlib_message_id = $2',
      [eventType, messageId]
    );
  }

  res.status(200).json({ received: true });
});

/**
 * Inbound email reply webhook (e.g., Cloudflare Email Routing Worker / Postmark / Mailgun)
 * POST /api/webhooks/inbound-reply
 */
webhooksRouter.post(
  '/webhooks/inbound-reply',
  validateBody(inboundReplyWebhookSchema),
  async (req, res) => {
    const expectedSecret = process.env.INBOUND_WEBHOOK_SECRET;
    const providedSecret = req.header('x-inbound-secret');
    if (expectedSecret && providedSecret !== expectedSecret) {
      res.status(401).json({ error: 'Unauthorized', message: 'Invalid inbound webhook secret' });
      return;
    }

    const { from, to, text } = req.body as {
      from: string;
      to: string;
      subject?: string;
      text: string;
    };

    const parsed = parseAndVerifyReplyToAddress(to);
    if (!parsed) {
      res.status(400).json({ error: 'BadRequest', message: 'Invalid or tampered reply-to address' });
      return;
    }

    const senderEmailMatch = from.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const senderEmail = senderEmailMatch ? senderEmailMatch[0] : from.trim();
    const userRes = await query<{ id: string; name: string }>(
      'SELECT id, name FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [senderEmail]
    );
    const actor = userRes.rows[0];
    const actorName = actor?.name ?? senderEmail;

    const normalized = text.trim().toLowerCase();
    const isReject = /\b(reject|decline|no|cancel)\b/.test(normalized);

    if (parsed.entityType === 'trip') {
      const legsRes = await query<{ id: string }>(
        "SELECT id FROM trip_legs WHERE trip_id = $1 AND status != 'Completed' ORDER BY date_time ASC LIMIT 1",
        [parsed.entityId]
      );
      const leg = legsRes.rows[0];
      if (!leg) {
        res.status(404).json({ error: 'NotFound', message: 'No pending leg found for this trip' });
        return;
      }
      const nextStatus = /\b(complete|completed|done|finished)\b/.test(normalized)
        ? 'Completed'
        : /\b(start|started|on the way)\b/.test(normalized)
          ? 'In Progress'
          : 'Acknowledged';
      const result = await executeTripLegStatusUpdate({
        tripId: parsed.entityId,
        legId: leg.id,
        status: nextStatus,
        actorName,
        actorUserId: actor?.id,
      });
      res.json({ ok: true, entityType: 'trip', ...result });
      return;
    }

    if (parsed.entityType === 'leave_request') {
      const result = await executeLeaveDecision({
        leaveRequestId: parsed.entityId,
        decision: isReject ? 'Rejected' : 'Approved',
        comment: `Email reply: ${text.trim().slice(0, 200)}`,
        actorName,
        actorUserId: actor?.id,
      });
      res.json({ ok: true, entityType: 'leave_request', ...result });
      return;
    }

    if (parsed.entityType === 'office_request') {
      const result = await executeOfficeRequestDecision({
        requestId: parsed.entityId,
        decision: isReject ? 'Rejected' : 'Approved',
        comment: `Email reply: ${text.trim().slice(0, 200)}`,
        actorName,
      });
      res.json({ ok: true, entityType: 'office_request', ...result });
      return;
    }

    res.status(400).json({ error: 'BadRequest', message: 'Unsupported reply entity type' });
  }
);
