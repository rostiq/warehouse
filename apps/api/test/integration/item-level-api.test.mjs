import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { ItemLevelResponseSchema, ItemsResponseSchema, ItemParentOptionsResponseSchema, ItemParentOptionsPageResponseSchema, ItemMoveOptionsPageResponseSchema, ItemMoveOptionResponseSchema } from '@warehouse/shared';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');
process.env.DATABASE_URL = databaseUrl;
process.env.SESSION_SECRET = 'integration-test-only-secret';

const { createApp } = await import('../../src/app.ts');
const { db } = await import('../../src/prisma/db.ts');

test('item level pages contain only siblings, preserve boundaries and retain legacy search', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await db.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api';
  let cookie = '';

  async function request(path, method = 'GET', body) {
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { response, json: await response.json() };
  }

  assert.equal((await request('/items/level')).response.status, 401);
  assert.equal((await request('/items/parent-options')).response.status, 401);
  assert.equal((await request('/items/parent-options/page')).response.status, 401);
  assert.equal((await request('/items/move-options/page')).response.status, 401);
  const login = await request('/auth/login', 'POST', { email: 'admin@warehouse.local', password: 'Admin12345!' });
  assert.equal(login.response.status, 200);
  cookie = login.response.headers.get('set-cookie').split(';')[0];
  const suffix = randomUUID();
  const setup = await request('/locations', 'POST', {
    code: 'page-' + suffix, name: 'Pagination fixture', type: 'warehouse',
  });
  assert.equal(setup.response.status, 201);
  const locationId = setup.json.location.id;

  async function create(label, parentItemId, itemLocationId = locationId) {
    const result = await request('/items', 'POST', {
      sku: label + '-' + suffix, name: label, unit: 'pcs', quantity: 1, locationId: itemLocationId, parentItemId,
    });
    assert.equal(result.response.status, 201);
    return result.json.item;
  }
  const root = await create('root');
  const children = [];
  for (const label of ['A', 'B', 'C']) children.push(await create(label, root.id));
  const grandchild = await create('grandchild', children[0].id);
  const otherRoot = await create('other-root');
  const otherChild = await create('other-child', otherRoot.id);

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('UPDATE "Item" SET "createdAt" = $1 WHERE "id"::text = ANY($2::text[])',
      ['2026-01-01T00:00:00.000Z', children.map(({ id }) => id)]);
  } finally {
    await client.end();
  }

  const expectedIds = children.map(({ id }) => id).sort().reverse();
  async function level(params) {
    const response = await request('/items/level?' + new URLSearchParams(params));
    assert.equal(response.response.status, 200);
    return ItemLevelResponseSchema.parse(response.json);
  }

  const roots = await level({ limit: '1' });
  assert.ok(roots.items.length > 0);
  assert.ok(roots.items.every(({ parentItemId }) => parentItemId === null));
  const first = await level({ parentItemId: root.id, limit: '2' });
  assert.deepEqual(first.items.map(({ id }) => id), expectedIds.slice(0, 2));
  assert.ok(first.nextCursor);
  const second = await level({
    parentItemId: root.id, limit: '2', afterCreatedAt: first.nextCursor.createdAt, afterId: first.nextCursor.id,
  });
  assert.deepEqual(second.items.map(({ id }) => id), expectedIds.slice(2));
  assert.equal(second.nextCursor, null);
  const allChildren = [...first.items, ...second.items];
  assert.ok(allChildren.every(({ parentItemId, parentItem }) => parentItemId === root.id && parentItem.id === root.id));
  assert.equal(allChildren.find(({ id }) => id === children[0].id).hasChildren, true);
  assert.ok(allChildren.filter(({ id }) => id !== children[0].id).every(({ hasChildren }) => !hasChildren));
  assert.ok(!allChildren.some(({ id }) => id === grandchild.id || id === otherChild.id));

  const grandchildren = await level({ parentItemId: children[0].id });
  assert.deepEqual(grandchildren.items.map(({ id }) => id), [grandchild.id]);
  assert.equal(grandchildren.items[0].hasChildren, false);
  assert.deepEqual(await level({ parentItemId: grandchild.id }), { items: [], nextCursor: null });

  for (const query of ['limit=0', 'limit=101', 'afterId=' + root.id, 'parentItemId=invalid', 'search=', 'locationId=invalid', 'unknown=A']) {
    assert.equal((await request('/items/level?' + query)).response.status, 400);
  }
  const options = await request('/items/parent-options');
  assert.equal(options.response.status, 200);
  assert.deepEqual(ItemParentOptionsResponseSchema.parse(options.json), options.json);
  const fixtures = [root, ...children, grandchild, otherRoot, otherChild];
  for (const { id, sku, name } of fixtures) {
    assert.deepEqual(options.json.items.find((item) => item.id === id), { id, sku, name });
  }
  const pagedOptions = [];
  let cursor = null;
  do {
    const params = new URLSearchParams({ search: suffix, limit: '2' });
    if (cursor) {
      params.set('afterId', cursor.id);
      params.set('afterCreatedAt', cursor.createdAt);
    }
    const result = await request('/items/parent-options/page?' + params);
    assert.equal(result.response.status, 200);
    const payload = ItemParentOptionsPageResponseSchema.parse(result.json);
    assert.deepEqual(payload, result.json);
    assert.ok(payload.items.length > 0 && payload.items.length <= 2);
    pagedOptions.push(...payload.items);
    assert.ok(pagedOptions.length <= fixtures.length, 'cursor must not repeat choices');
    cursor = payload.nextCursor;
  } while (cursor);
  assert.deepEqual(pagedOptions, options.json.items.filter(({ sku }) => sku.includes(suffix)));
  for (const query of ['limit=0', 'limit=101', 'afterId=' + root.id, 'search=', 'parentItemId=' + root.id]) {
    assert.equal((await request('/items/parent-options/page?' + query)).response.status, 400);
  }
  const moveOptions = [];
  let moveCursor = null;
  do {
    const params = new URLSearchParams({ search: suffix, limit: '2' });
    if (moveCursor) {
      params.set('afterId', moveCursor.id);
      params.set('afterCreatedAt', moveCursor.createdAt);
    }
    const result = await request('/items/move-options/page?' + params);
    assert.equal(result.response.status, 200);
    const page = ItemMoveOptionsPageResponseSchema.parse(result.json);
    assert.deepEqual(result.json, page);
    assert.ok(page.items.length > 0 && page.items.length <= 2);
    moveOptions.push(...page.items);
    assert.ok(moveOptions.length <= fixtures.length);
    moveCursor = page.nextCursor;
  } while (moveCursor);
  assert.deepEqual(moveOptions.map(({ id }) => id), pagedOptions.map(({ id }) => id));
  const expected = fixtures.map(({ id, sku, name, unit, quantity, locationId }) => ({ id, sku, name, unit, quantity, locationId }));
  for (const item of moveOptions) assert.deepEqual(item, expected.find(({ id }) => id === item.id));
  const detail = await request('/items/move-options/' + grandchild.id);
  assert.equal(detail.response.status, 200);
  assert.deepEqual(ItemMoveOptionResponseSchema.parse(detail.json), { item: expected.find(({ id }) => id === grandchild.id) });
  assert.deepEqual(detail.json, { item: expected.find(({ id }) => id === grandchild.id) });
  assert.equal((await request('/items/move-options/invalid')).response.status, 400);
  assert.equal((await request('/items/move-options/' + randomUUID())).response.status, 404);
  for (const query of ['limit=0', 'limit=101', 'afterId=' + root.id, 'search=', 'parentItemId=' + root.id]) {
    assert.equal((await request('/items/move-options/page?' + query)).response.status, 400);
  }

  const legacy = await request('/items?' + new URLSearchParams({ locationId, search: suffix }));
  assert.equal(legacy.response.status, 200);
  const items = ItemsResponseSchema.parse(legacy.json).items;
  assert.deepEqual(new Set(items.map(({ id }) => id)),
    new Set([root, ...children, grandchild, otherRoot, otherChild].map(({ id }) => id)));

  const otherLocation = await request('/locations', 'POST', {
    code: 'other-page-' + suffix, name: 'Other pagination fixture', type: 'warehouse',
  });
  assert.equal(otherLocation.response.status, 201);
  const otherLocationId = otherLocation.json.location.id;
  const tag = 'FILTER-' + suffix.slice(0, 6);
  const outsideParent = await create(tag + '-outside', undefined, otherLocationId);
  const promotedByLocation = await create(tag + '-inside-child', outsideParent.id);
  const withinParent = await create(tag + '-parent');
  const withinChild = await create(tag + '-child', withinParent.id);
  await create(tag + '-outside-child', withinParent.id, otherLocationId);
  const nonMatching = await create('unmatched-intermediate', withinParent.id);
  const promotedBySearch = await create(tag + '-grandchild', nonMatching.id);

  async function assertFilteredTree(filters) {
    const old = await request('/items?' + new URLSearchParams(filters));
    assert.equal(old.response.status, 200);
    const matched = ItemsResponseSchema.parse(old.json).items;
    const matchedIds = new Set(matched.map(({ id }) => id));
    const seen = new Set();
    const roots = [];
    const sort = (left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id);
    async function walk(parentItemId) {
      const expected = matched.filter((item) => parentItemId
        ? item.parentItemId === parentItemId
        : item.parentItemId === null || !matchedIds.has(item.parentItemId)).sort(sort);
      const actual = [];
      let cursor = null;
      do {
        const params = { ...filters, limit: '2', ...(parentItemId ? { parentItemId } : {}),
          ...(cursor ? { afterCreatedAt: cursor.createdAt, afterId: cursor.id } : {}) };
        const page = await level(params);
        assert.ok(page.items.length <= 2);
        actual.push(...page.items);
        assert.ok(actual.length <= expected.length, 'filtered cursor must not repeat items');
        cursor = page.nextCursor;
      } while (cursor);
      assert.deepEqual(actual.map(({ id }) => id), expected.map(({ id }) => id));
      for (const item of actual) {
        assert.ok(!seen.has(item.id), 'each match appears exactly once');
        seen.add(item.id);
        if (!parentItemId) roots.push(item.id);
        assert.deepEqual(item, {
          ...matched.find(({ id }) => id === item.id),
          hasChildren: matched.some(({ parentItemId: parent }) => parent === item.id),
        });
        if (item.hasChildren) await walk(item.id);
      }
    }
    await walk(undefined);
    assert.deepEqual(seen, matchedIds);
    return roots;
  }
  const locationRoots = await assertFilteredTree({ locationId });
  assert.ok(locationRoots.includes(promotedByLocation.id));
  const searchRoots = await assertFilteredTree({ search: tag });
  assert.ok(searchRoots.includes(promotedBySearch.id));
  assert.ok(!searchRoots.includes(promotedByLocation.id));
  const combinedRoots = await assertFilteredTree({ locationId, search: tag });
  assert.ok(combinedRoots.includes(promotedByLocation.id) && combinedRoots.includes(promotedBySearch.id));
  assert.ok(!combinedRoots.includes(withinChild.id));
  assert.deepEqual(await level({ locationId, search: tag, parentItemId: outsideParent.id }), { items: [], nextCursor: null });
  assert.deepEqual(await level({ locationId, search: tag, parentItemId: nonMatching.id }), { items: [], nextCursor: null });
  assert.deepEqual(await level({ locationId, search: tag.toLowerCase() }), { items: [], nextCursor: null });

});
