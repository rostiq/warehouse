import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { ITEM_LEVEL_PAGE_SIZE } from '@warehouse/shared';
import { planSummary } from './query-plan-summary.mjs';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');

const ROW_COUNT = 60_000;
const PARENT_COUNT = 10;
const PAGE_LIMIT = ITEM_LEVEL_PAGE_SIZE.DEFAULT + 1;
const DEEP_OFFSET = 40_000;
const TABLE = 'item_parent_options_benchmark';
const ORDER_INDEX = 'item_parent_options_benchmark_created_id_idx';

function pageQuery({ cursor, search, seekBound = false } = {}) {
  const values = [];
  const conditions = [];
  if (search !== undefined) {
    values.push(`%${search}%`);
    conditions.push(`("sku" LIKE $${values.length} OR "name" LIKE $${values.length})`);
  }
  if (cursor) {
    values.push(cursor.createdAt, cursor.id);
    const time = '$' + (values.length - 1);
    const id = '$' + values.length;
    conditions.push(`("createdAt" < ${time} OR ("createdAt" = ${time} AND "id" < ${id}))`);
    if (seekBound) conditions.push(`"createdAt" <= ${time}`);
  }
  values.push(PAGE_LIMIT);
  return {
    text: `SELECT "id", "sku", "name", "createdAt" FROM pg_temp.${TABLE}
      ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
      ORDER BY "createdAt" DESC, "id" DESC LIMIT $${values.length}`,
    values,
  };
}

test('measure stable parent option paging with and without a global ordering index', async (t) => {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL statement_timeout = '15s'");
    const indexes = await client.query(`SELECT access.amname, idx.indpred IS NULL AS is_global
      FROM pg_index AS idx
      JOIN pg_class AS tbl ON tbl.oid = idx.indrelid
      JOIN pg_namespace AS ns ON ns.oid = tbl.relnamespace
      JOIN pg_class AS index_relation ON index_relation.oid = idx.indexrelid
      JOIN pg_am AS access ON access.oid = index_relation.relam
      JOIN pg_attribute AS first_key ON first_key.attrelid = tbl.oid AND first_key.attnum = idx.indkey[0]
      JOIN pg_attribute AS second_key ON second_key.attrelid = tbl.oid AND second_key.attnum = idx.indkey[1]
      WHERE ns.nspname = 'public' AND tbl.relname = 'Item'
        AND idx.indisvalid AND idx.indisready AND idx.indnkeyatts = 2
        AND first_key.attname = 'createdAt' AND second_key.attname = 'id'`);
    assert.ok(indexes.rows.some(({ amname, is_global }) => amname === 'btree' && is_global),
      'migrations must create the global ordering index');
    assert.ok(indexes.rows.some(({ amname, is_global }) => amname === 'btree' && !is_global),
      'migrations must retain the partial ordering index for roots');
    await client.query(`CREATE TEMP TABLE ${TABLE} ON COMMIT DROP AS
      SELECT "id", "sku", "name", "createdAt", "parentItemId" FROM "Item" WITH NO DATA`);
    await client.query(`ALTER TABLE pg_temp.${TABLE} ADD PRIMARY KEY ("id")`);
    await client.query(`CREATE UNIQUE INDEX ON pg_temp.${TABLE} ("sku")`);
    await client.query(`CREATE INDEX ON pg_temp.${TABLE} ("parentItemId")`);
    await client.query(`CREATE INDEX ON pg_temp.${TABLE} ("parentItemId", "createdAt", "id")`);
    await client.query(`CREATE INDEX ON pg_temp.${TABLE} ("createdAt", "id") WHERE "parentItemId" IS NULL`);
    await client.query(`INSERT INTO pg_temp.${TABLE} ("id", "sku", "name", "createdAt", "parentItemId")
      SELECT lpad(n::text, 36, '0'), 'SKU-' || lpad(n::text, 6, '0'),
        CASE WHEN n % 997 = 0 THEN 'RARE sensor ' WHEN n % 3 = 0 THEN 'Sensor ' ELSE 'Component ' END || n,
        TIMESTAMP '2026-01-01' + (n / 10) * INTERVAL '1 second',
        CASE WHEN n <= $1::integer / 2 THEN NULL ELSE lpad((((n - 1) % $2::integer) + 1)::text, 36, '0') END
      FROM generate_series(1, $1::integer) AS n`, [ROW_COUNT, PARENT_COUNT]);
    await client.query(`ANALYZE pg_temp.${TABLE}`);

    const first = await client.query(pageQuery());
    const deep = await client.query(`SELECT "createdAt", "id" FROM pg_temp.${TABLE}
      ORDER BY "createdAt" DESC, "id" DESC OFFSET $1 LIMIT 1`, [DEEP_OFFSET]);
    const queries = [
      ['first options page', {}],
      ['next options page', { cursor: first.rows[PAGE_LIMIT - 2] }],
      ['deep options cursor', { cursor: deep.rows[0] }],
      ['rare search page', { search: 'RARE' }],
      ['common search page', { search: 'Sensor' }],
    ].map(([name, options]) => [
      name, pageQuery(options), options.cursor ? pageQuery({ ...options, seekBound: true }) : null,
    ]);

    async function sample(query) {
      const { rows } = await client.query(query);
      const explain = await client.query({ text: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + query.text,
        values: query.values });
      return { ids: rows.map(({ id }) => id), plan: planSummary(explain.rows[0]['QUERY PLAN']) };
    }

    const baseline = [];
    for (const [, query] of queries) baseline.push(await sample(query));
    assert.ok(baseline.every(({ ids }) => ids.length === PAGE_LIMIT));
    assert.ok(baseline[0].ids.slice(0, PAGE_LIMIT - 1).every((id) => !baseline[1].ids.includes(id)));

    await client.query(`CREATE INDEX ${ORDER_INDEX} ON pg_temp.${TABLE} ("createdAt", "id")`);
    await client.query(`ANALYZE pg_temp.${TABLE}`);
    for (const [index, [name, query, boundedQuery]] of queries.entries()) {
      const candidate = await sample(query);
      assert.deepEqual(candidate.ids, baseline[index].ids, name);
      const bounded = boundedQuery ? await sample(boundedQuery) : null;
      if (bounded) assert.deepEqual(bounded.ids, candidate.ids, name);
      t.diagnostic(JSON.stringify({ name, rows: ROW_COUNT, matches: candidate.ids.length,
        baseline: baseline[index].plan, candidate: candidate.plan, bounded: bounded?.plan }));
    }
    const sizes = await client.query('SELECT pg_relation_size(oid)::integer AS bytes FROM pg_class WHERE relnamespace = pg_my_temp_schema() AND relname = $1', [ORDER_INDEX]);
    t.diagnostic(JSON.stringify({ candidateIndexBytes: sizes.rows[0].bytes }));
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
  }
});
