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

test('stage demo registers only with isolated configuration and issues a limited secure session', async () => {
  const { registerStageDemo, STAGE_ADMIN_EMAIL } = await import('../../apps/api/stage.mjs');
  const routes = new Map();
  const app = { get: (path, handler) => routes.set('GET ' + path, handler),
    post: (path, handler) => routes.set('POST ' + path, handler) };
  let admin = { id: 'stage-id', email: STAGE_ADMIN_EMAIL, role: 'admin', isActive: true };
  let lookupCount = 0;
  let signed = [];
  const deps = {
    findAdmin: async () => { lookupCount += 1; return admin; },
    signSessionToken: (...args) => { signed.push(args); return 'signed-test-token'; },
    getSessionCookieOptions: () => ({ path: '/' }),
    cookieName: 'warehouse_session',
  };
  for (const invalid of [{ ...env, WAREHOUSE_STAGE: undefined },
    { ...env, DATABASE_URL: 'postgresql://production' }]) {
    assert.throws(() => registerStageDemo(app, invalid, deps));
    assert.equal(routes.size, 0);
  }
  registerStageDemo(app, env, deps);
  const request = async (method, path, headers = {}) => {
    const result = { status: 200, headers: {} };
    const res = { status(code) { result.status = code; return this; },
      setHeader(name, value) { result.headers[name] = value; },
      cookie(name, value, options) { result.cookie = { name, value, options }; },
      json(body) { result.body = body; return this; } };
    await routes.get(method + ' ' + path)({ get: name => headers[name],
      body: { email: 'not-stage@example.com', password: 'irrelevant' } }, res);
    return result;
  };
  const status = await request('GET', '/api/demo/status');
  assert.deepEqual(status.body, { enabled: true });
  assert.equal(status.headers['Cache-Control'], 'no-store');
  for (const headers of [{}, { origin: 'https://reservoir.pp.ua' },
    { origin: 'https://evil.invalid' },
    { origin: 'https://stage.reservoir.pp.ua', 'sec-fetch-site': 'cross-site' }]) {
    const rejected = await request('POST', '/api/demo/login', headers);
    assert.equal(rejected.status, 403);
    assert.equal(rejected.body.code, 'DEMO_UNAVAILABLE');
    assert.equal(rejected.cookie, undefined);
  }
  assert.equal(lookupCount, 0);
  const origin = { origin: 'https://stage.reservoir.pp.ua', 'sec-fetch-site': 'same-origin' };
  const accepted = await request('POST', '/api/demo/login', origin);
  assert.equal(accepted.status, 200);
  assert.deepEqual(accepted.body, { ok: true });
  assert.deepEqual(signed, [['stage-id', 'admin', 3600]]);
  assert.deepEqual(accepted.cookie, { name: 'warehouse_session', value: 'signed-test-token',
    options: { path: '/', secure: true, httpOnly: true, sameSite: 'lax', maxAge: 3600000 } });
  assert.equal(accepted.headers['Cache-Control'], 'no-store');
  const secondary = await request('POST', '/api/demo/login', { origin: 'https://warehouse-stage.onrender.com' });
  assert.equal(secondary.status, 200);
  for (const invalid of [null, { ...admin, isActive: false }, { ...admin, role: 'staff' },
    { ...admin, email: 'other@warehouse.local' }]) {
    admin = invalid;
    const rejected = await request('POST', '/api/demo/login', origin);
    assert.equal(rejected.status, 503);
    assert.equal(rejected.body.code, 'DEMO_UNAVAILABLE');
    assert.equal(rejected.cookie, undefined);
  }
  assert.equal(signed.length, 2);
});

test('stage readiness publishes only the validated public Render commit SHA', async () => {
  const { stageResponseHeaders } = await import('../../apps/api/stage.mjs');
  const { WEB_CONTENT_SECURITY_POLICY } = await import('@warehouse/shared');
  const commit = 'a'.repeat(40);
  const headersFor = (path, renderCommit) => {
    const headers = {};
    let nextCalls = 0;
    stageResponseHeaders({ ...env, RENDER_GIT_COMMIT: renderCommit }, WEB_CONTENT_SECURITY_POLICY)(
      { path }, { setHeader: (key, value) => { headers[key] = value; } },
      () => { nextCalls += 1; },
    );
    assert.equal(nextCalls, 1);
    return headers;
  };
  assert.deepEqual(headersFor('/api/ready', commit), {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'no-store',
    'X-Reservoir-Revision': commit,
  });
  for (const path of ['/', '/app', '/login', '/apix']) {
    assert.deepEqual(headersFor(path, commit), {
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': WEB_CONTENT_SECURITY_POLICY,
    });
  }
  assert.deepEqual(headersFor('/api/docs', commit), { 'X-Robots-Tag': 'noindex, nofollow' });
  for (const invalid of [undefined, '', 'short', 'secret-that-must-not-be-exposed', 'b'.repeat(40) + '\n']) {
    assert.deepEqual(headersFor('/api/ready', invalid), {
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'no-store',
    });
  }
});
