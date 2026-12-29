import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { planSummary } from './query-plan-summary.mjs';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
assert.ok(databaseUrl, 'Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
const database = new URL(databaseUrl);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
assert.equal(database.pathname, '/warehouse_test');

const ROW_COUNT = 60_000;
const LOCATION_COUNT = 100;
const TABLE = 'item_search_benchmark';
const LOCATION_INDEX = 'item_search_benchmark_location_idx';
const LOCATION_ORDER_INDEX = 'item_search_benchmark_location_created_idx';
const SKU_TRIGRAM_INDEX = 'item_search_benchmark_sku_trgm_idx';
const NAME_TRIGRAM_INDEX = 'item_search_benchmark_name_trgm_idx';
const location = '1'.padStart(36, '0');

function searchQuery({ search, locationId }) {
  const params = [];
  const conditions = [];
  if (locationId !== undefined) {
    params.push(locationId);
    conditions.push(`"locationId" = $${params.length}`);
  }
  if (search !== undefined) {
    params.push(`%${search}%`);
    const pattern = '$' + params.length;
    conditions.push(`("sku" LIKE ${pattern} OR "name" LIKE ${pattern})`);
  }
  return {
    text: `SELECT "id", "sku", "name", "locationId", "createdAt" FROM pg_temp.${TABLE}
      WHERE ${conditions.join(' AND ')} ORDER BY "createdAt" DESC`,
    values: params,
  };
}

test('compare substring and location query plans on disposable synthetic inventory', async (t) => {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL statement_timeout = '15s'");
    await client.query(`CREATE TEMP TABLE ${TABLE} ON COMMIT DROP AS
      SELECT "id", "sku", "name", "locationId", "createdAt" FROM "Item" WITH NO DATA`);
    await client.query(`ALTER TABLE pg_temp.${TABLE} ADD PRIMARY KEY ("id")`);
    await client.query(`CREATE UNIQUE INDEX ON pg_temp.${TABLE} ("sku")`);
    await client.query(`CREATE INDEX ${LOCATION_INDEX} ON pg_temp.${TABLE} ("locationId")`);
    await client.query(`INSERT INTO pg_temp.${TABLE} ("id", "sku", "name", "locationId", "createdAt")
      SELECT lpad(n::text, 36, '0'),
        'SKU-' || lpad(n::text, 6, '0') || CASE WHEN n % 1000 = 0 THEN '-RARE' ELSE '' END,
        CASE WHEN n % 997 = 0 THEN 'RARE sensor ' WHEN n % 3 = 0 THEN 'Sensor ' ELSE 'Component ' END || n,
        lpad(((n % $2::integer) + 1)::text, 36, '0'),
        TIMESTAMP '2026-01-01' + n * INTERVAL '1 second'
      FROM generate_series(1, $1::integer) AS n`, [ROW_COUNT, LOCATION_COUNT]);
    await client.query(`ANALYZE pg_temp.${TABLE}`);

    const queries = [
      ['rare substring', { search: 'RARE' }],
      ['common substring', { search: 'Sensor' }],
      ['short substring', { search: 'S' }],
      ['case-sensitive no match', { search: 'rare' }],
      ['location only', { locationId: location }],
      ['location and rare substring', { locationId: location, search: 'RARE' }],
      ['location and common substring', { locationId: location, search: 'Sensor' }],
    ].map(([name, filters]) => [name, searchQuery(filters)]);

    async function sample(query) {
      const { rows } = await client.query(query);
      const explain = await client.query({ text: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + query.text,
        values: query.values });
      return { ids: rows.map(({ id }) => id), plan: planSummary(explain.rows[0]['QUERY PLAN']) };
    }

    const baseline = [];
    for (const [, query] of queries) baseline.push(await sample(query));
    assert.ok(baseline[0].ids.length > 0 && baseline[0].ids.length < ROW_COUNT / 100);
    assert.ok(baseline[1].ids.length > ROW_COUNT / 4);
    assert.equal(baseline[2].ids.length, ROW_COUNT);
    assert.equal(baseline[3].ids.length, 0);
    assert.equal(baseline[4].ids.length, ROW_COUNT / LOCATION_COUNT);

    await client.query(`CREATE INDEX ${LOCATION_ORDER_INDEX} ON pg_temp.${TABLE} ("locationId", "createdAt")`);
    await client.query(`ANALYZE pg_temp.${TABLE}`);
    const locationOrdered = [];
    for (const [, query] of queries) locationOrdered.push(await sample(query));

    await client.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await client.query(`CREATE INDEX ${SKU_TRIGRAM_INDEX} ON pg_temp.${TABLE} USING GIN ("sku" gin_trgm_ops)`);
    await client.query(`CREATE INDEX ${NAME_TRIGRAM_INDEX} ON pg_temp.${TABLE} USING GIN ("name" gin_trgm_ops)`);
    await client.query(`ANALYZE pg_temp.${TABLE}`);

    for (const [index, [name, query]] of queries.entries()) {
      const trigram = await sample(query);
      assert.deepEqual(locationOrdered[index].ids, baseline[index].ids, name);
      assert.deepEqual(trigram.ids, baseline[index].ids, name);
      t.diagnostic(JSON.stringify({ name, rows: ROW_COUNT, matches: trigram.ids.length,
        baseline: baseline[index].plan, locationOrdered: locationOrdered[index].plan, trigram: trigram.plan }));
    }
    const sizes = await client.query('SELECT relname, pg_relation_size(oid)::integer AS bytes FROM pg_class WHERE relnamespace = pg_my_temp_schema() AND relname = ANY($1::text[]) ORDER BY relname',
      [[LOCATION_ORDER_INDEX, SKU_TRIGRAM_INDEX, NAME_TRIGRAM_INDEX]]);
    t.diagnostic(JSON.stringify({ indexSizes: sizes.rows }));
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
  }
});
