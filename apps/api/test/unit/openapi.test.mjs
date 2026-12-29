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

test('OpenAPI documents coded domain and structured validation errors', () => {
  const document = createOpenApiDocument();
  const errors = document.components.schemas.Error.anyOf;
  assert.equal(errors.length, 2);
  assert.ok(errors.some((branch) => branch.properties.code.enum?.includes('SKU_TAKEN')));
  assert.ok(errors.some((branch) => branch.properties.code.const === 'VALIDATION_FAILED' && branch.properties.error.properties.fieldErrors));
  assert.equal(document.paths['/items'].post.responses['409'].content['application/json'].schema.$ref, '#/components/schemas/Error');
});

test('login documents throttling and mutation origin rejection', () => {
  const document = createOpenApiDocument();
  assert.ok(document.paths['/auth/login'].post.responses['429'].headers['Retry-After']);
  assert.ok(document.paths['/auth/logout'].post.responses['403']);
});

test('item level pagination is documented as a protected GET endpoint', () => {
  const document = createOpenApiDocument();
  const level = document.paths['/items/level'].get;
  assert.equal(level.security, undefined);
  assert.deepEqual(level.parameters.map((parameter) => parameter.name), ['parentItemId', 'limit', 'afterCreatedAt', 'afterId']);
  assert.equal(level.responses['200'].content['application/json'].schema.$ref, '#/components/schemas/ItemLevelResponse');
  assert.ok(document.components.schemas.ItemLevelResponse.properties.nextCursor);
  assert.ok(level.responses['400']);
  assert.ok(level.responses['401']);
});
