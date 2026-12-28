const { test } = require('node:test');
const assert = require('node:assert/strict');

const env = {
  WAREHOUSE_STAGE: '1',
  STAGE_DATABASE_URL: 'postgresql://fake:fake@ep-example.eu-central-1.aws.neon.tech/warehouse_stage?sslmode=require',
  SESSION_SECRET: 'x'.repeat(32),
  STAGE_ADMIN_PASSWORD: 'y'.repeat(16),
};

test('stage accepts only isolated TLS database configuration', async () => {
  const { stageEnv } = await import('../../apps/api/stage.mjs');
  const result = stageEnv(env);
  assert.equal(result.DATABASE_URL, env.STAGE_DATABASE_URL);
  assert.equal(result.NODE_ENV, 'production');
  assert.equal(result.CORS_ORIGIN, 'https://stage.reservoir.pp.ua');
  for (const update of [
    { WAREHOUSE_STAGE: undefined },
    { STAGE_DATABASE_URL: undefined },
    { STAGE_DATABASE_URL: env.STAGE_DATABASE_URL.replace('warehouse_stage', 'warehouse') },
    { STAGE_DATABASE_URL: env.STAGE_DATABASE_URL.replace('sslmode=require','sslmode=disable') },
    { STAGE_DATABASE_URL: env.STAGE_DATABASE_URL.replace('ep-example.', 'ep-example-pooler.') },
    { STAGE_DATABASE_URL: env.STAGE_DATABASE_URL.replace('aws.neon.tech', 'example.com') },
    { DATABASE_URL: 'postgresql://production' },
    { SESSION_SECRET: 'short' },
    { STAGE_ADMIN_PASSWORD: 'short' },
  ]) {
    assert.throws(() => stageEnv({ ...env, ...update }));
  }
});
