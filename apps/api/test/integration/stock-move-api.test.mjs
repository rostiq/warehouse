import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { API_ERROR_CODE, ApiErrorResponseSchema, STOCK_MOVE_ERROR, StockMoveWithRelationsDtoSchema, StockMovesPageResponseSchema, ItemWithRelationsDtoSchema } from '@warehouse/shared';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');
process.env.DATABASE_URL = databaseUrl;
process.env.SESSION_SECRET = 'integration-test-only-secret';

const { createApp } = await import('../../src/app.ts');
const { db } = await import('../../src/prisma/db.ts');

test('stock movement API persists valid transactions and rejects invalid ones', async (t) => {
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

  async function request(path, method = 'GET', body, expectedStatus = 200, authenticated = true) {
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(authenticated && cookie ? { Cookie: cookie } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const json = await response.json();
    if (expectedStatus !== null) {
      assert.equal(response.status, expectedStatus, JSON.stringify(json));
    }
    return { json, response };
  }

  const health = await request('/health');
  assert.ok(health.response.headers.get('x-request-id'));
  assert.equal(health.response.headers.get('cache-control'), 'no-store');
  const readiness = await request('/ready');
  assert.equal(readiness.response.headers.get('cache-control'), 'no-store');
  const openapi = (await request('/openapi.json')).json;
  assert.equal(openapi.openapi, '3.1.0');
  const unauthorized = await request('/stock-moves', 'GET', undefined, 401, false);
  assert.equal(ApiErrorResponseSchema.parse(unauthorized.json).code, API_ERROR_CODE.AUTH_REQUIRED);
  await request('/stock-moves/page', 'GET', undefined, 401, false);
  const invalid = await request('/auth/login', 'POST', { email: 'bad', password: '' }, 400, false);
  const validationError = ApiErrorResponseSchema.parse(invalid.json);
  assert.equal(validationError.code, API_ERROR_CODE.VALIDATION_FAILED);
  assert.ok(validationError.error.fieldErrors.email.length);
  const badJson = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(badJson.status, 400);
  assert.equal(ApiErrorResponseSchema.parse(await badJson.json()).code, API_ERROR_CODE.INVALID_JSON);
  const login = await request('/auth/login', 'POST', {
    email: 'admin@warehouse.local', password: 'Admin12345!',
  });
  const setCookie = login.response.headers.get('set-cookie');
  assert.ok(setCookie?.includes('HttpOnly'));
  cookie = setCookie.split(';')[0];

  const suffix = randomUUID();
  const createLocation = async (name) => (await request('/locations', 'POST', {
    name, code: `${name}-${suffix}`, type: 'warehouse',
  }, 201)).json.location.id;
  const source = await createLocation('source');
  const destination = await createLocation('destination');
  const item = (await request('/items', 'POST', {
    name: 'Integration stock', sku: `IT-${suffix}`, unit: 'pcs', quantity: 10, locationId: source,
  }, 201)).json.item;

  async function move(fields, status = 201) {
    return (await request('/stock-moves', 'POST', { itemId: item.id, ...fields }, status)).json;
  }
  async function verifyState(quantity, locationId, moves) {
    const inventory = (await request('/items')).json.items;
    const stored = ItemWithRelationsDtoSchema.parse(inventory.find((row) => row.id === item.id));
    assert.equal(stored.quantity, quantity);
    assert.equal(stored.locationId, locationId);
    const history = (await request('/stock-moves')).json.stockMoves
      .filter((row) => row.itemId === item.id).map((row) => StockMoveWithRelationsDtoSchema.parse(row));
    assert.equal(history.length, moves);
    assert.ok(history.every((row) => row.performedById === login.json.user.id));
    return history;
  }

  async function competingMoves(first, second) {
    const blocker = new pg.Client({ connectionString: databaseUrl });
    await blocker.connect();
    let requests;
    try {
      await blocker.query('BEGIN');
      await blocker.query('SELECT id FROM "Item" WHERE id = $1 FOR NO KEY UPDATE', [item.id]);

      requests = Promise.allSettled([first, second].map((fields) =>
        request('/stock-moves', 'POST', { itemId: item.id, ...fields }, null),
      ));

      const deadline = Date.now() + 5_000;
      while (true) {
        await blocker.query('SELECT pg_stat_clear_snapshot()');
        const { rows } = await blocker.query(`
          SELECT count(*)::int AS waiting
          FROM pg_stat_activity
          WHERE datname = current_database()
            AND pid <> pg_backend_pid()
            AND wait_event_type = 'Lock'
            AND query ILIKE '%Item%'
        `);
        if (rows[0].waiting >= 2) break;
        assert.ok(Date.now() < deadline, 'Both HTTP transactions must be waiting on the held item lock');
        await delay(20);
      }
    } finally {
      await blocker.query('ROLLBACK');
      await blocker.end();
      if (requests) await requests;
    }

    assert.ok(requests);
    return (await requests).map((entry) => {
      if (entry.status === 'rejected') throw entry.reason;
      return entry.value;
    });
  }

  const receipt = StockMoveWithRelationsDtoSchema.parse((await move({ quantity: 5, toLocationId: source })).stockMove);
  assert.equal(receipt.quantity, 5);
  assert.equal(receipt.fromLocationId, null);
  await verifyState(15, source, 1);

  await move({ quantity: 3, fromLocationId: source });
  await verifyState(12, source, 2);

  const partial = await move({ quantity: 3, fromLocationId: source, toLocationId: destination }, 400);
  assert.equal(partial.error, STOCK_MOVE_ERROR.FULL_TRANSFER_REQUIRED);
  assert.equal(ApiErrorResponseSchema.parse(partial).code, API_ERROR_CODE.FULL_TRANSFER_REQUIRED);
  await verifyState(12, source, 2);

  const misplacedReceipt = await move({ quantity: 3, toLocationId: destination }, 400);
  assert.equal(misplacedReceipt.error, STOCK_MOVE_ERROR.RECEIPT_LOCATION_MISMATCH);
  assert.equal(ApiErrorResponseSchema.parse(misplacedReceipt).code, API_ERROR_CODE.RECEIPT_LOCATION_MISMATCH);
  await verifyState(12, source, 2);

  await move({ quantity: 12, fromLocationId: source, toLocationId: destination });
  await verifyState(12, destination, 3);

  await move({ quantity: 13, fromLocationId: destination }, 400);
  await move({ quantity: 1, fromLocationId: source }, 400);
  await move({ quantity: 0, fromLocationId: destination }, 400);
  await move({ quantity: 1, fromLocationId: destination, toLocationId: destination }, 400);
  await move({ quantity: 1, fromLocationId: destination, toLocationId: randomUUID() }, 404);
  await verifyState(12, destination, 3);

  const faultConnection = new pg.Client({ connectionString: databaseUrl });
  await faultConnection.connect();
  try {
    await faultConnection.query(
      `ALTER TABLE "StockMove" ADD CONSTRAINT warehouse_test_reject_note
       CHECK (note IS DISTINCT FROM 'forced-rollback-test')`,
    );
    try {
      await move({ quantity: 2, toLocationId: destination, note: 'forced-rollback-test' }, 500);
      await verifyState(12, destination, 3);
    } finally {
      await faultConnection.query(
        'ALTER TABLE "StockMove" DROP CONSTRAINT warehouse_test_reject_note',
      );
    }
  } finally {
    await faultConnection.end();
  }

  await move({ quantity: 12, fromLocationId: destination });
  const history = await verifyState(0, destination, 4);
  assert.ok(history.some((row) => row.id === receipt.id));

  const receipts = await competingMoves(
    { quantity: 7, toLocationId: destination },
    { quantity: 5, toLocationId: destination },
  );
  assert.deepEqual(receipts.map(({ response }) => response.status), [201, 201]);
  await verifyState(12, destination, 6);

  const dispatches = await competingMoves(
    { quantity: 8, fromLocationId: destination },
    { quantity: 8, fromLocationId: destination },
  );
  assert.deepEqual(dispatches.map(({ response }) => response.status).sort(), [201, 400]);
  await verifyState(4, destination, 7);

  const third = await createLocation('third');
  const transfers = await competingMoves(
    { quantity: 4, fromLocationId: destination, toLocationId: source },
    { quantity: 4, fromLocationId: destination, toLocationId: third },
  );
  assert.deepEqual(transfers.map(({ response }) => response.status).sort(), [201, 400]);
  const accepted = transfers.find(({ response }) => response.status === 201);
  assert.ok(accepted);
  await verifyState(4, accepted.json.stockMove.toLocationId, 8);

  await move({ quantity: 4, fromLocationId: accepted.json.stockMove.toLocationId });
  await verifyState(0, accepted.json.stockMove.toLocationId, 9);
  await move({ quantity: 2, toLocationId: destination });
  await verifyState(2, destination, 10);

  const hugeItem = (await request('/items', 'POST', {
    name: 'Numeric stock boundary', sku: `LARGE-${suffix}`, unit: 'pcs',
    quantity: 1e308, locationId: source,
  }, 201)).json.item;
  for (const movement of [
    { quantity: 1e308, toLocationId: source },
    { quantity: 1, toLocationId: source },
    { quantity: 1, fromLocationId: source },
  ]) {
    const rejected = await request('/stock-moves', 'POST', { itemId: hugeItem.id, ...movement }, 400);
    assert.equal(ApiErrorResponseSchema.parse(rejected.json).code, API_ERROR_CODE.STOCK_QUANTITY_OUT_OF_RANGE);
  }
  const hugeStored = (await request('/items?' + new URLSearchParams({ search: hugeItem.sku }))).json.items;
  assert.equal(ItemWithRelationsDtoSchema.parse(hugeStored.find(({ id }) => id === hugeItem.id)).quantity, hugeItem.quantity);
  assert.ok((await request('/stock-moves')).json.stockMoves.every((entry) => entry.itemId !== hugeItem.id));

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('UPDATE "StockMove" SET "createdAt" = $1 WHERE "itemId" = $2', ['2026-01-01T00:00:00.123Z', item.id]);
  } finally {
    await client.end();
  }
  for (const query of ['limit=0', 'limit=101', 'afterId=' + item.id, 'afterCreatedAt=2026-01-01T00:00:00Z']) {
    const result = await request('/stock-moves/page?' + query, 'GET', undefined, 400);
    assert.equal(ApiErrorResponseSchema.parse(result.json).code, API_ERROR_CODE.VALIDATION_FAILED);
  }
  const baseline = (await request('/stock-moves')).json.stockMoves.map((entry) => entry.id);
  const tied = (await request('/stock-moves')).json.stockMoves.filter((entry) => entry.itemId === item.id);
  assert.equal(tied.length, 10);
  assert.deepEqual(tied.map(({ id }) => id), tied.map(({ id }) => id).sort().reverse());
  const paged = [];
  let cursor = null;
  do {
    const params = new URLSearchParams({ limit: '3' });
    if (cursor) {
      params.set('afterCreatedAt', cursor.createdAt);
      params.set('afterId', cursor.id);
    }
    const result = StockMovesPageResponseSchema.parse((await request('/stock-moves/page?' + params)).json);
    assert.ok(result.stockMoves.length <= 3);
    paged.push(...result.stockMoves.map(({ id }) => id));
    cursor = result.nextCursor;
    assert.ok(paged.length <= baseline.length);
  } while (cursor);
  assert.deepEqual(paged, baseline);
  assert.equal(new Set(paged).size, baseline.length);

  const receiptOperation = randomUUID();
  const retryReceipt = { operationId: receiptOperation, quantity: 3, toLocationId: destination };
  const duplicateReceipts = await competingMoves(retryReceipt, retryReceipt);
  assert.deepEqual(duplicateReceipts.map(({ response }) => response.status), [201, 201]);
  assert.deepEqual(duplicateReceipts.map(({ json }) => json.stockMove.id), [receiptOperation, receiptOperation]);
  await verifyState(5, destination, 11);
  const repeated = await move(retryReceipt);
  assert.equal(repeated.stockMove.id, receiptOperation);
  const modified = await move({ ...retryReceipt, quantity: 4 }, 409);
  assert.equal(ApiErrorResponseSchema.parse(modified).code, API_ERROR_CODE.STOCK_MOVE_OPERATION_CONFLICT);
  assert.equal('stockMove' in modified, false);
  await verifyState(5, destination, 11);

  const transferOperation = randomUUID();
  const keyedTransfer = { operationId: transferOperation, quantity: 5, fromLocationId: destination, toLocationId: source };
  const transferred = await move(keyedTransfer);
  assert.equal(transferred.stockMove.id, transferOperation);
  const repeatedTransfer = await move(keyedTransfer);
  assert.equal(repeatedTransfer.stockMove.id, transferOperation);
  assert.equal(repeatedTransfer.stockMove.createdAt, transferred.stockMove.createdAt);
  await verifyState(5, source, 12);

  const staffEmail = `retry-${suffix}@warehouse.local`;
  const staffPassword = 'RetryTest12345!';
  await request('/users', 'POST', { name: 'Retry test staff', email: staffEmail, password: staffPassword, role: 'staff' }, 201);
  const staffLogin = await request('/auth/login', 'POST', { email: staffEmail, password: staffPassword }, 200, false);
  const adminCookie = cookie;
  cookie = staffLogin.response.headers.get('set-cookie').split(';')[0];
  const otherActor = await move(keyedTransfer, 409);
  assert.equal(ApiErrorResponseSchema.parse(otherActor).code, API_ERROR_CODE.STOCK_MOVE_OPERATION_CONFLICT);
  assert.equal('stockMove' in otherActor, false);
  cookie = adminCookie;
  await verifyState(5, source, 12);

  const otherItem = (await request('/items', 'POST', {
    name: 'Operation conflict fixture', sku: `OP-${suffix}`, unit: 'pcs', quantity: 2, locationId: source,
  }, 201)).json.item;
  const sharedOperation = randomUUID();
  const gate = new pg.Client({ connectionString: databaseUrl });
  await gate.connect();
  const lockId = 20261229;
  let racingRequests;
  try {
    await gate.query(`
      CREATE FUNCTION warehouse_test_hold_operation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM pg_advisory_xact_lock(${lockId}::bigint);
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER warehouse_test_hold_operation BEFORE INSERT ON "StockMove"
      FOR EACH ROW WHEN (NEW.id = '${sharedOperation}')
      EXECUTE FUNCTION warehouse_test_hold_operation();
    `);
    try {
      await gate.query('SELECT pg_advisory_lock($1::bigint)', [lockId]);
      racingRequests = Promise.allSettled([item.id, otherItem.id].map((itemId) =>
        request('/stock-moves', 'POST', { operationId: sharedOperation, itemId, quantity: 1, toLocationId: source }, null),
      ));
      const deadline = Date.now() + 5_000;
      while (true) {
        await gate.query('SELECT pg_stat_clear_snapshot()');
        const { rows } = await gate.query(`
          SELECT count(*)::int AS waiting
          FROM pg_stat_activity
          WHERE datname = current_database() AND pid <> pg_backend_pid()
            AND wait_event_type = 'Lock' AND wait_event = 'advisory'
            AND query ILIKE '%StockMove%'
        `);
        if (rows[0].waiting >= 2) break;
        assert.ok(Date.now() < deadline, 'Each distinct item transaction must reach the held insert before release');
        await delay(20);
      }
    } finally {
      await gate.query('SELECT pg_advisory_unlock($1::bigint)', [lockId]);
      if (racingRequests) await racingRequests;
      await gate.query('DROP TRIGGER warehouse_test_hold_operation ON "StockMove"; DROP FUNCTION warehouse_test_hold_operation()');
    }
  } finally {
    await gate.end();
  }
  assert.ok(racingRequests);
  const twoItems = (await racingRequests).map((result) => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  });
  assert.deepEqual(twoItems.map(({ response }) => response.status).sort(), [201, 409]);
  assert.equal(ApiErrorResponseSchema.parse(twoItems.find(({ response }) => response.status === 409).json).code,
    API_ERROR_CODE.STOCK_MOVE_OPERATION_CONFLICT);
  const winner = twoItems.find(({ response }) => response.status === 201).json.stockMove;
  assert.equal(winner.id, sharedOperation);
  const storedItems = (await request('/items')).json.items;
  assert.equal(storedItems.find(({ id }) => id === item.id).quantity, winner.itemId === item.id ? 6 : 5);
  assert.equal(storedItems.find(({ id }) => id === otherItem.id).quantity, winner.itemId === otherItem.id ? 3 : 2);
  assert.equal((await request('/stock-moves')).json.stockMoves.filter(({ id }) => id === sharedOperation).length, 1);


});
