import type { SystemSettings } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { logAction } from '../../middleware/responseHandler.js';
import { generateId } from '../../utils/helpers.js';

const SENDLIB_API_URL = 'https://api.sendlib.com/v1/transmissions';

export interface SendEmailInput {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  tags?: string[];
  replyTo?: string;
  entityType?: string;
  entityId?: string;
  idempotencyKey?: string;
}

async function isEmailEnabled(): Promise<boolean> {
  try {
    const res = await query<{ value_json: string }>(
      "SELECT value_json FROM settings WHERE key = 'system'"
    );
    const raw = res.rows[0]?.value_json;
    if (!raw) return true;
    const settings = JSON.parse(raw) as SystemSettings;
    return settings.notificationChannels?.emailEnabled ?? true;
  } catch {
    return true;
  }
}

export async function sendEmail(input: SendEmailInput): Promise<{
  logId: string;
  status: string;
  messageId?: string;
}> {
  const logId = generateId('eml');
  const idempotencyKey = input.idempotencyKey ?? logId;

  const enabled = await isEmailEnabled();
  if (!enabled) {
    await query(
      `INSERT INTO email_logs (id, recipient_email, subject, template, idempotency_key, status, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, 'skipped_disabled', $6, $7)`,
      [
        logId,
        input.to,
        input.subject,
        input.template,
        idempotencyKey,
        input.entityType ?? null,
        input.entityId ?? null,
      ]
    );
    return { logId, status: 'skipped_disabled' };
  }

  const apiKey = process.env.SENDLIB_API_KEY;
  if (!apiKey) {
    await query(
      `INSERT INTO email_logs (id, recipient_email, subject, template, idempotency_key, status, entity_type, entity_id, error_message)
       VALUES ($1, $2, $3, $4, $5, 'mocked_no_api_key', $6, $7, $8)`,
      [
        logId,
        input.to,
        input.subject,
        input.template,
        idempotencyKey,
        input.entityType ?? null,
        input.entityId ?? null,
        'SENDLIB_API_KEY not configured',
      ]
    );
    logAction('SendLib', `Mocked email (no API key): ${input.subject}`, {
      to: input.to,
      template: input.template,
    });
    return { logId, status: 'mocked_no_api_key' };
  }

  const from = process.env.EMAIL_FROM || 'CPPOMS <noreply@cpp-abuja.ng>';

  try {
    const response = await fetch(SENDLIB_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Idempotency-Key': idempotencyKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
        recipients: [
          {
            email: input.to,
            ...(input.toName ? { name: input.toName } : {}),
          },
        ],
        content: {
          subject: input.subject,
          text: input.text,
          html: input.html,
        },
        options: {
          mail_type: 'transactional',
          tags: input.tags ?? [input.template],
        },
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message_id?: string;
      message?: string;
    };

    if (!response.ok) {
      const errMsg = `SendLib HTTP ${response.status}: ${JSON.stringify(data)}`;
      await query(
        `INSERT INTO email_logs (id, recipient_email, subject, template, idempotency_key, status, entity_type, entity_id, error_message)
         VALUES ($1, $2, $3, $4, $5, 'failed', $6, $7, $8)`,
        [
          logId,
          input.to,
          input.subject,
          input.template,
          idempotencyKey,
          input.entityType ?? null,
          input.entityId ?? null,
          errMsg,
        ]
      );
      return { logId, status: 'failed' };
    }

    const messageId = data.message_id ?? data.id ?? null;
    await query(
      `INSERT INTO email_logs (id, recipient_email, subject, template, idempotency_key, sendlib_message_id, status, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6, 'submitted', $7, $8)`,
      [
        logId,
        input.to,
        input.subject,
        input.template,
        idempotencyKey,
        messageId,
        input.entityType ?? null,
        input.entityId ?? null,
      ]
    );

    logAction('SendLib', `Email submitted: ${input.subject}`, {
      to: input.to,
      template: input.template,
      messageId,
    });
    return { logId, status: 'submitted', ...(messageId ? { messageId } : {}) };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Network error calling SendLib';
    await query(
      `INSERT INTO email_logs (id, recipient_email, subject, template, idempotency_key, status, entity_type, entity_id, error_message)
       VALUES ($1, $2, $3, $4, $5, 'failed', $6, $7, $8)`,
      [
        logId,
        input.to,
        input.subject,
        input.template,
        idempotencyKey,
        input.entityType ?? null,
        input.entityId ?? null,
        errMsg,
      ]
    );
    return { logId, status: 'failed' };
  }
}
