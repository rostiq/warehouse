const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, request } = require('node:http');
const { once } = require('node:events');
const { mkdtemp, mkdir, writeFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

async function listen(t, server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function fixture(t, options = {}) {
  const { createWebServer } = await import('../../apps/web/server.mjs');
  const distDir = await mkdtemp(join(tmpdir(), 'warehouse-web-test-'));
  t.after(() => rm(distDir, { recursive: true, force: true }));
  await mkdir(join(distDir, 'assets'));
  await writeFile(join(distDir, 'index.html'), '<html>Warehouse</html>');
  await writeFile(join(distDir, 'assets', 'app.js'), 'console.log("app");');
  return listen(t, createWebServer({ distDir, apiOrigin: '', ...options }));
}

function send(origin, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(origin, { path, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString(),
      }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('static server serves files, SPA routes and HEAD without a body', async (t) => {
  const { WEB_CONTENT_SECURITY_POLICY } = await import('@warehouse/shared');
  const origin = await fixture(t);
  const asset = await send(origin, '/assets/app.js');
  assert.equal(asset.status, 200);
  assert.equal(asset.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(asset.headers['x-content-type-options'], 'nosniff');
  assert.equal(asset.body, 'console.log("app");');
  for (const path of ['/', '/login', '/app/items', '/apix']) {
    const response = await send(origin, path);
    assert.equal(response.status, 200);
    assert.equal(response.body, '<html>Warehouse</html>');
    assert.equal(response.headers['content-security-policy'], WEB_CONTENT_SECURITY_POLICY);
  }
  const head = await send(origin, '/assets/app.js', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(Number(head.headers['content-length']), Buffer.byteLength(asset.body));
});

test('missing assets and unsupported static methods do not serve SPA HTML', async (t) => {
  const origin = await fixture(t);
  for (const path of ['/assets/missing.js', '/favicon.ico', '/assets/missing']) {
    assert.equal((await send(origin, path)).status, 404);
  }
  const response = await send(origin, '/login', { method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.allow, 'GET, HEAD');
});

test('malformed and ambiguous request paths are rejected without stopping the server', async (t) => {
  const origin = await fixture(t);
  for (const path of ['/bad%ZZ', '/%00', '/%2e%2e/file', '/api%2fready', '//other.test/api', '/api/../ready', '/api\\ready']) {
    assert.equal((await send(origin, path)).status, 400, path);
  }
  assert.equal((await send(origin, '/')).status, 200);
});

test('proxy preserves method, query, body, cookies and origin while filtering connection headers', async (t) => {
  const upstream = await listen(t, createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    res.writeHead(201, {
      'Content-Type': 'application/json',
      'Set-Cookie': ['first=1; HttpOnly', 'second=2; HttpOnly'],
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'",
      Connection: 'X-Upstream-Only',
      'X-Upstream-Only': 'remove',
      'X-Frame-Options': 'SAMEORIGIN',
    });
    res.end(JSON.stringify({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString() }));
  }));
  const origin = await fixture(t, { apiOrigin: upstream });
  const body = '{"quantity":2}';
  const response = await send(origin, '/api/items?query=a%2Fb&sort=asc', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      Cookie: 'session=test',
      Origin: 'https://example.test',
      Host: 'client.example.test',
      Connection: 'X-Client-Only, Keep-Alive',
      'X-Client-Only': 'remove',
      Forwarded: 'for=127.0.0.1',
      'X-Forwarded-For': '127.0.0.1',
      'X-Forwarded-Host': 'client.example.test',
      'Proxy-Authorization': 'test',
    },
    body,
  });
  assert.equal(response.status, 201);
  assert.equal(response.headers['content-security-policy'], "default-src 'none'");
  const received = JSON.parse(response.body);
  assert.equal(received.method, 'POST');
  assert.equal(received.url, '/api/items?query=a%2Fb&sort=asc');
  assert.equal(received.body, body);
  assert.equal(received.headers.cookie, 'session=test');
  assert.equal(received.headers.origin, 'https://example.test');
  assert.equal(received.headers.host, new URL(upstream).host);
  for (const name of ['x-client-only', 'forwarded', 'x-forwarded-for', 'x-forwarded-host', 'proxy-authorization']) {
    assert.equal(received.headers[name], undefined, name);
  }
  assert.deepEqual(response.headers['set-cookie'], ['first=1; HttpOnly', 'second=2; HttpOnly']);
  assert.equal(response.headers['x-upstream-only'], undefined);
  assert.equal(response.headers['x-frame-options'], 'DENY');
  assert.equal(response.headers['cache-control'], 'no-store');
});

test('proxy routes the exact API root and forwards chunked request bodies', async (t) => {
  const upstream = await listen(t, createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    res.end(`${req.url}:${Buffer.concat(chunks)}`);
  }));
  const origin = await fixture(t, { apiOrigin: upstream });
  assert.equal((await send(origin, '/api')).body, '/api:');
  const response = await send(origin, '/api/items', {
    method: 'POST',
    headers: { 'Transfer-Encoding': 'chunked' },
    body: 'payload',
  });
  assert.equal(response.body, '/api/items:payload');
});

test('invalid or unconfigured API origins return a controlled gateway error', async (t) => {
  for (const apiOrigin of ['', 'not-a-url', 'ftp://example.test', 'http://example.test/path', 'http://user:pass@example.test']) {
    const origin = await fixture(t, { apiOrigin });
    const response = await send(origin, '/api/ready');
    assert.equal(response.status, 502);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal((await send(origin, '/')).status, 200);
  }
});

test('unavailable upstream returns 502 without exposing its address', async (t) => {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const upstream = `http://127.0.0.1:${server.address().port}`;
  await new Promise((resolve) => server.close(resolve));
  const origin = await fixture(t, { apiOrigin: upstream });
  const response = await send(origin, '/api/ready');
  assert.equal(response.status, 502);
  assert.deepEqual(JSON.parse(response.body), { error: 'Bad gateway' });
});

test('unresponsive upstream hits the deadline and connection is closed', { timeout: 5_000 }, async (t) => {
  let closed;
  const disconnected = new Promise((resolve) => { closed = resolve; });
  const upstream = await listen(t, createServer((req, res) => {
    res.on('close', closed);
  }));
  const origin = await fixture(t, { apiOrigin: upstream, upstreamTimeout: 250 });
  const response = await send(origin, '/api/ready');
  assert.equal(response.status, 504);
  assert.deepEqual(JSON.parse(response.body), { error: 'Gateway timeout' });
  await disconnected;
  assert.equal((await send(origin, '/')).status, 200);
});

test('truncated upstream responses are aborted instead of appending an error body', async (t) => {
  const upstream = await listen(t, createServer((req, res) => {
    res.writeHead(200, { 'Content-Length': 100 });
    res.write('partial');
    setTimeout(() => res.destroy(), 25);
  }));
  const origin = await fixture(t, { apiOrigin: upstream });
  await assert.rejects(send(origin, '/api/ready'));
  assert.equal((await send(origin, '/')).status, 200);
});

test('invalid framing metadata is rejected rather than relayed', async (t) => {
  const upstream = await listen(t, createServer((req, res) => {
    res.writeHead(200, { Connection: 'Content-Length', 'Content-Length': 3 });
    res.end('abc');
  }));
  const origin = await fixture(t, { apiOrigin: upstream });
  const requestResponse = await send(origin, '/api/items', {
    method: 'POST',
    headers: { Connection: 'Content-Length', 'Content-Length': 3 },
    body: 'abc',
  });
  assert.equal(requestResponse.status, 400);
  assert.equal((await send(origin, '/api/ready')).status, 502);
});

test('client disconnect cancels the upstream request', { timeout: 5_000 }, async (t) => {
  let opened;
  let closed;
  const connected = new Promise((resolve) => { opened = resolve; });
  const disconnected = new Promise((resolve) => { closed = resolve; });
  const upstream = await listen(t, createServer((req, res) => {
    res.on('close', closed);
    opened();
  }));
  const origin = await fixture(t, { apiOrigin: upstream });
  const req = request(origin, { path: '/api/ready' });
  req.on('error', () => {});
  req.end();
  await connected;
  req.destroy();
  await disconnected;
});

test('deadline also bounds a stalled response body', { timeout: 5_000 }, async (t) => {
  const upstream = await listen(t, createServer((req, res) => {
    res.writeHead(200, { 'Content-Length': 100 });
    res.write('partial');
  }));
  const origin = await fixture(t, { apiOrigin: upstream, upstreamTimeout: 250 });
  await assert.rejects(send(origin, '/api/ready'));
  assert.equal((await send(origin, '/')).status, 200);
});
