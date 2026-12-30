import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DemoStatusResponseSchema, ItemResponseSchema, ItemsResponseSchema, ItemParentOptionsResponseSchema, ItemParentOptionsPageQuerySchema, ItemParentOptionsPageResponseSchema, ItemLevelQuerySchema, ItemLevelResponseSchema, ITEM_LEVEL_PAGE_SIZE,
  LocationResponseSchema, LocationsResponseSchema, OkResponseSchema,
  ItemMoveOptionDtoSchema, ItemMoveOptionResponseSchema, ItemMoveOptionsPageResponseSchema, ItemMoveOptionsPageQuerySchema, ItemMoveOptionParamsSchema,
  StockMoveResponseSchema, StockMovesResponseSchema, StockMovesPageQuerySchema, StockMovesPageResponseSchema, CURSOR_PAGE_SIZE, UserResponseSchema, UsersResponseSchema,
} from '../dist/index.js';

const id = '11111111-1111-4111-8111-111111111111';
const timestamp = '2026-01-01T00:00:00Z';
const actor = { id, name: 'Test user', email: 'test@example.com', role: 'admin' };
const user = { ...actor, isActive: true, createdAt: timestamp, updatedAt: timestamp };
const location = { id, code: 'BIN', name: 'Bin', type: 'bin' };
const locationDto = { ...location, parentId: null, createdAt: timestamp, updatedAt: timestamp };
const item = {
  id, sku: 'SKU', name: 'Item', unit: 'pcs', quantity: 10, locationId: id, parentItemId: null,
  createdById: id, createdAt: timestamp, updatedAt: timestamp, location, parentItem: null,
};
const stockMove = {
  id, itemId: id, fromLocationId: null, toLocationId: id, quantity: 10, note: null,
  performedById: id, createdAt: timestamp, item: { id, sku: item.sku, name: item.name, unit: item.unit },
  fromLocation: null, toLocation: location, performedBy: actor,
};

test('shared API response envelopes accept valid DTOs', () => {
  for (const [schema, payload] of [
    [UserResponseSchema, { user }], [UsersResponseSchema, { users: [user] }],
    [LocationResponseSchema, { location: locationDto }], [LocationsResponseSchema, { locations: [locationDto] }],
    [ItemResponseSchema, { item }], [ItemsResponseSchema, { items: [item] }],
    [ItemParentOptionsResponseSchema, { items: [{ id, sku: item.sku, name: item.name }] }],
    [StockMoveResponseSchema, { stockMove }], [StockMovesResponseSchema, { stockMoves: [stockMove] }],
    [OkResponseSchema, { ok: true }], [DemoStatusResponseSchema, { enabled: false }],
  ]) {
    assert.deepEqual(schema.parse(payload), payload);
    assert.equal(schema.safeParse({}).success, false);
  }
});

test('invalid DTO fields and response flags are rejected at runtime', () => {
  for (const [schema, payload] of [
    [UserResponseSchema, { user: { ...user, role: 'superuser' } }],
    [UserResponseSchema, { user: { ...user, id: 'not-a-uuid' } }],
    [LocationsResponseSchema, { locations: null }],
    [ItemsResponseSchema, { items: [{ ...item, quantity: '10' }] }],
    [ItemParentOptionsResponseSchema, { items: [{ id, sku: item.sku }] }],
    [StockMoveResponseSchema, { stockMove: { ...stockMove, performedBy: null } }],
    [OkResponseSchema, { ok: false }], [DemoStatusResponseSchema, { enabled: 'true' }],
  ]) {
    assert.equal(schema.safeParse(payload).success, false);
  }
});

test('parsed response strips unknown fields', () => {
  const parsed = UserResponseSchema.parse({ user: { ...user, passwordHash: 'not-for-ui' }, extra: true });
  assert.deepEqual(parsed, { user });
});

test('item hierarchy level query bounds page size and requires a complete cursor', () => {
  assert.deepEqual(ItemLevelQuerySchema.parse({}), { limit: ITEM_LEVEL_PAGE_SIZE.DEFAULT });
  assert.equal(ItemLevelQuerySchema.parse({ limit: '2', parentItemId: id }).limit, 2);
  assert.equal(ItemLevelQuerySchema.parse({ afterCreatedAt: timestamp, afterId: id }).afterId, id);
  assert.deepEqual(ItemLevelQuerySchema.parse({ locationId: id, search: '  match  ' }), { locationId: id, search: 'match', limit: ITEM_LEVEL_PAGE_SIZE.DEFAULT });
  for (const invalid of [
    { limit: '0' }, { limit: String(ITEM_LEVEL_PAGE_SIZE.MAX + 1) }, { limit: '1.5' },
    { limit: ['2', '3'] }, { afterId: id }, { afterCreatedAt: timestamp },
    { parentItemId: 'invalid' }, { search: '' }, { locationId: 'invalid' }, { unknown: 'filter' },
  ]) {
    assert.equal(ItemLevelQuerySchema.safeParse(invalid).success, false);
  }
});

test('item hierarchy level response carries expansion hints and a nullable cursor', () => {
  const payload = { items: [{ ...item, hasChildren: true }], nextCursor: { createdAt: timestamp, id } };
  assert.deepEqual(ItemLevelResponseSchema.parse(payload), payload);
  assert.deepEqual(ItemLevelResponseSchema.parse({ items: [], nextCursor: null }), { items: [], nextCursor: null });
  assert.equal(ItemLevelResponseSchema.safeParse({ items: [item], nextCursor: null }).success, false);
});

test('parent options pagination validates search and complete cursor without accepting hierarchy filters', () => {
  assert.deepEqual(ItemParentOptionsPageQuerySchema.parse({}), { limit: ITEM_LEVEL_PAGE_SIZE.DEFAULT });
  assert.deepEqual(ItemParentOptionsPageQuerySchema.parse({ search: ' SKU ', limit: '2' }), { search: 'SKU', limit: 2 });
  assert.equal(ItemParentOptionsPageQuerySchema.parse({ afterCreatedAt: timestamp, afterId: id }).afterId, id);
  for (const invalid of [{ search: '' }, { limit: '0' }, { afterId: id }, { afterCreatedAt: timestamp }, { parentItemId: id }]) {
    assert.equal(ItemParentOptionsPageQuerySchema.safeParse(invalid).success, false);
  }
  const options = { items: [{ id, sku: item.sku, name: item.name }], nextCursor: { createdAt: timestamp, id } };
  assert.deepEqual(ItemParentOptionsPageResponseSchema.parse(options), options);
  assert.equal(ItemParentOptionsPageResponseSchema.safeParse({ items: [] }).success, false);
});

test('stock movement history page bounds reads and validates both cursor fields', () => {
  assert.deepEqual(StockMovesPageQuerySchema.parse({}), { limit: CURSOR_PAGE_SIZE.DEFAULT });
  assert.deepEqual(StockMovesPageQuerySchema.parse({ limit: '1', afterCreatedAt: timestamp, afterId: id }),
    { limit: 1, afterCreatedAt: timestamp, afterId: id });
  for (const invalid of [{ limit: '0' }, { limit: String(CURSOR_PAGE_SIZE.MAX + 1) }, { afterId: id },
    { afterCreatedAt: timestamp }, { afterId: 'bad', afterCreatedAt: timestamp }, { search: 'anything' }]) {
    assert.equal(StockMovesPageQuerySchema.safeParse(invalid).success, false);
  }
  const page = { stockMoves: [stockMove], nextCursor: { createdAt: timestamp, id } };
  assert.deepEqual(StockMovesPageResponseSchema.parse(page), page);
  assert.deepEqual(StockMovesPageResponseSchema.parse({ stockMoves: [], nextCursor: null }), { stockMoves: [], nextCursor: null });
  assert.equal(StockMovesPageResponseSchema.safeParse({ stockMoves: [] }).success, false);
});

test('movement picker requires a compact projection and bounded complete cursor', () => {
  const { id, sku, name, unit, quantity, locationId } = item;
  const option = { id, sku, name, unit, quantity, locationId };
  assert.deepEqual(ItemMoveOptionDtoSchema.parse(item), option);
  assert.deepEqual(ItemMoveOptionResponseSchema.parse({ item: option }), { item: option });
  assert.deepEqual(ItemMoveOptionsPageResponseSchema.parse({ items: [option], nextCursor: null }), { items: [option], nextCursor: null });
  assert.deepEqual(ItemMoveOptionsPageQuerySchema.parse({}), { limit: CURSOR_PAGE_SIZE.DEFAULT });
  assert.equal(ItemMoveOptionsPageQuerySchema.parse({ search: ' SKU ', limit: '1' }).search, 'SKU');
  for (const invalid of [{ limit: '101' }, { afterId: id }, { parentItemId: id }, { search: '' }]) {
    assert.equal(ItemMoveOptionsPageQuerySchema.safeParse(invalid).success, false);
  }
  assert.equal(ItemMoveOptionParamsSchema.safeParse({ id: 'bad' }).success, false);
  assert.equal(ItemMoveOptionParamsSchema.parse({ id }).id, id);
});
