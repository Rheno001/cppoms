import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  resetPasswordSchema,
} from '@cppoms/shared';
import { query, withTransaction } from '../../db/database.js';
import { authenticateJwt, mapUserRow, type UserRow } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { generateId } from '../../utils/helpers.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt.js';
import { sendEmail } from '../../services/email/sendlib.js';
import { renderEmailLayout } from '../../services/email/templates.js';
import { getFrontendUrl } from '../../services/notifications/dispatcher.js';

export const authRouter = Router();

async function issueTokenPair(user: ReturnType<typeof mapUserRow>) {
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  const jti = generateId('rt');
  const refreshToken = signRefreshToken(user.id, jti);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await query(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [jti, user.id, tokenHash, expiresAt]
  );

  return { accessToken, refreshToken };
}

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  const { role, email, password, userId } = req.body as {
    role?: string;
    email?: string;
    password?: string;
    userId?: string;
  };

  let row: UserRow | undefined;

  if (email && password) {
    const result = await query<UserRow>('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [
      email,
    ]);
    row = result.rows[0];
    if (!row || !row.password_hash) {
      throw new HttpError(401, 'Invalid email or password');
    }
    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password');
    }
  } else {
    if (process.env.ALLOW_DEMO_LOGIN !== 'true') {
      throw new HttpError(400, 'Email and password are required');
    }
    if (userId) {
      const result = await query<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
      row = result.rows[0];
    } else if (role) {
      const result = await query<UserRow>('SELECT * FROM users WHERE role = $1 LIMIT 1', [role]);
      row = result.rows[0];
    }
  }

  if (!row) {
    throw new HttpError(404, 'Matching user not found');
  }
  if (row.status !== 'Active') {
    throw new HttpError(403, 'User account is inactive');
  }

  await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [row.id]);
  const user = mapUserRow(row);
  const { accessToken, refreshToken } = await issueTokenPair(user);

  res.json({
    user,
    accessToken,
    refreshToken,
    token: accessToken,
  });
});

authRouter.post('/refresh', validateBody(refreshTokenSchema), async (req, res) => {
  const { refreshToken } = req.body as { refreshToken: string };

  let decoded: ReturnType<typeof verifyRefreshToken>;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new HttpError(401, 'Invalid or expired refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await query<{
    id: string;
    user_id: string;
    revoked_at: string | null;
    expires_at: string;
  }>('SELECT id, user_id, revoked_at, expires_at FROM refresh_tokens WHERE token_hash = $1', [
    tokenHash,
  ]);
  const tokenRow = stored.rows[0];

  if (!tokenRow || tokenRow.revoked_at || new Date(tokenRow.expires_at) < new Date()) {
    throw new HttpError(401, 'Refresh token is revoked or expired');
  }

  const userRes = await query<UserRow>('SELECT * FROM users WHERE id = $1', [decoded.sub]);
  const userRow = userRes.rows[0];
  if (!userRow || userRow.status !== 'Active') {
    throw new HttpError(401, 'User account is inactive or missing');
  }

  await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1', [tokenRow.id]);
  const user = mapUserRow(userRow);
  const pair = await issueTokenPair(user);

  res.json({
    user,
    ...pair,
  });
});

authRouter.post('/logout', async (req, res) => {
  const refreshToken = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
  if (refreshToken) {
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [
      hashToken(refreshToken),
    ]);
  }
  res.json({ ok: true });
});

authRouter.get('/me', authenticateJwt, (req, res) => {
  res.json({ user: req.currentUser });
});

authRouter.post(
  '/change-password',
  authenticateJwt,
  validateBody(changePasswordSchema),
  async (req, res) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    const userRes = await query<UserRow>('SELECT * FROM users WHERE id = $1', [req.currentUser.id]);
    const row = userRes.rows[0];
    if (!row || !row.password_hash) {
      throw new HttpError(404, 'User not found');
    }

    const valid = await bcrypt.compare(currentPassword, row.password_hash);
    if (!valid) {
      throw new HttpError(400, 'Current password is incorrect');
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await withTransaction(async (client) => {
      await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, row.id]);
      await client.query(
        'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
        [row.id]
      );
    });

    res.json({ ok: true, message: 'Password updated successfully' });
  }
);

authRouter.post('/forgot-password', validateBody(forgotPasswordSchema), async (req, res) => {
  const { email } = req.body as { email: string };
  const userRes = await query<UserRow>('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [
    email,
  ]);
  const row = userRes.rows[0];

  if (row) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    await query(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [generateId('prt'), row.id, tokenHash, expiresAt]
    );

    const resetUrl = `${getFrontendUrl()}/reset-password?token=${rawToken}`;
    const html = renderEmailLayout({
      badge: 'Security',
      title: 'Reset Your CPPOMS Password',
      greeting: `Hello ${row.name},`,
      intro:
        'We received a request to reset your CPPOMS password. Click the button below within 1 hour to set a new password.',
      buttons: [{ label: 'Reset Password', url: resetUrl }],
      footerNote: 'If you did not request this reset, you can safely ignore this email.',
    });

    await sendEmail({
      to: row.email,
      toName: row.name,
      subject: 'CPPOMS Password Reset Request',
      html,
      text: `Reset your CPPOMS password: ${resetUrl}`,
      template: 'password-reset',
      entityType: 'user',
      entityId: row.id,
    });
  }

  res.json({
    ok: true,
    message: 'If an account matches that email, a password reset link has been sent.',
  });
});

authRouter.post('/reset-password', validateBody(resetPasswordSchema), async (req, res) => {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  const tokenHash = hashToken(token);

  const resToken = await query<{
    id: string;
    user_id: string;
    expires_at: string;
    used_at: string | null;
  }>(
    'SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = $1',
    [tokenHash]
  );
  const prt = resToken.rows[0];
  if (!prt || prt.used_at || new Date(prt.expires_at) < new Date()) {
    throw new HttpError(400, 'Reset token is invalid or expired');
  }

  const nextHash = await bcrypt.hash(newPassword, 10);
  await withTransaction(async (client) => {
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      nextHash,
      prt.user_id,
    ]);
    await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [prt.id]);
    await client.query(
      'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
      [prt.user_id]
    );
  });

  res.json({ ok: true, message: 'Password has been reset' });
});
