import type { NotificationChannel, NotificationItem, Role } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { generateId } from '../../utils/helpers.js';
import { buildReplyToAddress, signEmailActionToken } from '../../utils/jwt.js';
import { sendEmail } from '../email/sendlib.js';
import { renderEmailLayout, type EmailCtaButton, type EmailDetailRow } from '../email/templates.js';

export function getAppBaseUrl(): string {
  return (process.env.APP_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');
}

export function getFrontendUrl(): string {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
}

export async function createDashboardNotification(input: {
  title: string;
  message: string;
  channel?: NotificationChannel;
  link?: string;
  userId?: string;
}): Promise<NotificationItem> {
  const item: NotificationItem = {
    id: generateId('not'),
    title: input.title,
    message: input.message,
    channel: input.channel ?? 'Email',
    createdAt: new Date().toISOString().slice(0, 16),
    read: false,
    link: input.link,
  };
  await query(
    `INSERT INTO notifications (id, title, message, channel, created_at, read, link, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      item.id,
      item.title,
      item.message,
      item.channel,
      item.createdAt,
      false,
      item.link ?? null,
      input.userId ?? null,
    ]
  );
  return item;
}

export async function findUsersByRoles(
  roles: Role[]
): Promise<Array<{ id: string; name: string; email: string; role: Role }>> {
  const res = await query<{ id: string; name: string; email: string; role: Role }>(
    "SELECT id, name, email, role FROM users WHERE status = 'Active' AND role = ANY($1::text[])",
    [roles]
  );
  return res.rows;
}

export async function findUserById(
  userId: string
): Promise<{ id: string; name: string; email: string; role: Role } | null> {
  const res = await query<{ id: string; name: string; email: string; role: Role }>(
    'SELECT id, name, email, role FROM users WHERE id = $1',
    [userId]
  );
  return res.rows[0] ?? null;
}

export async function notifyUserWithEmail(input: {
  userId?: string;
  email: string;
  name?: string;
  badge?: string;
  subject: string;
  title: string;
  intro: string;
  dashboardMessage?: string;
  dashboardLink?: string;
  details?: EmailDetailRow[];
  highlightBox?: string;
  buttons?: EmailCtaButton[];
  template: string;
  entityType?: string;
  entityId?: string;
  enableReplyConfirmation?: boolean;
}): Promise<void> {
  await createDashboardNotification({
    title: input.subject,
    message: input.dashboardMessage ?? input.intro,
    channel: 'Email',
    link: input.dashboardLink,
    userId: input.userId,
  });

  const html = renderEmailLayout({
    badge: input.badge,
    title: input.title,
    greeting: input.name ? `Hello ${input.name},` : undefined,
    intro: input.intro,
    details: input.details,
    highlightBox: input.highlightBox,
    buttons: input.buttons,
  });

  const replyTo =
    input.enableReplyConfirmation && input.entityType && input.entityId
      ? buildReplyToAddress(input.entityType, input.entityId)
      : undefined;

  await sendEmail({
    to: input.email,
    toName: input.name,
    subject: input.subject,
    html,
    text: `${input.title}\n\n${input.intro}`,
    template: input.template,
    replyTo,
    entityType: input.entityType,
    entityId: input.entityId,
  });
}

export function buildEmailConfirmUrl(payload: {
  action: 'trip_leg_confirm' | 'leave_decision' | 'request_decision';
  entityId: string;
  subEntityId?: string;
  actorUserId: string;
  decision: 'Acknowledged' | 'In Progress' | 'Completed' | 'Approved' | 'Rejected';
}): string {
  const token = signEmailActionToken(payload);
  return `${getAppBaseUrl()}/api/actions/email/confirm?token=${encodeURIComponent(token)}`;
}
