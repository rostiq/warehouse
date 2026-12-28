import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CreateStockMoveSchema } from '../dist/index.js';

const itemId = '11111111-1111-4111-8111-111111111111';
const fromLocationId = '22222222-2222-4222-8222-222222222222';
const toLocationId = '33333333-3333-4333-8333-333333333333';
const base = { itemId, quantity: 1 };

test('accepts receipt, dispatch and transfer', () => {
  for (const endpoints of [{ toLocationId }, { fromLocationId }, { fromLocationId, toLocationId }]) {
    assert.equal(CreateStockMoveSchema.safeParse({ ...base, ...endpoints }).success, true);
  }
});

test('requires at least one endpoint and different transfer endpoints', () => {
  for (const endpoints of [{}, { fromLocationId: null, toLocationId: null },
    { fromLocationId, toLocationId: fromLocationId }]) {
    assert.equal(CreateStockMoveSchema.safeParse({ ...base, ...endpoints }).success, false);
  }
});

test('rejects zero, negative, non-finite and nonnumeric quantities', () => {
  for (const quantity of [0, -1, Infinity, NaN, '1']) {
    assert.equal(CreateStockMoveSchema.safeParse({ ...base, toLocationId, quantity }).success, false);
  }
});

test('rejects invalid item/location identifiers and oversized notes', () => {
  for (const patch of [{ itemId: 'invalid' }, { toLocationId: 'invalid' }, { note: 'x'.repeat(501) }]) {
    assert.equal(CreateStockMoveSchema.safeParse({ ...base, toLocationId, ...patch }).success, false);
  }
});
