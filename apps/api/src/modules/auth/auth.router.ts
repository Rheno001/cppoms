import { Router } from 'express';
import { loginSchema } from '@cppoms/shared';
import { query } from '../../db/database.js';
import { mapUserRow, type UserRow } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';

export const authRouter = Router();

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  const { role, email, userId } = req.body as {
    role?: string;
    email?: string;
    userId?: string;
  };

  let row: UserRow | undefined;
  if (userId) {
    const result = await query<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    row = result.rows[0];
  } else if (email) {
    const result = await query<UserRow>('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [
      email,
    ]);
    row = result.rows[0];
  } else if (role) {
    const result = await query<UserRow>('SELECT * FROM users WHERE role = $1 LIMIT 1', [role]);
    row = result.rows[0];
  }

  if (!row) {
    throw new HttpError(404, 'Matching user not found');
  }

  const user = mapUserRow(row);
  res.json({
    user,
    token: user.id,
  });
});

authRouter.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  res.json({ user: req.currentUser });
});
