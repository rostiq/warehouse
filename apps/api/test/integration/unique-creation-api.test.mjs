import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { API_ERROR_CODE, ApiErrorResponseSchema } from '@warehouse/shared';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');
process.env.DATABASE_URL = databaseUrl;
process.env.SESSION_SECRET = 'integration-test-only-secret';

const { createApp } = await import('../../src/app.ts');
const { db } = await import('../../src/prisma/db.ts');

test('competing creates return one success and one domain conflict', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await db.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}/api`;
  let cookie = '';

  async function request(path, method = 'GET', body) {
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { response, json: await response.json() };
  }

  const login = await request('/auth/login', 'POST', { email: 'admin@warehouse.local', password: 'Admin12345!' });
  assert.equal(login.response.status, 200);
  cookie = login.response.headers.get('set-cookie').split(';')[0];
  const adminId = login.json.user.id;
  const suffix = randomUUID();
  const setupLocation = await request('/locations', 'POST', {
    code: `fixture-${suffix}`, name: 'Duplicate test fixture', type: 'warehouse',
  });
  assert.equal(setupLocation.response.status, 201);
  const locationId = setupLocation.json.location.id;

  async function compete({ path, first, second = first, insertSql, insertParams, error, code: errorCode, listKey, field, value }) {
    const blocker = new pg.Client({ connectionString: databaseUrl });
    await blocker.connect();
    let requests;
    try {
      await blocker.query('BEGIN');
      const { rows: [{ pid }] } = await blocker.query('SELECT pg_backend_pid() AS pid');
      await blocker.query(insertSql, insertParams);
      requests = Promise.allSettled([first, second].map((body) => request(path, 'POST', body)));

      const deadline = Date.now() + 5_000;
      while (true) {
        await blocker.query('SELECT pg_stat_clear_snapshot()');
        const { rows } = await blocker.query(
          'SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE datname = current_database() AND $1 = ANY(pg_blocking_pids(pid))',
          [pid],
        );
        if (rows[0].waiting >= 2) break;
        assert.ok(Date.now() < deadline, 'Both inserts must reach the database while the conflicting key is uncommitted');
        await delay(20);
      }
    } finally {
      await blocker.query('ROLLBACK');
      await blocker.end();
      if (requests) await requests;
    }

    assert.ok(requests);
    const results = (await requests).map((entry) => {
      if (entry.status === 'rejected') throw entry.reason;
      return entry.value;
    });
    assert.deepEqual(results.map(({ response }) => response.status).sort(), [201, 409]);
    const conflict = ApiErrorResponseSchema.parse(results.find(({ response }) => response.status === 409).json);
    assert.equal(conflict.error, error);
    assert.equal(conflict.code, errorCode);
    const listed = await request(path);
    assert.equal(listed.response.status, 200);
    const records = listed.json[listKey].filter((record) => record[field] === value);
    assert.equal(records.length, 1);
    assert.equal(Object.hasOwn(records[0], 'passwordHash'), false);
    const duplicate = await request(path, 'POST', first);
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.json.error, error);
    assert.equal(ApiErrorResponseSchema.parse(duplicate.json).code, errorCode);
  }

  const code = `duplicate-${suffix}`;
  await compete({
    path: '/locations', first: { code, name: 'Duplicate location', type: 'warehouse' },
    insertSql: 'INSERT INTO "Location" ("id", "code", "name", "type", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, now(), now())',
    insertParams: [randomUUID(), code, 'Uncommitted location', 'warehouse'],
    error: 'Location code already exists', code: API_ERROR_CODE.LOCATION_CODE_TAKEN, listKey: 'locations', field: 'code', value: code,
  });

  const sku = `duplicate-${suffix}`;
  await compete({
    path: '/items', first: { sku, name: 'Duplicate item', unit: 'pcs', quantity: 1, locationId },
    insertSql: 'INSERT INTO "Item" ("id", "sku", "name", "unit", "quantity", "locationId", "createdById", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())',
    insertParams: [randomUUID(), sku, 'Uncommitted item', 'pcs', 1, locationId, adminId],
    error: 'Item SKU already exists', code: API_ERROR_CODE.SKU_TAKEN, listKey: 'items', field: 'sku', value: sku,
  });

  const email = `duplicate-${suffix}@example.com`;
  const user = { email, name: 'Duplicate user', password: 'Integration-only-123!', role: 'staff' };
  await compete({
    path: '/users', first: user, second: { ...user, email: email.toUpperCase() },
    insertSql: 'INSERT INTO "User" ("id", "email", "name", "passwordHash", "role", "isActive", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, now(), now())',
    insertParams: [randomUUID(), email, 'Uncommitted user', 'unused-test-hash', 'staff', true],
    error: 'User with this email already exists', code: API_ERROR_CODE.EMAIL_TAKEN, listKey: 'users', field: 'email', value: email,
  });
});
