import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { ITEM_LEVEL_PAGE_SIZE } from '@warehouse/shared';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');

const ROOT_COUNT = 30_000;
const CHILD_COUNT = 30_000;
const PARENT_COUNT = 10;
const PAGE_LIMIT = ITEM_LEVEL_PAGE_SIZE.DEFAULT + 1;
const TABLE = 'item_level_benchmark';
const BASE_INDEX = 'item_level_benchmark_parent_idx';
const CANDIDATE_INDEX = 'item_level_benchmark_parent_created_id_idx';
const ROOT_INDEX = 'item_level_benchmark_root_created_id_idx';

function pageQuery(parentId, cursor) {
  const params = [];
  let predicate = '"parentItemId" IS NULL';
  if (parentId !== null) {
    params.push(parentId);
    predicate = '"parentItemId" = $1';
  }
  if (cursor) {
    params.push(cursor.createdAt, cursor.id);
    const time = '$' + (params.length - 1);
    const id = '$' + params.length;
    predicate += ` AND ("createdAt" < ${time} OR ("createdAt" = ${time} AND "id" < ${id}))`;
  }
  params.push(PAGE_LIMIT);
  return {
    text: `SELECT * FROM pg_temp.${TABLE} WHERE ${predicate}
      ORDER BY "createdAt" DESC, "id" DESC LIMIT $${params.length}`,
    values: params,
  };
}

function planSummary(explain) {
  const { Plan: plan, 'Execution Time': executionMs } = explain[0];
  const nodes = [];
  function visit(node) {
    nodes.push({
      type: node['Node Type'],
      index: node['Index Name'],
      rows: node['Actual Rows'],
    });
    for (const child of node.Plans ?? []) visit(child);
  }
  visit(plan);
  return {
    executionMs,
    localBlocks: (plan['Local Hit Blocks'] ?? 0) + (plan['Local Read Blocks'] ?? 0),
    nodes,
  };
}

test('measure sibling pagination over synthetic data with and without composite index', async (t) => {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL statement_timeout = '15s'");
    await client.query(`CREATE TEMP TABLE ${TABLE} ON COMMIT DROP AS
      SELECT "id", "parentItemId", "createdAt", "name" FROM "Item" WITH NO DATA`);
    await client.query(`ALTER TABLE pg_temp.${TABLE} ADD PRIMARY KEY ("id")`);
    await client.query(`CREATE INDEX ${BASE_INDEX} ON pg_temp.${TABLE} ("parentItemId")`);
    await client.query(`INSERT INTO pg_temp.${TABLE} ("id", "parentItemId", "createdAt", "name")
      SELECT lpad(n::text, 36, '0'),
        CASE WHEN n <= $1 THEN NULL ELSE lpad((((n - 1) % $2::integer) + 1)::text, 36, '0') END,
        TIMESTAMP '2026-01-01' + (n / 10) * INTERVAL '1 second',
        'Synthetic item ' || n
      FROM generate_series(1, $1::integer + $3::integer) AS n`,
    [ROOT_COUNT, PARENT_COUNT, CHILD_COUNT]);
    await client.query(`ANALYZE pg_temp.${TABLE}`);

    const parentId = '1'.padStart(36, '0');
    const rootPage = await client.query(pageQuery(null));
    const childPage = await client.query(pageQuery(parentId));
    assert.equal(rootPage.rowCount, PAGE_LIMIT);
    assert.equal(childPage.rowCount, PAGE_LIMIT);
    const queries = [
      ['roots', pageQuery(null)],
      ['roots after cursor', pageQuery(null, rootPage.rows[PAGE_LIMIT - 2])],
      ['children', pageQuery(parentId)],
      ['children after cursor', pageQuery(parentId, childPage.rows[PAGE_LIMIT - 2])],
    ];

    async function sample(query) {
      const { rows } = await client.query(query);
      const explain = await client.query({
        text: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + query.text,
        values: query.values,
      });
      return {
        ids: rows.map(({ id }) => id),
        plan: planSummary(explain.rows[0]['QUERY PLAN']),
      };
    }

    const baseline = [];
    for (const [, query] of queries) baseline.push(await sample(query));
    await client.query(`CREATE INDEX ${CANDIDATE_INDEX} ON pg_temp.${TABLE} ("parentItemId", "createdAt", "id")`);
    await client.query(`ANALYZE pg_temp.${TABLE}`);

    const candidates = [];
    for (const [index, [name, query]] of queries.entries()) {
      const candidate = await sample(query);
      candidates.push(candidate);
      assert.equal(candidate.ids.length, PAGE_LIMIT);
      assert.deepEqual(candidate.ids, baseline[index].ids, name);
      t.diagnostic(JSON.stringify({ name, rows: ROOT_COUNT + CHILD_COUNT,
        baseline: baseline[index].plan, candidate: candidate.plan }));
    }

    await client.query(`CREATE INDEX ${ROOT_INDEX} ON pg_temp.${TABLE} ("createdAt", "id") WHERE "parentItemId" IS NULL`);
    await client.query(`ANALYZE pg_temp.${TABLE}`);
    for (const [index, [name, query]] of queries.entries()) {
      const rootPartialIndex = await sample(query);
      assert.deepEqual(rootPartialIndex.ids, baseline[index].ids, name);
      t.diagnostic(JSON.stringify({ name, rows: ROOT_COUNT + CHILD_COUNT,
        composite: candidates[index].plan, rootPartialIndex: rootPartialIndex.plan }));
    }
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
  }
});
