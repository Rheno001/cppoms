import { Router } from 'express';
import type { NotificationChannel, NotificationItem } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';

export const notificationsRouter = Router();

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  channel: NotificationChannel;
  created_at: string;
  read: boolean;
  link: string | null;
  user_id: string | null;
}

function mapNotification(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    channel: row.channel,
    createdAt: row.created_at,
    read: Boolean(row.read),
    ...(row.link ? { link: row.link } : {}),
  };
}

notificationsRouter.get('/', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, unreadRes, result] = await Promise.all([
    query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id IS NULL OR user_id = $1',
      [req.currentUser.id]
    ),
    query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM notifications WHERE (user_id IS NULL OR user_id = $1) AND read = FALSE',
      [req.currentUser.id]
    ),
    query<NotificationRow>(
      'SELECT * FROM notifications WHERE user_id IS NULL OR user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [req.currentUser.id, limit, offset]
    ),
  ]);
  const total = Number(countRes.rows[0].count);
  const unreadCount = Number(unreadRes.rows[0].count);
  res.json({
    items: result.rows.map(mapNotification),
    unreadCount,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

notificationsRouter.patch('/:id/read', async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<NotificationRow>('SELECT * FROM notifications WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Notification not found');

  await query('UPDATE notifications SET read = TRUE WHERE id = $1', [row.id]);
  const updated = await query<NotificationRow>('SELECT * FROM notifications WHERE id = $1', [
    row.id,
  ]);
  res.json({ item: mapNotification(updated.rows[0]) });
});

notificationsRouter.post('/read-all', async (req, res) => {
  await query('UPDATE notifications SET read = TRUE WHERE user_id IS NULL OR user_id = $1', [
    req.currentUser.id,
  ]);
  res.json({ ok: true });
});
