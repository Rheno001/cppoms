import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '@cppoms/shared';
import { query } from '../db/database.js';
import { verifyAccessToken } from '../utils/jwt.js';

declare global {
  namespace Express {
    interface Request {
      currentUser: User;
    }
  }
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  department: string;
  unit: User['unit'];
  line_manager_id: string | null;
  status: User['status'];
  password_hash?: string;
}

export function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    department: row.department,
    unit: row.unit,
    ...(row.line_manager_id ? { lineManagerId: row.line_manager_id } : {}),
    status: row.status,
  };
}

export async function authenticateJwt(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.header('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  if (bearerToken) {
    try {
      const payload = verifyAccessToken(bearerToken);
      const userRes = await query<UserRow>('SELECT * FROM users WHERE id = $1', [payload.sub]);
      const row = userRes.rows[0];
      if (!row || row.status !== 'Active') {
        res.status(401).json({ error: 'Unauthorized', message: 'User account is inactive or missing' });
        return;
      }
      req.currentUser = mapUserRow(row);
      next();
      return;
    } catch {
      res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired access token' });
      return;
    }
  }

  // Optional demo header fallback ONLY when ALLOW_DEMO_LOGIN=true
  if (process.env.ALLOW_DEMO_LOGIN === 'true') {
    const userIdHeader = req.header('x-user-id');
    const roleHeader = req.header('x-demo-role');
    let row: UserRow | undefined;

    if (userIdHeader) {
      const r = await query<UserRow>('SELECT * FROM users WHERE id = $1', [userIdHeader]);
      row = r.rows[0];
    } else if (roleHeader) {
      const r = await query<UserRow>('SELECT * FROM users WHERE role = $1 LIMIT 1', [roleHeader]);
      row = r.rows[0];
    }

    if (row && row.status === 'Active') {
      req.currentUser = mapUserRow(row);
      next();
      return;
    }
  }

  res.status(401).json({
    error: 'Unauthorized',
    message: 'Missing or invalid Authorization Bearer token',
  });
}

export function requireRoles(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!roles.includes(req.currentUser.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Role '${req.currentUser.role}' is not permitted to perform this action`,
      });
      return;
    }
    next();
  };
}
