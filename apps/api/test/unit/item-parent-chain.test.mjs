import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasParentItemCycle, MAX_ITEM_HIERARCHY_DEPTH } from '../../src/services/item-parent-chain.ts';

function makeChain(length) {
  const rows = Array.from({ length }, (_, i) => ({
    id: String(i), parentItemId: i + 1 < length ? String(i + 1) : null,
  }));
  const visits = [];
  const find = async id => {
    visits.push(id);
    return rows.find(row => row.id === id) ?? null;
  };
  return { rows, visits, find };
}

test('already loaded root parent performs no redundant ancestry lookup', async () => {
  const { rows, visits, find } = makeChain(1);
  assert.equal(await hasParentItemCycle(rows[0], find), false);
  assert.deepEqual(visits, []);
});

test('nested chain visits each additional ancestor exactly once', async () => {
  const { rows, visits, find } = makeChain(10);
  assert.equal(await hasParentItemCycle(rows[0], find), false);
  assert.deepEqual(visits, rows.slice(1).map(row => row.id));
});

test('cycles and the existing hierarchy depth boundary remain rejected', async () => {
  const valid = makeChain(MAX_ITEM_HIERARCHY_DEPTH - 1);
  assert.equal(await hasParentItemCycle(valid.rows[0], valid.find), false);
  const deep = makeChain(MAX_ITEM_HIERARCHY_DEPTH);
  assert.equal(await hasParentItemCycle(deep.rows[0], deep.find), true);
  assert.equal(deep.visits.length, MAX_ITEM_HIERARCHY_DEPTH - 1);
  const cycle = makeChain(2);
  cycle.rows[1].parentItemId = cycle.rows[0].id;
  assert.equal(await hasParentItemCycle(cycle.rows[0], cycle.find), true);
  assert.deepEqual(cycle.visits, [cycle.rows[1].id]);
  const self = makeChain(1);
  self.rows[0].parentItemId = self.rows[0].id;
  assert.equal(await hasParentItemCycle(self.rows[0], self.find), true);
  assert.deepEqual(self.visits, []);
});
