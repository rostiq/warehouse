import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateStockTransition } from '../../src/services/stock-move-quantity.ts';

const item = { quantity: 10, locationId: 'source' };

test('receiving stock at its existing location increases quantity', () => {
  assert.deepEqual(calculateStockTransition(item, { quantity: 3, toLocationId: 'source' }),
    { ok: true, quantity: 13, locationId: 'source' });
});

test('an empty item may receive stock at another location', () => {
  assert.deepEqual(calculateStockTransition({ ...item, quantity: 0 }, { quantity: 3, toLocationId: 'destination' }),
    { ok: true, quantity: 3, locationId: 'destination' });
});

test('receiving into a different location cannot relocate an existing balance', () => {
  assert.deepEqual(calculateStockTransition(item, { quantity: 3, toLocationId: 'destination' }),
    { ok: false, reason: 'receipt_location_mismatch' });
});

test('dispatch decreases quantity without changing location', () => {
  assert.deepEqual(calculateStockTransition(item, { quantity: 3, fromLocationId: 'source' }),
    { ok: true, quantity: 7, locationId: 'source' });
});

test('dispatch of entire balance leaves zero stock', () => {
  assert.deepEqual(calculateStockTransition(item, { quantity: 10, fromLocationId: 'source' }),
    { ok: true, quantity: 0, locationId: 'source' });
});

test('transfer retains quantity and changes destination', () => {
  assert.deepEqual(calculateStockTransition(item, {
    quantity: 10, fromLocationId: 'source', toLocationId: 'destination',
  }), { ok: true, quantity: 10, locationId: 'destination' });
});

test('transfer must move the entire remaining balance', () => {
  assert.deepEqual(calculateStockTransition(item, {
    quantity: 3, fromLocationId: 'source', toLocationId: 'destination',
  }), { ok: false, reason: 'full_transfer_required' });
});

test('dispatch and transfer reject insufficient stock', () => {
  for (const toLocationId of [null, 'destination']) {
    assert.deepEqual(calculateStockTransition(item, {
      quantity: 11, fromLocationId: 'source', toLocationId,
    }), { ok: false, reason: 'insufficient_stock' });
  }
});

test('movement with no endpoints is rejected', () => {
  assert.deepEqual(calculateStockTransition(item, { quantity: 1 }),
    { ok: false, reason: 'to_location_not_found' });
});
