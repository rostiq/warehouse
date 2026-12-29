import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { CURSOR_PAGE_SIZE } from '@warehouse/shared';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');

const SYNTHETIC_ROWS = 60_000;
const PAGE_READ_LIMIT = CURSOR_PAGE_SIZE.DEFAULT + 1;
const DEEP_OFFSET = 40_000;
const ORDER = 'ORDER BY "createdAt" DESC, id DESC';
const FIRST_PAGE = 'SELECT * FROM stock_history_benchmark ' + ORDER + ' LIMIT $1';
const CURSOR_PAGE = 'SELECT * FROM stock_history_benchmark WHERE "createdAt" <= $1 AND ("createdAt" < $1 OR ("createdAt" = $1 AND id < $2)) ' + ORDER + ' LIMIT $3';

test('measure stock history order index on disposable synthetic rows', async () => {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`CREATE TEMP TABLE stock_history_benchmark (
      id character(36) PRIMARY KEY, "itemId" character(36) NOT NULL,
      "fromLocationId" character(36), "toLocationId" character(36),
      quantity float8 NOT NULL, note text, "performedById" character(36) NOT NULL,
      "createdAt" timestamptz(3) NOT NULL
    )`);
    await client.query(`
      INSERT INTO stock_history_benchmark
      SELECT md5(g::text)::uuid::text, md5((g % 1000)::text)::uuid::text,
        CASE WHEN g % 2 = 0 THEN md5((g % 10)::text)::uuid::text END,
        CASE WHEN g % 2 = 1 THEN md5((g % 10)::text)::uuid::text END,
        1, repeat('x', 48), md5((g % 12)::text)::uuid::text,
        timestamptz '2026-01-01T00:00:00Z' + (g / 8) * interval '1 second'
      FROM generate_series(1, $1::integer) AS g
    `, [SYNTHETIC_ROWS]);
    for (const field of ['itemId', 'fromLocationId', 'toLocationId', 'performedById']) {
      await client.query(`CREATE INDEX ON stock_history_benchmark ("${field}")`);
    }
    await client.query('ANALYZE stock_history_benchmark');
    const first = (await client.query(FIRST_PAGE, [PAGE_READ_LIMIT])).rows;
    const next = first[CURSOR_PAGE_SIZE.DEFAULT - 1];
    const deep = (await client.query('SELECT * FROM stock_history_benchmark ' + ORDER + ' LIMIT 1 OFFSET $1', [DEEP_OFFSET])).rows[0];
    const cases = [
      ['first', FIRST_PAGE, [PAGE_READ_LIMIT]],
      ['next', CURSOR_PAGE, [next.createdAt, next.id, PAGE_READ_LIMIT]],
      ['deep', CURSOR_PAGE, [deep.createdAt, deep.id, PAGE_READ_LIMIT]],
    ];
    async function runCases() {
      const results = {};
      for (const [name, sql, parameters] of cases) {
        const plan = (await client.query('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + sql, parameters)).rows[0]['QUERY PLAN'][0];
        const rows = (await client.query(sql, parameters)).rows;
        assert.equal(rows.length, PAGE_READ_LIMIT);
        results[name] = {
          ids: rows.map(({ id }) => id),
          localBlocks: (plan.Plan['Local Hit Blocks'] ?? 0) + (plan.Plan['Local Read Blocks'] ?? 0),
          executionMs: plan['Execution Time'],
        };
      }
      return results;
    }
    const baseline = await runCases();
    await client.query('CREATE INDEX stock_history_benchmark_order_idx ON stock_history_benchmark ("createdAt", id)');
    await client.query('ANALYZE stock_history_benchmark');
    const indexed = await runCases();
    for (const [name] of cases) assert.deepEqual(indexed[name].ids, baseline[name].ids);
    const { bytes } = (await client.query("SELECT pg_relation_size('stock_history_benchmark_order_idx') AS bytes")).rows[0];
    const stats = ({ localBlocks, executionMs }) => ({ localBlocks, executionMs });
    console.log(JSON.stringify({ benchmark: 'synthetic stock movement ordered page selection', rows: SYNTHETIC_ROWS,
      pageReadLimit: PAGE_READ_LIMIT, indexBytes: Number(bytes),
      cases: Object.fromEntries(cases.map(([name]) => [name, { baseline: stats(baseline[name]), indexed: stats(indexed[name]) }])) }));
  } finally {
    await client.end();
  }
});
