import assert from 'node:assert/strict';
import http from 'node:http';
import { closePool } from '../src/db/database.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedIfEmpty } from '../src/db/seed.js';
import { createApp } from '../src/app.js';

await runMigrations();
await seedIfEmpty();

const app = createApp();
const server = http.createServer(app);

await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
assert(address && typeof address === 'object');
const baseUrl = `http://127.0.0.1:${address.port}`;

async function req<T = unknown>(
  path: string,
  options?: { method?: string; body?: unknown; headers?: Record<string, string> }
): Promise<{ status: number; data: T; raw: string }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const raw = await res.text();
  let data: unknown = raw;
  try {
    data = JSON.parse(raw);
  } catch {
    // non-JSON (e.g. CSV)
  }
  return { status: res.status, data: data as T, raw };
}

try {
  const health = await req<{ status: string }>('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  const login = await req<{ user: { id: string; role: string } }>('/api/auth/login', {
    method: 'POST',
    body: { role: 'Staff' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.role, 'Staff');

  const dash = await req<{ kpis: { activeTrips: number; lowStockItems: number } }>('/api/dashboard');
  assert.equal(dash.status, 200);
  assert(dash.data.kpis.activeTrips >= 2);
  assert(dash.data.kpis.lowStockItems >= 1);

  const csvExport = await req<string>('/api/reports/export?format=csv');
  assert.equal(csvExport.status, 200);
  assert(csvExport.raw.includes('Reference,Type,Title'));

  console.log('ALL_POSTGRES_API_SMOKE_TESTS_PASSED');
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closePool();
}
