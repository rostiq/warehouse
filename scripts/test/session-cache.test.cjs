const { test } = require('node:test');
const assert = require('node:assert/strict');

const authKey = ['warehouse', 'auth'];
const privateKey = ['warehouse', 'locations'];
const publicKey = ['stage-demo-availability'];
const privateQueries = { queryKey: ['warehouse'], predicate: (query) => query.queryKey[1] !== 'auth' };

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function fixtureUser(id) {
  return { id, name: 'Synthetic user', email: id+'@example.test', role: 'admin', isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}

test('logout aborts stale auth and private queries and never restores the old user', async () => {
  const { QueryClient } = await import('@tanstack/react-query');
  const { replaceSessionState } = await import('../../apps/web/src/queries/session-cache.ts');
  const client = new QueryClient();
  const old = fixtureUser('old');
  client.setQueryData(authKey, old);
  client.setQueryData(privateKey, ['old private data']);
  client.setQueryData(publicKey, true);
  const authResponse = deferred(), locationResponse = deferred();
  let authAborted = false, locationAborted = false;
  const pendingAuth = client.fetchQuery({
    queryKey: authKey, queryFn: ({ signal }) => {
      signal.addEventListener('abort', () => { authAborted = true; });
      return authResponse.promise;
    },
  }).catch(() => undefined);
  const pendingPrivate = client.fetchQuery({
    queryKey: privateKey, queryFn: ({ signal }) => {
      signal.addEventListener('abort', () => { locationAborted = true; });
      return locationResponse.promise;
    },
  }).catch(() => undefined);
  await replaceSessionState(client, authKey, privateQueries, null);
  assert.equal(authAborted, true);
  assert.equal(locationAborted, true);
  authResponse.resolve(old);
  locationResponse.resolve(['late private response']);
  await Promise.all([pendingAuth, pendingPrivate]);
  assert.equal(client.getQueryData(authKey), null);
  assert.equal(client.getQueryData(privateKey), undefined);
  assert.equal(client.getQueryData(publicKey), true);
  client.clear();
});

test('login replaces an old session and ignores a late unauthorized or previous-user result', async () => {
  const { QueryClient } = await import('@tanstack/react-query');
  const { replaceSessionState } = await import('../../apps/web/src/queries/session-cache.ts');
  for (const late of [null, fixtureUser('old')]) {
    const client = new QueryClient();
    const next = fixtureUser('new');
    client.setQueryData(authKey, fixtureUser('old'));
    client.setQueryData(privateKey, ['old private data']);
    const delayed = deferred();
    const pending = client.fetchQuery({ queryKey: authKey, queryFn: () => delayed.promise }).catch(() => undefined);
    await replaceSessionState(client, authKey, privateQueries, next);
    delayed.resolve(late);
    await pending;
    assert.deepEqual(client.getQueryData(authKey), next);
    assert.equal(client.getQueryData(privateKey), undefined);
    client.clear();
  }
});
