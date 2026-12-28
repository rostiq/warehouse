const assert = require('node:assert/strict');
const { test } = require('node:test');
const { monitorUrls, probeHealth, notifyIncident } = require('../health-monitor.cjs');

const url = 'https://reservoir.pp.ua/api/health';
const noWait = async () => {};

test('monitor always checks liveness and opts in to readiness', () => {
  assert.deepEqual(monitorUrls(false), [url]);
  assert.deepEqual(monitorUrls(true), [url, 'https://reservoir.pp.ua/api/ready']);
});

test('healthy endpoint succeeds without retries', async () => {
  const result = await probeHealth(url, {
    fetchImpl: async () => Response.json({ ok: true }), sleepImpl: noWait,
  });
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 1);
});

test('transient failure recovers on retry', async () => {
  let calls = 0;
  const result = await probeHealth(url, {
    fetchImpl: async () => ++calls === 1 ? new Response('', { status: 503 }) : Response.json({ ok: true }),
    sleepImpl: noWait,
  });
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
});

test('unexpected status, malformed payload and request failure exhaust retries', async () => {
  for (const fetchImpl of [
    async () => new Response('', { status: 503 }),
    async () => Response.json({ ok: false }),
    async () => new Response('not JSON', { status: 200 }),
    async () => { throw new Error('timeout'); },
  ]) {
    const result = await probeHealth(url, { fetchImpl, sleepImpl: noWait });
    assert.equal(result.ok, false);
    assert.equal(result.attempts, 3);
  }
});

function mockGithub(issues = []) {
  const calls = [];
  const method = (name) => async (data) => calls.push({ name, data });
  return {
    calls,
    github: {
      paginate: async () => issues,
      rest: { issues: { listForRepo: () => {}, create: method('create'), createComment: method('comment'), update: method('update') } },
    },
  };
}

const context = { repo: { owner: 'rostiq', repo: 'warehouse' }, runId: 1 };
const failure = [{ url, result: { ok: false, reason: 'unexpected_status', status: 503, attempts: 3 } }];
const success = [{ url, result: { ok: true } }];
const incident = { number: 42, user: { login: 'github-actions[bot]' }, body: '<!-- warehouse-health-monitor -->' };

test('incident is assigned once and repeated failures do not create duplicates', async () => {
  const first = mockGithub();
  assert.equal(await notifyIncident({ ...first, context, results: failure }), false);
  assert.deepEqual(first.calls.map(({ name }) => name), ['create']);
  assert.deepEqual(first.calls[0].data.assignees, ['rostiq']);
  const existing = mockGithub([incident]);
  assert.equal(await notifyIncident({ ...existing, context, results: failure }), false);
  assert.equal(existing.calls.length, 0);
});

test('recovery closes only monitor-owned incidents', async () => {
  const unrelated = { ...incident, number: 40, user: { login: 'rostiq' } };
  const existing = mockGithub([unrelated, incident]);
  assert.equal(await notifyIncident({ ...existing, context, results: success }), true);
  assert.deepEqual(existing.calls.map(({ name }) => name), ['comment', 'update']);
  assert.ok(existing.calls.every(({ data }) => data.issue_number === 42));
  const absent = mockGithub([unrelated]);
  assert.equal(await notifyIncident({ ...absent, context, results: success }), true);
  assert.equal(absent.calls.length, 0);
});
