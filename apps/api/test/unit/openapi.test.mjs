import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOpenApiDocument } from '../../src/lib/openapi.ts';

test('OpenAPI document describes protected stock movements and public readiness', () => {
  const document = createOpenApiDocument();
  assert.equal(document.openapi, '3.1.0');
  assert.deepEqual(document.security, [{ sessionCookie: [] }]);
  assert.deepEqual(document.paths['/ready'].get.security, []);
  assert.ok(document.paths['/stock-moves'].post.responses['400']);
  assert.ok(document.paths['/stock-moves'].post.responses['409']);
  assert.ok(document.components.schemas.CreateStockMove.properties.operationId);
  assert.ok(!document.components.schemas.CreateStockMove.required.includes('operationId'));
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
  assert.deepEqual(level.parameters.map((parameter) => parameter.name), ['parentItemId', 'locationId', 'search', 'limit', 'afterCreatedAt', 'afterId']);
  assert.equal(level.responses['200'].content['application/json'].schema.$ref, '#/components/schemas/ItemLevelResponse');
  assert.ok(document.components.schemas.ItemLevelResponse.properties.nextCursor);
  assert.ok(level.responses['400']);
  assert.ok(level.responses['401']);
});

test('parent item options describe the minimal protected response', () => {
  const document = createOpenApiDocument();
  const options = document.paths['/items/parent-options'].get;
  assert.equal(options.security, undefined);
  assert.ok(options.responses['401']);
  assert.ok(options.responses['403']);
  assert.equal(options.responses['200'].content['application/json'].schema.$ref,
    '#/components/schemas/ItemParentOptionsResponse');
  const item = document.components.schemas.ItemParentOptionsResponse.properties.items.items;
  assert.deepEqual(Object.keys(item.properties).sort(), ['id', 'name', 'sku']);
});

test('parent option pages expose search and stable cursor in OpenAPI', () => {
  const document = createOpenApiDocument();
  const page = document.paths['/items/parent-options/page'].get;
  assert.deepEqual(page.parameters.map(({ name }) => name), ['search', 'limit', 'afterCreatedAt', 'afterId']);
  assert.equal(page.responses['200'].content['application/json'].schema.$ref, '#/components/schemas/ItemParentOptionsPageResponse');
  assert.ok(page.responses['400']);
  assert.ok(document.components.schemas.ItemParentOptionsPageResponse.properties.nextCursor);
});

test('stock history pages are protected and preserve the existing list endpoint', () => {
  const document = createOpenApiDocument();
  const page = document.paths['/stock-moves/page'].get;
  assert.equal(page.security, undefined);
  assert.deepEqual(page.parameters.map(({ name }) => name), ['limit', 'afterCreatedAt', 'afterId']);
  assert.ok(page.responses['400']);
  assert.ok(page.responses['401']);
  assert.equal(page.responses['200'].content['application/json'].schema.$ref, '#/components/schemas/StockMovesPageResponse');
  assert.ok(document.components.schemas.StockMovesPageResponse.properties.nextCursor);
  assert.ok(document.paths['/stock-moves'].get.responses['200']);
});


test('body-bearing private operations document bounded JSON requests', () => {
  const document = createOpenApiDocument();
  for (const path of ['/auth/login', '/auth/logout', '/users', '/locations', '/items', '/stock-moves']) {
    assert.equal(document.paths[path].post.responses['413'].content['application/json'].schema.$ref, '#/components/schemas/Error');
  }
  assert.ok(document.components.schemas.Error.anyOf.some((branch) => branch.properties.code.enum?.includes('REQUEST_TOO_LARGE')));
});

test('stock movement item choices are a protected bounded projection with ID lookup', () => {
  const document = createOpenApiDocument();
  const page = document.paths['/items/move-options/page'].get;
  const detail = document.paths['/items/move-options/{id}'].get;
  assert.deepEqual(page.parameters.map(({ name }) => name), ['search', 'limit', 'afterCreatedAt', 'afterId']);
  assert.equal(page.responses['200'].content['application/json'].schema.$ref, '#/components/schemas/ItemMoveOptionsPageResponse');
  assert.ok(page.responses['401']);
  assert.ok(detail.responses['404']);
  assert.equal(detail.parameters[0].required, true);
  assert.equal(detail.responses['200'].content['application/json'].schema.$ref, '#/components/schemas/ItemMoveOptionResponse');
  const properties = document.components.schemas.ItemMoveOptionResponse.properties.item.properties;
  assert.deepEqual(Object.keys(properties).sort(), ['id', 'locationId', 'name', 'quantity', 'sku', 'unit']);
});
