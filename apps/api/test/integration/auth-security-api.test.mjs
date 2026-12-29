import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { API_ERROR_CODE, ApiErrorResponseSchema } from '@warehouse/shared';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');
process.env.DATABASE_URL = databaseUrl;
process.env.SESSION_SECRET = 'integration-test-only-secret';
const origin = 'http://localhost:5173';
process.env.CORS_ORIGIN = origin;

const { createApp } = await import('../../src/app.ts');
const { db } = await import('../../src/prisma/db.ts');
const { signSessionToken, SESSION_COOKIE_NAME } = await import('../../src/lib/crypto.ts');
const { API_JSON_BODY_LIMIT_BYTES, LOGIN_LIMIT } = await import('../../src/lib/security.constants.ts');

test('auth throttling, CSRF and live account roles are enforced at the HTTP boundary', async (t) => {
  const configuration = { NODE_ENV: process.env.NODE_ENV, SESSION_SECRET: process.env.SESSION_SECRET, JWT_SECRET: process.env.JWT_SECRET };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.SESSION_SECRET;
    delete process.env.JWT_SECRET;
    assert.throws(() => createApp(), /must be configured/);
  } finally {
    for (const [key, value] of Object.entries(configuration)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  const server = createApp().listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await db.close();
  });
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, method = 'GET', data, cookie, headers = {}) {
    return fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  }
  async function error(response, status, code) {
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(ApiErrorResponseSchema.parse(await response.json()).code, code);
  }

  const credentials = { email: 'admin@warehouse.local', password: 'Admin12345!' };
  const oversized = { ...credentials, padding: 'x'.repeat(API_JSON_BODY_LIMIT_BYTES) };
  await error(await request('/auth/login', 'POST', oversized), 413, API_ERROR_CODE.REQUEST_TOO_LARGE);
  await error(await request('/auth/login', 'POST', oversized, undefined, { Origin: 'https://foreign.example.test' }), 403, API_ERROR_CODE.CSRF_REJECTED);
  const malformed = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  await error(malformed, 400, API_ERROR_CODE.INVALID_JSON);
  await error(await request('/auth/login', 'POST', credentials, undefined, { Origin: 'https://foreign.example.test' }), 403, API_ERROR_CODE.CSRF_REJECTED);
  const login = await request('/auth/login', 'POST', credentials, undefined, { Origin: origin, 'Sec-Fetch-Site': 'same-origin' });
  assert.equal(login.status, 200);
  assert.equal(login.headers.get('cache-control'), 'no-store');
  assert.equal(login.headers.get('x-powered-by'), null);
  const adminCookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/auth/me', 'GET', undefined, adminCookie)).status, 200);
  await error(await request('/items', 'POST', oversized, adminCookie), 413, API_ERROR_CODE.REQUEST_TOO_LARGE);
  await error(await request('/auth/logout', 'POST', undefined, adminCookie, { Origin: 'https://foreign.example.test' }), 403, API_ERROR_CODE.CSRF_REJECTED);
  await error(await request('/locations', 'POST', {}, adminCookie, { 'Sec-Fetch-Site': 'cross-site' }), 403, API_ERROR_CODE.CSRF_REJECTED);
  assert.equal((await request('/auth/me', 'GET', undefined, adminCookie)).status, 200);

  const wrongKnown = await request('/auth/login', 'POST', { ...credentials, password: 'wrong-test-password' });
  assert.equal(wrongKnown.headers.get('set-cookie'), null);
  await error(wrongKnown, 401, API_ERROR_CODE.INVALID_CREDENTIALS);
  const unknown = { email: `unknown-${randomUUID()}@example.test`, password: 'wrong-test-password' };
  for (let i = 0; i < LOGIN_LIMIT.account.attempts; i++) {
    await error(await request('/auth/login', 'POST', unknown), 401, API_ERROR_CODE.INVALID_CREDENTIALS);
  }
  const limited = await request('/auth/login', 'POST', unknown);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(limited.headers.get('set-cookie'), null);
  await error(limited, 429, API_ERROR_CODE.LOGIN_RATE_LIMITED);

  const email = `staff-${randomUUID()}@example.test`;
  const created = await request('/users', 'POST', { email, name: 'Security fixture', password: 'StaffTest123!', role: 'staff' }, adminCookie);
  assert.equal(created.status, 201);
  const { user } = await created.json();
  const staffLogin = await request('/auth/login', 'POST', { email, password: 'StaffTest123!' });
  assert.equal(staffLogin.status, 200);
  const staffCookie = staffLogin.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/items', 'GET', undefined, staffCookie)).status, 200);
  await error(await request('/items/parent-options', 'GET', undefined, staffCookie), 403, API_ERROR_CODE.INSUFFICIENT_PERMISSIONS);
  await error(await request('/items/parent-options/page', 'GET', undefined, staffCookie), 403, API_ERROR_CODE.INSUFFICIENT_PERMISSIONS);
  await error(await request('/users', 'GET', undefined, staffCookie), 403, API_ERROR_CODE.INSUFFICIENT_PERMISSIONS);
  await error(await request('/items', 'POST', {}, staffCookie), 403, API_ERROR_CODE.INSUFFICIENT_PERMISSIONS);
  await error(await request('/locations', 'POST', {}, staffCookie), 403, API_ERROR_CODE.INSUFFICIENT_PERMISSIONS);
  const outdatedRoleCookie = `${SESSION_COOKIE_NAME}=${signSessionToken(user.id, 'admin')}`;
  await error(await request('/users', 'GET', undefined, outdatedRoleCookie), 403, API_ERROR_CODE.INSUFFICIENT_PERMISSIONS);
  const expiredCookie = `${SESSION_COOKIE_NAME}=${signSessionToken(user.id, 'staff', -1)}`;
  await error(await request('/auth/me', 'GET', undefined, expiredCookie), 401, API_ERROR_CODE.INVALID_SESSION);
  const logout = await request('/auth/logout', 'POST', undefined, adminCookie, { Origin: origin, 'Sec-Fetch-Site': 'same-origin' });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Expires=/i);
});
