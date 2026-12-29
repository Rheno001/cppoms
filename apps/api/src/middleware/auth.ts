import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '@cppoms/shared';
import { query } from '../db/database.js';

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

export async function attachCurrentUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const userIdHeader = req.header('x-user-id');
  const roleHeader = req.header('x-demo-role');
  const authHeader = req.header('authorization');
  const bearerId = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  let row: UserRow | undefined;

  const targetUserId = userIdHeader || bearerId;
  if (targetUserId) {
    const res = await query<UserRow>('SELECT * FROM users WHERE id = $1', [targetUserId]);
    row = res.rows[0];
  }

  if (!row && roleHeader) {
    const res = await query<UserRow>('SELECT * FROM users WHERE role = $1 LIMIT 1', [roleHeader]);
    row = res.rows[0];
  }

  if (!row) {
    const adminRes = await query<UserRow>(
      "SELECT * FROM users WHERE role = 'Admin/Facilities' LIMIT 1"
    );
    row = adminRes.rows[0];
  }

  if (!row) {
    const anyRes = await query<UserRow>('SELECT * FROM users LIMIT 1');
    row = anyRes.rows[0];
  }

  if (!row) {
    next(new Error('No users available in database'));
    return;
  }

  req.currentUser = mapUserRow(row);
  next();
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
