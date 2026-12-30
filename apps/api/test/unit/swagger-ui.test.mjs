import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { createSwaggerUiRouter } from '../../src/lib/swagger-ui.ts';

test('Swagger UI serves only local assets and a read-only configuration', async (t) => {
  const app = express();
  app.use('/api/docs', createSwaggerUiRouter());
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  for (const path of ['/api/docs', '/api/docs/']) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/);
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    const html = await response.text();
    assert.match(html, /id="swagger-ui"/);
    assert.match(html, /href="\/api\/docs\/swagger-ui\.css"/);
    assert.match(html, /src="\/api\/docs\/swagger-ui-bundle\.js"/);
    assert.match(html, /src="\/api\/docs\/init\.js"/);
    assert.doesNotMatch(html, /(?:src|href)="https?:\/\//);
  }

  const init = await fetch(origin + '/api/docs/init.js');
  assert.equal(init.status, 200);
  const script = await init.text();
  const options = JSON.parse(script.slice('SwaggerUIBundle('.length, -2));
  assert.equal(options.url, '/api/openapi.json');
  assert.deepEqual(options.supportedSubmitMethods, ['get']);
  assert.equal(options.validatorUrl, null);
  assert.equal(options.queryConfigEnabled, false);
  assert.equal(options.persistAuthorization, false);

  for (const [asset, type] of [
    ['swagger-ui.css', /text\/css/],
    ['swagger-ui-bundle.js', /javascript/],
  ]) {
    const response = await fetch(origin + '/api/docs/' + asset);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), type);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  assert.equal((await fetch(origin + '/api/docs/package.json')).status, 404);
});
