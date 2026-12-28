import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOpenApiDocument } from '../../src/lib/openapi.ts';

test('OpenAPI document describes protected stock movements and public readiness', () => {
  const document = createOpenApiDocument();
  assert.equal(document.openapi, '3.1.0');
  assert.deepEqual(document.security, [{ sessionCookie: [] }]);
  assert.deepEqual(document.paths['/ready'].get.security, []);
  assert.ok(document.paths['/stock-moves'].post.responses['400']);
  assert.equal(document.paths['/stock-moves'].post.requestBody.content['application/json'].schema.$ref,
    '#/components/schemas/CreateStockMove');
  assert.ok(document.components.schemas.CreateStockMove.properties.quantity.exclusiveMinimum === 0);
  assert.ok(document.components.schemas.CreateStockMove.required.includes('itemId'));
  assert.ok(document.components.schemas.StockMoveResponse.properties.stockMove);
});
