import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { newDb } from 'pg-mem';
import { setPool } from '../src/db/database.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedIfEmpty } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import {
  buildReplyToAddress,
  parseAndVerifyReplyToAddress,
  signEmailActionToken,
  verifyEmailActionToken,
} from '../src/utils/jwt.js';
import { buildPaginationMeta, parsePagination } from '../src/utils/pagination.js';
import { renderEmailLayout } from '../src/services/email/templates.js';

process.env.ALLOW_DEMO_LOGIN = 'false';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters-long';
process.env.EMAIL_ACTION_SECRET = 'test-email-action-secret-at-least-32-chars';
process.env.INBOUND_WEBHOOK_SECRET = 'test-inbound-secret';
process.env.SENDLIB_WEBHOOK_SECRET = 'test-sendlib-secret';

let server: http.Server;
let baseUrl = '';
let adminToken = '';
let adminRefreshToken = '';
let staffToken = '';
let driverToken = '';
let lmToken = '';
let hrToken = '';

interface Envelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string; issues?: unknown[] };
  timestamp: string;
}

async function api<T = unknown>(
  path: string,
  options?: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> }
): Promise<{ status: number; json: Envelope<T>; raw: string }> {
  const headers: Record<string, string> = {
    ...(options?.headers ?? {}),
  };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const raw = await res.text();
  let json = {} as Envelope<T>;
  try {
    json = JSON.parse(raw) as Envelope<T>;
  } catch {
    // non-JSON (HTML/CSV)
  }
  return { status: res.status, json, raw };
}

before(async () => {
  const mem = newDb();
  const { Pool } = mem.adapters.createPg();
  const pool = new Pool();
  setPool(pool as unknown as Parameters<typeof setPool>[0]);

  await runMigrations();
  await seedIfEmpty();

  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Unit helpers', () => {
  it('parses pagination bounds and computes metadata', () => {
    const p1 = parsePagination({ page: '2', limit: '15' });
    assert.deepEqual(p1, { page: 2, limit: 15, offset: 15 });

    const pMax = parsePagination({ page: '-5', limit: '999' });
    assert.deepEqual(pMax, { page: 1, limit: 100, offset: 0 });

    const meta = buildPaginationMeta(45, 2, 20);
    assert.deepEqual(meta, {
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
      hasNext: true,
      hasPrev: true,
    });
  });

  it('signs and verifies email reply-to HMAC and rejects tampering', () => {
    const replyTo = buildReplyToAddress('trip', '550e8400-e29b-41d4-a716-446655440000');
    const parsed = parseAndVerifyReplyToAddress(replyTo);
    assert.deepEqual(parsed, {
      entityType: 'trip',
      entityId: '550e8400-e29b-41d4-a716-446655440000',
    });

    const tampered = replyTo.replace('trip.', 'leave_request.');
    assert.equal(parseAndVerifyReplyToAddress(tampered), null);
  });

  it('renders branded HTML emails with frontend theme colors and escaped content', () => {
    const html = renderEmailLayout({
      badge: 'Trip',
      title: 'Test <script>alert(1)</script>',
      intro: 'Hello driver',
      buttons: [{ label: 'Acknowledge', url: 'https://example.com/confirm' }],
    });
    assert(html.includes('#84BD5A'));
    assert(html.includes('#f4f6f8'));
    assert(!html.includes('<script>alert(1)</script>'));
    assert(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  });
});

describe('JWT Auth & RBAC', () => {
  it('returns structured health check envelope', async () => {
    const res = await api<{ status: string; service: string }>('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.status, 'ok');
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const res = await api('/api/dashboard');
    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
    assert.equal(res.json.error?.code, 'Unauthorized');
  });

  it('logs in seeded users with email + password and issues JWT pair', async () => {
    const loginAdmin = await api<{ accessToken: string; refreshToken: string; user: { role: string } }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: { email: 'tunde.adeyemi@cpp-abuja.ng', password: 'Password123!' },
      }
    );
    assert.equal(loginAdmin.status, 200);
    assert.equal(loginAdmin.json.success, true);
    adminToken = loginAdmin.json.data!.accessToken;
    adminRefreshToken = loginAdmin.json.data!.refreshToken;
    assert.equal(loginAdmin.json.data!.user.role, 'Admin/Facilities');

    const loginStaff = await api<{ accessToken: string }>('/api/auth/login', {
      method: 'POST',
      body: { email: 'kelechi.eze@cpp-abuja.ng', password: 'Password123!' },
    });
    staffToken = loginStaff.json.data!.accessToken;

    const loginDriver = await api<{ accessToken: string }>('/api/auth/login', {
      method: 'POST',
      body: { email: 'musa.ibrahim@cpp-abuja.ng', password: 'Password123!' },
    });
    driverToken = loginDriver.json.data!.accessToken;

    const loginLm = await api<{ accessToken: string }>('/api/auth/login', {
      method: 'POST',
      body: { email: 'sadiq.abdullahi@cpp-abuja.ng', password: 'Password123!' },
    });
    lmToken = loginLm.json.data!.accessToken;

    const loginHr = await api<{ accessToken: string }>('/api/auth/login', {
      method: 'POST',
      body: { email: 'funke.akindele@cpp-abuja.ng', password: 'Password123!' },
    });
    hrToken = loginHr.json.data!.accessToken;
  });

  it('rejects wrong password with 401 and refreshes valid refreshToken', async () => {
    const bad = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'tunde.adeyemi@cpp-abuja.ng', password: 'wrong-password' },
    });
    assert.equal(bad.status, 401);
    assert.equal(bad.json.success, false);

    const refreshed = await api<{ accessToken: string; refreshToken: string }>('/api/auth/refresh', {
      method: 'POST',
      body: { refreshToken: adminRefreshToken },
    });
    assert.equal(refreshed.status, 200);
    assert(refreshed.json.data!.accessToken);
    adminToken = refreshed.json.data!.accessToken;
    adminRefreshToken = refreshed.json.data!.refreshToken;
  });

  it('enforces RBAC (403 Forbidden when Staff tries to create user)', async () => {
    const res = await api('/api/users', {
      method: 'POST',
      token: staffToken,
      body: {
        name: 'Blocked User',
        email: 'blocked@cpp-abuja.ng',
        phone: '+234 800 000 0000',
        role: 'Staff',
        department: 'Ops',
        unit: 'CPP',
      },
    });
    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
    assert.equal(res.json.error?.code, 'Forbidden');
  });
});

describe('Pagination, UUIDs, Workflows & Email Confirmations', () => {
  it('returns paginated list responses with metadata', async () => {
    const res = await api<{
      items: unknown[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>('/api/inventory/items?page=1&limit=2', { token: adminToken });

    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data!.items.length, 2);
    assert.equal(res.json.data!.pagination.page, 1);
    assert.equal(res.json.data!.pagination.limit, 2);
    assert.equal(res.json.data!.pagination.total, 6);
    assert.equal(res.json.data!.pagination.totalPages, 3);
  });

  it('creates trip with UUID, notifies driver, and confirms via one-click email token', async () => {
    const created = await api<{
      item: { id: string; legs: Array<{ id: string }> };
      warnings: string[];
    }>('/api/trips', {
      method: 'POST',
      token: adminToken,
      body: {
        travellerName: 'Chief Okonkwo',
        travellerTitle: 'Board Member',
        purpose: 'Airport Pickup & Summit',
        legs: [
          {
            pickup: 'Nnamdi Azikiwe Airport',
            dropoff: 'CPP Office, Wuse II',
            dateTime: '2026-12-30T09:00',
            driverId: 'drv-1',
            vehicleId: 'veh-1',
          },
        ],
      },
    });
    assert.equal(created.status, 201);
    const tripId = created.json.data!.item.id;
    const legId = created.json.data!.item.legs[0].id;
    assert.match(tripId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    // Driver confirms via one-click signed email link
    const actionToken = signEmailActionToken({
      action: 'trip_leg_confirm',
      entityId: tripId,
      subEntityId: legId,
      actorUserId: 'usr-4',
      decision: 'Acknowledged',
    });
    const decoded = verifyEmailActionToken(actionToken);
    assert.equal(decoded.entityId, tripId);

    const confirmRes = await api(`/api/actions/email/confirm?token=${encodeURIComponent(actionToken)}`);
    assert.equal(confirmRes.status, 200);
    assert(confirmRes.raw.includes('Acknowledged'));

    // Check trip is now In Progress & leg Acknowledged
    const detail = await api<{ item: { status: string; legs: Array<{ status: string }> } }>(
      `/api/trips/${tripId}`,
      { token: adminToken }
    );
    assert.equal(detail.json.data!.item.status, 'In Progress');
    assert.equal(detail.json.data!.item.legs[0].status, 'Acknowledged');

    // Check email_logs recorded both emails (driver assignment + creator confirmation)
    const logs = await api<{ items: Array<{ template: string }> }>('/api/email-logs', {
      token: adminToken,
    });
    assert.equal(logs.status, 200);
    assert(logs.json.data!.items.some((l) => l.template === 'trip-driver-assigned'));
    assert(logs.json.data!.items.some((l) => l.template === 'trip-leg-confirmed'));
  });

  it('processes inbound email reply webhook with valid HMAC', async () => {
    const replyTo = buildReplyToAddress('trip', 'trp-1');
    const res = await api<{ ok: boolean; entityType: string }>('/api/webhooks/inbound-reply', {
      method: 'POST',
      headers: { 'x-inbound-secret': 'test-inbound-secret' },
      body: {
        from: 'musa.ibrahim@cpp-abuja.ng',
        to: replyTo,
        subject: 'Re: Trip TRP-2026-041',
        text: 'Completed the dropoff.',
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.data!.ok, true);
    assert.equal(res.json.data!.entityType, 'trip');
  });

  it('runs full 2-stage leave approval and deducts leave balance', async () => {
    const applied = await api<{ item: { id: string; status: string } }>('/api/leave/requests', {
      method: 'POST',
      token: staffToken,
      body: {
        type: 'Annual Leave',
        startDate: '2027-02-02',
        endDate: '2027-02-03',
        workingDays: 2,
        reason: 'Family event',
      },
    });
    assert.equal(applied.status, 201);
    const lvId = applied.json.data!.item.id;

    const lmRes = await api<{ item: { status: string } }>(`/api/leave/requests/${lvId}/decision`, {
      method: 'POST',
      token: lmToken,
      body: { decision: 'Approved', comment: 'Approved by LM' },
    });
    assert.equal(lmRes.status, 200);
    assert.equal(lmRes.json.data!.item.status, 'Pending HR');

    const hrRes = await api<{ item: { status: string } }>(`/api/leave/requests/${lvId}/decision`, {
      method: 'POST',
      token: hrToken,
      body: { decision: 'Approved', comment: 'Approved by HR' },
    });
    assert.equal(hrRes.status, 200);
    assert.equal(hrRes.json.data!.item.status, 'Approved');

    const bal = await api<{ items: Array<{ leaveType: string; remaining: number }> }>(
      '/api/leave/balances',
      { token: staffToken }
    );
    const annual = bal.json.data!.items.find((b) => b.leaveType === 'Annual Leave');
    assert.equal(annual?.remaining, 12);
  });

  it('updates stock atomically and exports CSV report without wrapping CSV in JSON', async () => {
    const mov = await api<{ item: { quantity: number } }>('/api/inventory/items/inv-1/movements', {
      method: 'POST',
      token: adminToken,
      body: { type: 'Usage', quantity: 2, note: 'Test deduction' },
    });
    assert.equal(mov.status, 201);
    assert.equal(mov.json.data!.item.quantity, 10);

    const csv = await api('/api/reports/export?format=csv', { token: adminToken });
    assert.equal(csv.status, 200);
    assert(csv.raw.startsWith('Reference,Type,Title'));
  });
});
