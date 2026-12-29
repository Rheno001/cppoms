import crypto from 'node:crypto';
import type { NotificationChannel, NotificationItem } from '@cppoms/shared';
import { query } from '../db/database.js';

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function generateReference(prefix: 'TRP' | 'REQ'): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${year}-${suffix}`;
}

export function generateMeterToken(): string {
  const block = () => String(Math.floor(1000 + Math.random() * 9000));
  return `${block()}-${block()}-${block()}-${block()}-${block()}`;
}

export function calculateWorkingDays(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 1;
  }
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return Math.max(1, count);
}

export async function createNotification(input: {
  title: string;
  message: string;
  channel?: NotificationChannel;
  link?: string;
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
    `INSERT INTO notifications (id, title, message, channel, created_at, read, link)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [item.id, item.title, item.message, item.channel, item.createdAt, false, item.link ?? null]
  );
  return item;
}
