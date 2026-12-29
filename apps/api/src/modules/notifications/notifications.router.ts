import { Router } from 'express';
import type { NotificationChannel, NotificationItem } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { HttpError } from '../../middleware/errorHandler.js';

export const notificationsRouter = Router();

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  channel: NotificationChannel;
  created_at: string;
  read: boolean;
  link: string | null;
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

notificationsRouter.get('/', async (_req, res) => {
  const result = await query<NotificationRow>(
    'SELECT * FROM notifications ORDER BY created_at DESC'
  );
  const items = result.rows.map(mapNotification);
  const unreadCount = items.filter((n) => !n.read).length;
  res.json({ items, unreadCount });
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

notificationsRouter.post('/read-all', async (_req, res) => {
  await query('UPDATE notifications SET read = TRUE');
  res.json({ ok: true });
});
