import bcrypt from 'bcryptjs';
import { Router } from 'express';
import {
  addHolidaySchema,
  createUserSchema,
  updateSettingsSchema,
  updateUserSchema,
} from '@cppoms/shared';
import type { SystemSettings, User } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { mapUserRow, requireRoles, type UserRow } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { generateId } from '../../utils/helpers.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { getFrontendUrl, notifyUserWithEmail } from '../../services/notifications/dispatcher.js';

export const adminRouter = Router();

adminRouter.get('/users', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, result] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM users'),
    query<UserRow>('SELECT * FROM users ORDER BY name ASC LIMIT $1 OFFSET $2', [limit, offset]),
  ]);
  const total = Number(countRes.rows[0].count);
  res.json({
    items: result.rows.map(mapUserRow),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

adminRouter.post(
  '/users',
  requireRoles('Super Admin (IT)', 'Admin/Facilities', 'HR'),
  validateBody(createUserSchema),
  async (req, res) => {
    const input = req.body as Omit<User, 'id'>;
    const id = generateId('usr');

    const existing = await query<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
      [input.email]
    );
    if (existing.rows.length > 0) {
      throw new HttpError(409, 'A user with this email already exists');
    }

    const tempPassword = 'Password123!';
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    await query(
      `INSERT INTO users (id, name, email, phone, role, department, unit, line_manager_id, status, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        input.name,
        input.email,
        input.phone,
        input.role,
        input.department,
        input.unit,
        input.lineManagerId ?? null,
        input.status,
        passwordHash,
      ]
    );

    await notifyUserWithEmail({
      userId: id,
      email: input.email,
      name: input.name,
      badge: 'Welcome',
      subject: 'Welcome to CPPOMS — Your Account is Ready',
      title: 'Your CPP Abuja Office Operations account has been created',
      intro: `An account has been created for you as ${input.role} (${input.unit}). Sign in with your email and temporary password, then change your password.`,
      dashboardLink: '/login',
      details: [
        { label: 'Email', value: input.email },
        { label: 'Role', value: input.role },
        { label: 'Unit', value: input.unit },
        { label: 'Temporary Password', value: tempPassword },
      ],
      buttons: [{ label: 'Sign In to CPPOMS', url: `${getFrontendUrl()}/login` }],
      template: 'user-welcome',
      entityType: 'user',
      entityId: id,
    });

    const created = await query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
    res.status(201).json({ item: mapUserRow(created.rows[0]) });
  }
);

adminRouter.patch(
  '/users/:id',
  requireRoles('Super Admin (IT)', 'Admin/Facilities', 'HR'),
  validateBody(updateUserSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const existingRes = await query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
    const existingRow = existingRes.rows[0];
    if (!existingRow) {
      throw new HttpError(404, 'User not found');
    }

    const existing = mapUserRow(existingRow);
    const patch = req.body as Partial<User>;
    const updated: User = { ...existing, ...patch, id };

    await query(
      `UPDATE users
       SET name = $1, email = $2, phone = $3, role = $4, department = $5, unit = $6, line_manager_id = $7, status = $8
       WHERE id = $9`,
      [
        updated.name,
        updated.email,
        updated.phone,
        updated.role,
        updated.department,
        updated.unit,
        updated.lineManagerId ?? null,
        updated.status,
        id,
      ]
    );

    res.json({ item: updated });
  }
);

async function getSystemSettings(): Promise<SystemSettings> {
  const res = await query<{ value_json: string }>(
    "SELECT value_json FROM settings WHERE key = 'system'"
  );
  const row = res.rows[0];
  if (!row) {
    throw new HttpError(500, 'System settings not initialized');
  }
  return JSON.parse(row.value_json) as SystemSettings;
}

adminRouter.get('/settings', async (_req, res) => {
  res.json({ settings: await getSystemSettings() });
});

adminRouter.patch(
  '/settings',
  requireRoles('Super Admin (IT)', 'Admin/Facilities'),
  validateBody(updateSettingsSchema),
  async (req, res) => {
    const current = await getSystemSettings();
    const patch = req.body as Partial<SystemSettings>;
    const next: SystemSettings = {
      ...current,
      ...patch,
      notificationChannels: {
        ...current.notificationChannels,
        ...(patch.notificationChannels ?? {}),
      },
    };

    await query("UPDATE settings SET value_json = $1 WHERE key = 'system'", [JSON.stringify(next)]);
    res.json({ settings: next });
  }
);

adminRouter.post(
  '/settings/holidays',
  requireRoles('Super Admin (IT)', 'Admin/Facilities', 'HR'),
  validateBody(addHolidaySchema),
  async (req, res) => {
    const current = await getSystemSettings();
    const { name, date } = req.body as { name: string; date: string };
    const holiday = { id: generateId('hol'), name, date };
    const next: SystemSettings = {
      ...current,
      publicHolidays: [...current.publicHolidays, holiday],
    };
    await query("UPDATE settings SET value_json = $1 WHERE key = 'system'", [JSON.stringify(next)]);
    res.status(201).json({ item: holiday, settings: next });
  }
);

adminRouter.delete(
  '/settings/holidays/:id',
  requireRoles('Super Admin (IT)', 'Admin/Facilities', 'HR'),
  async (req, res) => {
    const current = await getSystemSettings();
    const next: SystemSettings = {
      ...current,
      publicHolidays: current.publicHolidays.filter((h) => h.id !== String(req.params.id)),
    };
    await query("UPDATE settings SET value_json = $1 WHERE key = 'system'", [JSON.stringify(next)]);
    res.json({ settings: next });
  }
);

adminRouter.get(
  '/email-logs',
  requireRoles('Super Admin (IT)', 'Admin/Facilities'),
  async (req, res) => {
    const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
    const [countRes, result] = await Promise.all([
      query<{ count: string }>('SELECT COUNT(*) AS count FROM email_logs'),
      query(
        'SELECT id, recipient_email, subject, template, sendlib_message_id, status, entity_type, entity_id, error_message, created_at, updated_at FROM email_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2',
        [limit, offset]
      ),
    ]);
    const total = Number(countRes.rows[0].count);
    res.json({
      items: result.rows,
      pagination: buildPaginationMeta(total, page, limit),
    });
  }
);
