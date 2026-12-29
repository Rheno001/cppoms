import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Role } from '@cppoms/shared';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

export interface EmailActionPayload {
  action: 'trip_leg_confirm' | 'leave_decision' | 'request_decision';
  entityId: string;
  subEntityId?: string;
  actorUserId: string;
  decision?: 'Acknowledged' | 'In Progress' | 'Completed' | 'Approved' | 'Rejected';
  type: 'email_action';
}

function getAccessSecret(): string {
  return process.env.JWT_ACCESS_SECRET || 'cppoms-dev-access-secret-change-in-production-2026';
}

function getRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET || 'cppoms-dev-refresh-secret-change-in-production-2026';
}

function getEmailActionSecret(): string {
  return process.env.EMAIL_ACTION_SECRET || 'cppoms-dev-email-action-secret-change-in-production-2026';
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, getAccessSecret(), { expiresIn: '15m' });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, getAccessSecret()) as AccessTokenPayload;
  if (decoded.type !== 'access') {
    throw new Error('Invalid access token type');
  }
  return decoded;
}

export function signRefreshToken(userId: string, jti: string): string {
  const payload: RefreshTokenPayload = { sub: userId, jti, type: 'refresh' };
  return jwt.sign(payload, getRefreshSecret(), { expiresIn: '7d' });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, getRefreshSecret()) as RefreshTokenPayload;
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid refresh token type');
  }
  return decoded;
}

export function signEmailActionToken(payload: Omit<EmailActionPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'email_action' }, getEmailActionSecret(), {
    expiresIn: '48h',
  });
}

export function verifyEmailActionToken(token: string): EmailActionPayload {
  const decoded = jwt.verify(token, getEmailActionSecret()) as EmailActionPayload;
  if (decoded.type !== 'email_action') {
    throw new Error('Invalid email action token');
  }
  return decoded;
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function buildReplyToAddress(entityType: string, entityId: string): string {
  const domain = process.env.EMAIL_REPLY_DOMAIN || 'inbound.cpp-abuja.ng';
  const payload = `${entityType}.${entityId}`;
  const sig = crypto
    .createHmac('sha256', getEmailActionSecret())
    .update(payload)
    .digest('hex')
    .slice(0, 16);
  return `reply+${payload}.${sig}@${domain}`;
}

export function parseAndVerifyReplyToAddress(
  toAddress: string
): { entityType: string; entityId: string } | null {
  const match = toAddress.match(/reply\+([a-z_]+)\.([a-zA-Z0-9_-]+)\.([a-f0-9]{16})@/i);
  if (!match) return null;
  const [, entityType, entityId, providedSig] = match;
  const expectedSig = crypto
    .createHmac('sha256', getEmailActionSecret())
    .update(`${entityType}.${entityId}`)
    .digest('hex')
    .slice(0, 16);

  const a = Buffer.from(providedSig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return { entityType, entityId };
}
