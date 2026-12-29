import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { createRequestLog } from '../../src/middleware/request-log.ts';

test('request metrics use only documented route labels and never log user data', (t) => {
  const logged = [];
  t.mock.method(console, 'log', message => logged.push(JSON.parse(message)));
  t.mock.method(console, 'error', message => logged.push(JSON.parse(message)));
  const middleware = createRequestLog(['/api/items/level', '/api/auth/login']);
  function simulate(path, statusCode) {
    const headers = {};
    const response = Object.assign(new EventEmitter(), {
      statusCode, locals: {}, setHeader(name, value) { headers[name] = value; },
    });
    let called = false;
    middleware({
      path, method: 'GET', originalUrl: path + '?search=private-query-value',
      headers: { cookie: 'private-cookie-value' }, body: { password: 'private-body-value' },
    }, response, () => { called = true; });
    assert.equal(called, true);
    response.emit('finish');
    assert.equal(headers['X-Request-Id'], response.locals.requestId);
  }
  simulate('/api/items/level', 200);
  simulate('/api/auth/login/', 401);
  simulate('/api/items/private-unknown-path', 404);
  simulate('/api/docs/private-unrecognized-asset', 500);
  assert.deepEqual(logged.map(event => event.route), ['/api/items/level', '/api/auth/login', 'other', '/api/docs']);
  assert.deepEqual(logged.map(event => event.status), [200, 401, 404, 500]);
  assert.ok(logged.every(event => Number.isFinite(event.durationMs) && event.durationMs >= 0));
  for (const value of ['private-query-value','private-cookie-value','private-body-value','private-unknown-path','private-unrecognized-asset']) {
    assert.equal(JSON.stringify(logged).includes(value), false);
  }
});
