import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isUniqueConstraintViolation, UNIQUE_CONSTRAINT } from '../../src/prisma/unique-constraint.ts';

test('recognizes only the expected PostgreSQL unique constraint', () => {
  for (const constraint of Object.values(UNIQUE_CONSTRAINT)) {
    const error = { code: '23505', constraint };
    assert.equal(isUniqueConstraintViolation(error, constraint), true);
    for (const other of Object.values(UNIQUE_CONSTRAINT).filter((value) => value !== constraint)) {
      assert.equal(isUniqueConstraintViolation(error, other), false);
    }
  }
});

test('recognizes a PostgreSQL error wrapped by the ORM via cause', () => {
  const inner = { code: '23505', constraint: UNIQUE_CONSTRAINT.ITEM_SKU };
  assert.equal(isUniqueConstraintViolation(new Error('ORM failure', { cause: new Error('Driver failure', { cause: inner }) }), UNIQUE_CONSTRAINT.ITEM_SKU), true);
});

test('does not misclassify other SQLSTATEs, missing metadata or message text', () => {
  const constraint = UNIQUE_CONSTRAINT.ITEM_SKU;
  for (const error of [null, undefined, '23505', new Error('duplicate key violates Item_sku_key'), { code: '23503', constraint }, { code: '23505' }, { constraint }, { code: '23505', constraint: 'Item_pkey' }]) {
    assert.equal(isUniqueConstraintViolation(error, constraint), false);
  }
});

test('terminates on cyclic error causes', () => {
  const cyclic = {};
  cyclic.cause = cyclic;
  assert.equal(isUniqueConstraintViolation(cyclic, UNIQUE_CONSTRAINT.ITEM_SKU), false);
});
