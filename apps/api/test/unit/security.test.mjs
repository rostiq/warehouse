import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { API_ERROR_CODE, HTTP_SECURITY_HEADERS } from '@warehouse/shared';
import { createCsrfGuard, privateApiHeaders, securityHeaders } from '../../src/middleware/security.ts';

test('unsafe requests respect origin and Fetch Metadata while JSON API clients work', async (t) => {
  const trusted = 'https://warehouse.example.test';
  const app = express();
  app.use(securityHeaders, privateApiHeaders, createCsrfGuard(new Set([trusted])));
  app.use((_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;

  for (const headers of [
    { Origin: trusted, 'Sec-Fetch-Site': 'same-origin' },
    { Referer: trusted + '/app' },
    { 'Content-Type': 'application/json; charset=utf-8' },
    { 'Sec-Fetch-Site': 'same-origin' },
  ]) {
    assert.equal((await fetch(url, { method: 'POST', headers })).status, 200);
  }
  for (const headers of [
    {},
    { Origin: 'null' },
    { Origin: trusted + '.invalid', 'Content-Type': 'application/json' },
    { Origin: trusted, 'Sec-Fetch-Site': 'cross-site' },
    { 'Sec-Fetch-Site': 'same-site', 'Content-Type': 'application/json' },
    { Referer: 'https://foreign.example.test/', 'Content-Type': 'application/json' },
    { 'Content-Type': 'text/plain' },
  ]) {
    const response = await fetch(url, { method: 'POST', headers });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, API_ERROR_CODE.CSRF_REJECTED);
  }
  const read = await fetch(url, { headers: { Origin: 'https://foreign.example.test' } });
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('cache-control'), 'no-store');
  for (const [name, value] of Object.entries(HTTP_SECURITY_HEADERS)) {
    assert.equal(read.headers.get(name), value);
  }
});
