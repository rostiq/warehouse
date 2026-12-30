import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import { createWebServer } from '../apps/web/server.mjs';
import {
  ITEM_LEVEL_PAGE_SIZE,
  WEB_CONTENT_SECURITY_POLICY,
  ItemLevelQuerySchema,
  ItemLevelResponseSchema,
  ItemsResponseSchema,
  ItemParentOptionsResponseSchema,
  ItemParentOptionsPageQuerySchema,
  ItemParentOptionsPageResponseSchema,
  ItemMoveOptionsPageQuerySchema,
  ItemMoveOptionsPageResponseSchema,
  ItemMoveOptionResponseSchema,
  StockMovesResponseSchema,
  StockMovesPageQuerySchema,
  StockMovesPageResponseSchema,
} from '@warehouse/shared';

const PAGE_SIZE = ITEM_LEVEL_PAGE_SIZE.DEFAULT;
const ROOT_COUNT = PAGE_SIZE * 2;
const CHILDREN_PER_ROOT = 9;
const CREATED_AT = '2026-01-01T00:00:00.000Z';
const uuid = (value) => `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`;
const user = {
  id: uuid(1), email: 'benchmark@warehouse.local', name: 'Benchmark User',
  role: 'admin', isActive: true, createdAt: CREATED_AT, updatedAt: CREATED_AT,
};
const location = {
  id: uuid(2), code: 'BENCH', name: 'Synthetic warehouse', type: 'warehouse',
};
const locationDto = { ...location, parentId: null, createdAt: CREATED_AT, updatedAt: CREATED_AT };

function makeItem(index, parent = null) {
  return {
    id: uuid(index + 10), sku: `BENCH-${index}`, name: `Synthetic item ${index}`,
    unit: 'pcs', quantity: 1, locationId: location.id,
    parentItemId: parent?.id ?? null, createdById: user.id,
    createdAt: new Date(Date.parse(CREATED_AT) - index * 1000).toISOString(),
    updatedAt: CREATED_AT, location,
    parentItem: parent ? { id: parent.id, sku: parent.sku, name: parent.name } : null,
  };
}

function buildInventory() {
  const roots = Array.from({ length: ROOT_COUNT }, (_, index) => makeItem(index));
  const childrenByRoot = new Map(roots.map((root, index) => [
    root.id,
    Array.from({ length: CHILDREN_PER_ROOT }, (_, child) =>
      makeItem(ROOT_COUNT + index * CHILDREN_PER_ROOT + child, root)),
  ]));
  return { roots, childrenByRoot, all: [...roots, ...[...childrenByRoot.values()].flat()] };
}

let server;
let origin;

test.beforeAll(async () => {
  server = createWebServer({ apiOrigin: '' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
});

test.afterAll(async () => {
  if (!server) return;
  const closed = once(server, 'close');
  server.close();
  server.closeAllConnections();
  await closed;
});

async function capturePolicyViolations(page) {
  await page.addInitScript(() => {
    window.__warehousePolicyViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__warehousePolicyViolations.push({
        directive: event.effectiveDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
      });
    });
  });
}

async function policyViolations(page) {
  return page.evaluate(() => window.__warehousePolicyViolations);
}

test('large inventory startup bounds requests, payload bytes and rendered item rows', async ({ page }) => {
  await capturePolicyViolations(page);
  const { roots, childrenByRoot, all } = buildInventory();
  const fullCatalogBody = JSON.stringify(ItemsResponseSchema.parse({ items: all }));
  const parentOptionsBody = JSON.stringify(ItemParentOptionsResponseSchema.parse({ items: all }));
  const requests = [];
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [locationDto] } }));
  await page.route('**/api/items**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/items/parent-options/page') {
      const query = ItemParentOptionsPageQuerySchema.parse(Object.fromEntries(url.searchParams));
      const matching = query.search
        ? all.filter((item) => item.sku.includes(query.search) || item.name.includes(query.search))
        : all;
      const after = query.afterId ? matching.findIndex((item) => item.id === query.afterId &&
        item.createdAt === query.afterCreatedAt) : -1;
      if (query.afterId) expect(after).toBeGreaterThanOrEqual(0);
      const items = matching.slice(after + 1, after + 1 + query.limit);
      const last = items.at(-1);
      const nextCursor = last && after + 1 + items.length < matching.length
        ? { createdAt: last.createdAt, id: last.id } : null;
      const body = JSON.stringify(ItemParentOptionsPageResponseSchema.parse({ items, nextCursor }));
      requests.push({ path: url.pathname, search: query.search ?? '', afterId: query.afterId ?? null,
        bytes: Buffer.byteLength(body) });
      return route.fulfill({ body, contentType: 'application/json' });
    }
    if (url.pathname !== '/api/items/level') {
      requests.push({ path: url.pathname, bytes: Buffer.byteLength(fullCatalogBody) });
      return route.fulfill({ body: fullCatalogBody, contentType: 'application/json' });
    }
    const query = ItemLevelQuerySchema.parse(Object.fromEntries(url.searchParams));
    const filtered = Boolean(query.locationId || query.search);
    const matches = all.filter((item) => (!query.locationId || item.locationId === query.locationId) &&
      (!query.search || item.sku.includes(query.search) || item.name.includes(query.search)));
    const matchedIds = new Set(matches.map(({ id }) => id));
    const level = filtered
      ? matches.filter((item) => query.parentItemId
        ? matchedIds.has(query.parentItemId) && item.parentItemId === query.parentItemId
        : !item.parentItemId || !matchedIds.has(item.parentItemId))
      : query.parentItemId ? childrenByRoot.get(query.parentItemId) ?? [] : roots;
    const after = query.afterId ? level.findIndex((item) => item.id === query.afterId &&
      item.createdAt === query.afterCreatedAt) : -1;
    if (query.afterId) expect(after).toBeGreaterThanOrEqual(0);
    const start = after + 1;
    const items = level.slice(start, start + query.limit).map((item) =>
      ({ ...item, hasChildren: filtered ? matches.some((child) => child.parentItemId === item.id) : childrenByRoot.has(item.id) }));
    const last = items.at(-1);
    const nextCursor = last && start + items.length < level.length
      ? { createdAt: last.createdAt, id: last.id } : null;
    const body = JSON.stringify(ItemLevelResponseSchema.parse({ items, nextCursor }));
    requests.push({ path: url.pathname, parent: query.parentItemId ?? null,
      search: query.search ?? '', location: query.locationId ?? null, afterId: query.afterId ?? null, bytes: Buffer.byteLength(body) });
    return route.fulfill({ body, contentType: 'application/json' });
  });

  const started = Date.now();
  await page.goto(`${origin}/app`);
  const inventory = page.getByRole('table', { name: 'Айтеми та вкладеність' });
  const itemRows = inventory.getByRole('row').filter({
    has: page.getByRole('button', { name: 'Рух', exact: true }),
  });
  await expect(itemRows).toHaveCount(PAGE_SIZE);
  await expect(inventory.getByText(roots[PAGE_SIZE].sku, { exact: true })).toHaveCount(0);
  await expect(inventory.getByText(childrenByRoot.get(roots[0].id)[0].sku, { exact: true })).toHaveCount(0);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ path: '/api/items/level', parent: null, afterId: null });
  const startupBytes = requests[0].bytes;
  const fullCatalogBytes = Buffer.byteLength(fullCatalogBody);
  expect(startupBytes).toBeLessThan(fullCatalogBytes / 10);
  console.log(JSON.stringify({
    benchmark: 'synthetic inventory startup', catalogItems: all.length,
    startupRequests: requests.length, renderedItemRows: await itemRows.count(),
    uncompressedStartupBytes: startupBytes, uncompressedFullCatalogBaselineBytes: fullCatalogBytes,
    observedStartupMs: Date.now() - started,
  }));

  await inventory.getByRole('button', { name: `Розкрити вкладені айтеми: ${roots[0].name}`, exact: true }).click();
  await expect(itemRows).toHaveCount(PAGE_SIZE + CHILDREN_PER_ROOT);
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({ path: '/api/items/level', parent: roots[0].id, afterId: null });

  await inventory.getByRole('button', { name: 'Завантажити ще', exact: true }).click();
  await expect(itemRows).toHaveCount(ROOT_COUNT + CHILDREN_PER_ROOT);
  await expect(inventory.getByText(roots[0].sku, { exact: true })).toBeVisible();
  await expect(inventory.getByText(roots.at(-1).sku, { exact: true })).toBeAttached();
  expect(requests).toHaveLength(3);
  expect(requests[2]).toMatchObject({ path: '/api/items/level', parent: null, afterId: roots[PAGE_SIZE - 1].id });

  await page.getByRole('button', { name: 'Нова позиція', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const parentPicker = dialog.getByRole('combobox', { name: 'Вкладено у (parentItemId)' });
  await expect(parentPicker).toBeVisible();
  const optionsRequests = () => requests.filter(({ path }) => path === '/api/items/parent-options/page');
  await expect.poll(() => optionsRequests().length).toBe(1);
  await parentPicker.click();
  await expect(page.getByRole('option')).toHaveCount(PAGE_SIZE + 1);
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Завантажити ще: Вкладено у (parentItemId)', exact: true }).click();
  await expect.poll(() => optionsRequests().length).toBe(2);
  expect(optionsRequests()[1]).toMatchObject({ search: '', afterId: all[PAGE_SIZE - 1].id });
  await parentPicker.click();
  await expect(page.getByRole('option')).toHaveCount(PAGE_SIZE * 2 + 1);
  await page.keyboard.press('Escape');
  const lastChild = childrenByRoot.get(roots.at(-1).id).at(-1);
  const label = `${lastChild.sku} — ${lastChild.name}`;
  const parentSearch = dialog.getByRole('textbox', { name: 'Пошук за SKU або назвою...' });
  await parentSearch.fill(lastChild.sku);
  await expect.poll(() => optionsRequests().length).toBe(3);
  expect(optionsRequests()[2]).toMatchObject({ search: lastChild.sku, afterId: null });
  await parentPicker.click();
  await expect(page.getByRole('option')).toHaveCount(2);
  await page.getByRole('option', { name: label, exact: true }).click();
  await expect(parentPicker).toContainText(lastChild.sku);
  await parentSearch.fill('no-matching-parent');
  await expect.poll(() => optionsRequests().length).toBe(4);
  await expect(parentPicker).toContainText(lastChild.sku);
  expect(requests.some(({ path }) => path === '/api/items' || path === '/api/items/parent-options')).toBe(false);
  const firstOptionBytes = optionsRequests()[0].bytes;
  const allOptionBytes = Buffer.byteLength(parentOptionsBody);
  expect(firstOptionBytes).toBeLessThan(allOptionBytes / 10);
  console.log(JSON.stringify({ benchmark: 'parent item options', catalogItems: all.length,
    initialOptionRows: PAGE_SIZE, uncompressedOptionsPageBytes: firstOptionBytes,
    uncompressedAllOptionsBaselineBytes: allOptionBytes, uncompressedFullCatalogBaselineBytes: fullCatalogBytes }));
  await dialog.getByRole('button', { name: 'Скасувати', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: /Synthetic warehouse.*BENCH/ }).click();
  const filteredRequests = () => requests.filter((entry) => entry.path === '/api/items/level' && entry.location === location.id);
  await expect.poll(() => filteredRequests().length).toBe(1);
  await expect(itemRows).toHaveCount(PAGE_SIZE);
  const inventorySearch = page.getByPlaceholder('Пошук за SKU або назвою...');
  await inventorySearch.fill('BENCH-');
  await expect.poll(() => filteredRequests().some((entry) => entry.search === 'BENCH-' && entry.parent === null)).toBe(true);
  await expect(itemRows).toHaveCount(PAGE_SIZE);
  const firstFiltered = filteredRequests().find((entry) => entry.search === 'BENCH-' && entry.parent === null);
  expect(firstFiltered.bytes).toBeLessThan(fullCatalogBytes / 10);
  await inventory.getByRole('button', { name: 'Завантажити ще', exact: true }).click();
  await expect(itemRows).toHaveCount(ROOT_COUNT);
  await inventory.getByRole('button', { name: `Розкрити вкладені айтеми: ${roots[0].name}`, exact: true }).click();
  await expect(itemRows).toHaveCount(ROOT_COUNT + CHILDREN_PER_ROOT);
  expect(filteredRequests().some((entry) => entry.search === 'BENCH-' && entry.parent === roots[0].id)).toBe(true);
  expect(requests.some(({ path }) => path === '/api/items')).toBe(false);
  console.log(JSON.stringify({ benchmark: 'filtered inventory startup', catalogItems: all.length,
    firstPageRows: PAGE_SIZE, firstPageBytes: firstFiltered.bytes, fullCatalogBaselineBytes: fullCatalogBytes }));
  expect(await policyViolations(page)).toEqual([]);
});

test('stock move picker bounds the catalog and refreshes the selected balance', async ({ page }) => {
  await capturePolicyViolations(page);
  const { roots, childrenByRoot, all } = buildInventory();
  const requests = [];
  const fullCatalog = JSON.stringify(ItemsResponseSchema.parse({ items: all }));
  const first = roots[0];
  const rare = all.at(-1);
  const freshQuantity = 7;
  let failRare = false;
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [locationDto] } }));
  await page.route('**/api/items**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/items/level') {
      const query = ItemLevelQuerySchema.parse(Object.fromEntries(url.searchParams));
      const level = query.parentItemId ? childrenByRoot.get(query.parentItemId) ?? [] : roots;
      const after = query.afterId ? level.findIndex((item) => item.id === query.afterId) : -1;
      const items = level.slice(after + 1, after + 1 + query.limit)
        .map((item) => ({ ...item, hasChildren: childrenByRoot.has(item.id) }));
      const last = items.at(-1);
      const nextCursor = last && after + 1 + items.length < level.length
        ? { createdAt: last.createdAt, id: last.id } : null;
      return route.fulfill({ json: ItemLevelResponseSchema.parse({ items, nextCursor }) });
    }
    if (url.pathname === '/api/items/move-options/page') {
      const query = ItemMoveOptionsPageQuerySchema.parse(Object.fromEntries(url.searchParams));
      const matching = all.filter((item) => !query.search ||
        item.sku.includes(query.search) || item.name.includes(query.search));
      const after = query.afterId ? matching.findIndex((item) => item.id === query.afterId &&
        item.createdAt === query.afterCreatedAt) : -1;
      if (query.afterId) expect(after).toBeGreaterThanOrEqual(0);
      const items = matching.slice(after + 1, after + 1 + query.limit);
      const last = items.at(-1);
      const nextCursor = last && after + 1 + items.length < matching.length
        ? { createdAt: last.createdAt, id: last.id } : null;
      const body = JSON.stringify(ItemMoveOptionsPageResponseSchema.parse({ items, nextCursor }));
      requests.push({ kind: 'page', search: query.search ?? '', afterId: query.afterId ?? null,
        count: items.length, bytes: Buffer.byteLength(body) });
      return route.fulfill({ body, contentType: 'application/json' });
    }
    if (url.pathname.startsWith('/api/items/move-options/')) {
      const id = url.pathname.split('/').at(-1);
      requests.push({ kind: 'exact', id });
      if (id === rare.id && failRare) {
        return route.fulfill({ status: 503, json: { error: 'Temporary test error' } });
      }
      const item = all.find((entry) => entry.id === id);
      expect(item).toBeDefined();
      return route.fulfill({ json: ItemMoveOptionResponseSchema.parse({
        item: { ...item, quantity: freshQuantity },
      }) });
    }
    requests.push({ kind: 'full' });
    return route.fulfill({ body: fullCatalog, contentType: 'application/json' });
  });
  await page.goto(`${origin}/app`);
  const inventory = page.getByRole('table', { name: 'Айтеми та вкладеність' });
  const row = inventory.getByRole('row').filter({ has: page.getByText(first.sku, { exact: true }) });
  await row.getByRole('button', { name: 'Рух', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const picker = dialog.getByRole('combobox', { name: 'Айтем', exact: true });
  const search = dialog.getByRole('textbox', { name: 'Пошук за SKU або назвою...' });
  const submit = dialog.getByRole('button', { name: 'Провести рух', exact: true });
  const pageRequests = () => requests.filter(({ kind }) => kind === 'page');
  await expect(picker).toContainText(first.sku);
  await expect(dialog.locator('#move-qty')).toHaveValue(String(freshQuantity));
  await expect(submit).toBeEnabled();
  expect(requests[0]).toEqual({ kind: 'exact', id: first.id });
  await expect.poll(() => pageRequests().length).toBeGreaterThanOrEqual(1);
  await picker.click();
  await expect(page.getByRole('option')).toHaveCount(PAGE_SIZE);
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Завантажити ще: Айтем', exact: true }).click();
  await expect.poll(() => pageRequests().some((entry) => entry.afterId === all[PAGE_SIZE - 1].id)).toBe(true);
  await picker.click();
  await expect(page.getByRole('option')).toHaveCount(PAGE_SIZE * 2);
  await page.keyboard.press('Escape');
  await search.fill(rare.sku);
  await expect.poll(() => pageRequests().some((entry) => entry.search === rare.sku)).toBe(true);
  await picker.click();
  await expect(page.getByRole('option')).toHaveCount(2);
  failRare = true;
  await page.getByRole('option', { name: `${rare.sku} — ${rare.name} (1 pcs)`, exact: true }).click();
  await expect(submit).toBeDisabled();
  const error = dialog.getByRole('alert').filter({ has: page.getByRole('button', { name: 'Спробувати знову', exact: true }) });
  await expect(error).toBeVisible();
  failRare = false;
  await error.getByRole('button', { name: 'Спробувати знову', exact: true }).click();
  await expect(dialog.locator('#move-qty')).toHaveValue(String(freshQuantity));
  await expect(submit).toBeEnabled();
  await search.fill('no-matching-move-option');
  await expect.poll(() => pageRequests().some((entry) => entry.search === 'no-matching-move-option')).toBe(true);
  await expect(picker).toContainText(rare.sku);
  await expect(picker).toContainText(`(${freshQuantity} pcs)`);
  await dialog.getByRole('button', { name: 'Скасувати', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Рух запасів', exact: true }).click();
  await expect(picker).toContainText(first.sku);
  await expect(submit).toBeEnabled();
  expect(requests.some(({ kind }) => kind === 'full')).toBe(false);
  expect(pageRequests().every(({ count }) => count <= PAGE_SIZE)).toBe(true);
  const firstPage = pageRequests()[0];
  expect(firstPage.bytes).toBeLessThan(Buffer.byteLength(fullCatalog) / 10);
  console.log(JSON.stringify({ benchmark: 'stock move picker', catalogItems: all.length,
    firstPageOptions: firstPage.count, firstPageBytes: firstPage.bytes,
    fullCatalogBaselineBytes: Buffer.byteLength(fullCatalog) }));
  expect(await policyViolations(page)).toEqual([]);
});

test('public landing defers login and authenticated application chunks', async ({ page }) => {
  await capturePolicyViolations(page);
  const scripts = new Set();
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin === origin && url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js')) {
      scripts.add(url.pathname);
    }
  });
  const loaded = (chunkName) => [...scripts].some((path) => path.startsWith(`/assets/${chunkName}-`));
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 401, json: { error: 'Authentication required' },
  }));
  await page.route('**/api/demo/status', (route) => route.fulfill({
    status: 404, json: { error: 'Not found' },
  }));
  const response = await page.goto(origin);
  expect(response.headers()['content-security-policy']).toBe(WEB_CONTENT_SECURITY_POLICY);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Твій склад. Під повним контролем.');
  expect(loaded('index')).toBe(true);
  expect(loaded('LoginPage')).toBe(false);
  expect(loaded('AuthenticatedApp')).toBe(false);
  const initialJsBytes = await page.evaluate(() =>
    performance.getEntriesByType('resource')
      .filter((resource) => new URL(resource.name).pathname.startsWith('/assets/') &&
        new URL(resource.name).pathname.endsWith('.js'))
      .reduce((sum, resource) => sum + resource.decodedBodySize, 0));
  expect(initialJsBytes).toBeGreaterThan(0);
  expect(initialJsBytes).toBeLessThan(500_000);
  console.log(JSON.stringify({ benchmark: 'public landing', initialJsBytes }));
  expect(await policyViolations(page)).toEqual([]);
  await page.getByRole('banner').getByRole('link', { name: 'Увійти', exact: true }).click();
  await expect(page.locator('#login-email')).toBeVisible();
  expect(loaded('LoginPage')).toBe(true);
  expect(loaded('AuthenticatedApp')).toBe(false);
  expect(await policyViolations(page)).toEqual([]);
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.__warehouseInlineScriptRan = true';
    document.body.append(script);
    script.remove();
  });
  await expect.poll(async () => (await policyViolations(page)).some(({ directive }) => directive.startsWith('script-src'))).toBe(true);
  expect(await page.evaluate(() => window.__warehouseInlineScriptRan)).toBeUndefined();
});


test('large stock history opens one bounded page and retains rows across a failed next page', async ({ page }) => {
  const moves = Array.from({ length: PAGE_SIZE * 20 }, (_, index) => ({
    id: uuid(index + 2000), itemId: uuid(index + 4000), fromLocationId: null,
    toLocationId: location.id, quantity: 1, note: null, performedById: user.id,
    createdAt: new Date(Date.parse(CREATED_AT) - index * 1000).toISOString(),
    item: { id: uuid(index + 4000), sku: `MOVE-${index}`, name: `History item ${index}`, unit: 'pcs' },
    fromLocation: null, toLocation: location, performedBy: user,
  }));
  const baselineBytes = Buffer.byteLength(JSON.stringify(StockMovesResponseSchema.parse({ stockMoves: moves })));
  const requests = [];
  let failNext = true;
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [locationDto] } }));
  await page.route('**/api/items/level**', (route) => route.fulfill({ json: { items: [], nextCursor: null } }));
  await page.route('**/api/stock-moves**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname !== '/api/stock-moves/page') {
      requests.push({ path: url.pathname });
      return route.fulfill({ json: { stockMoves: moves } });
    }
    const query = StockMovesPageQuerySchema.parse(Object.fromEntries(url.searchParams));
    const after = query.afterId ? moves.findIndex(({ id, createdAt }) => id === query.afterId && createdAt === query.afterCreatedAt) : -1;
    if (query.afterId) expect(after).toBeGreaterThanOrEqual(0);
    if (query.afterId && failNext) {
      return route.fulfill({ status: 500, json: { error: 'History unavailable' } });
    }
    const start = after + 1;
    const stockMoves = moves.slice(start, start + query.limit);
    const last = stockMoves.at(-1);
    const nextCursor = last && start + stockMoves.length < moves.length ? { createdAt: last.createdAt, id: last.id } : null;
    const body = JSON.stringify(StockMovesPageResponseSchema.parse({ stockMoves, nextCursor }));
    requests.push({ path: url.pathname, afterId: query.afterId ?? null, bytes: Buffer.byteLength(body) });
    return route.fulfill({ body, contentType: 'application/json' });
  });
  await page.goto(`${origin}/app`);
  const openHistory = page.getByRole('button', { name: 'Журнал рухів запасів', exact: true });
  await expect(openHistory).toBeVisible();
  expect(requests).toHaveLength(0);
  await openHistory.click();
  const dialog = page.getByRole('dialog', { name: 'Журнал рухів запасів' });
  const table = dialog.getByRole('table', { name: 'Журнал рухів запасів' });
  await expect(table.getByRole('row')).toHaveCount(PAGE_SIZE + 1);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ path: '/api/stock-moves/page', afterId: null });
  expect(requests[0].bytes).toBeLessThan(baselineBytes / 10);
  await dialog.getByRole('button', { name: 'Завантажити ще', exact: true }).click();
  const retry = dialog.getByRole('button', { name: 'Спробувати знову', exact: true });
  await expect(retry).toBeVisible();
  await expect(table.getByRole('row')).toHaveCount(PAGE_SIZE + 1);
  failNext = false;
  await retry.click();
  await expect(table.getByRole('row')).toHaveCount(PAGE_SIZE * 2 + 1);
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({ path: '/api/stock-moves/page', afterId: moves[PAGE_SIZE - 1].id });
  console.log(JSON.stringify({ benchmark: 'synthetic stock history', moves: moves.length,
    firstPageRows: PAGE_SIZE, uncompressedFirstPageBytes: requests[0].bytes, uncompressedFullHistoryBaselineBytes: baselineBytes }));
});

test('a thousand locations stay out of the mobile and tablet inventory layout', async ({ page }) => {
  await capturePolicyViolations(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const root = { ...locationDto, id: uuid(9000), code: 'TEST-ROOT', name: 'Drawer warehouse' };
  const child = { ...locationDto, id: uuid(9001), code: 'UNICODE-A1', name: 'Стелаж Синій', type: 'rack', parentId: root.id };
  const locations = [root, child, ...Array.from({ length: 998 }, (_, index) => ({
    ...locationDto, id: uuid(10000 + index), code: `LOC-${index}`, name: `Synthetic location ${index}`,
  }))];
  const requests = [];
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations } }));
  await page.route('**/api/items/level**', (route) => {
    requests.push(new URL(route.request().url()).searchParams.get('locationId'));
    return route.fulfill({ json: { items: [], nextCursor: null } });
  });
  await page.goto(`${origin}/app`);
  const inventory = page.locator('main [data-slot="card"]').filter({
    has: page.getByText('Айтеми та вкладеність', { exact: true }),
  });
  const selector = page.getByRole('button', { name: /Вибрати локацію:/ });
  const drawer = page.getByRole('dialog', { name: 'Локації складу' });
  await expect(inventory).toBeVisible();
  await expect(selector).toBeVisible();
  await expect(page.getByText(root.name, { exact: true })).toHaveCount(0);
  const initial = await inventory.boundingBox();
  expect(initial.y).toBeLessThan(300);
  expect(initial.width).toBeGreaterThan(330);
  expect((await selector.boundingBox()).width).toBeLessThan(initial.width * 0.7);
  await expect(selector.locator('svg.lucide-chevron-right')).toBeVisible();

  await selector.click();
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('1000', { exact: true })).toBeVisible();
  const scroll = drawer.locator('[data-slot="card-content"]');
  await expect.poll(() => scroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await scroll.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  expect(await scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(Math.abs((await inventory.boundingBox()).y - initial.y)).toBeLessThanOrEqual(1);
  expect(Math.abs((await inventory.boundingBox()).width - initial.width)).toBeLessThanOrEqual(1);
  await scroll.evaluate((element) => { element.scrollTop = 0; });

  await drawer.getByRole('button', { name: `Згорнути локацію: ${root.name}` }).click();
  await expect(drawer.getByText(child.name, { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(selector).toBeFocused();
  await selector.click();
  await expect(drawer.getByRole('button', { name: `Розкрити локацію: ${root.name}` })).toHaveAttribute('aria-expanded', 'false');
  const search = drawer.getByRole('textbox', { name: 'Пошук за назвою або кодом...' });
  await search.fill('синій');
  await expect(drawer.getByText(child.name, { exact: true })).toBeVisible();
  await expect(drawer.getByText(root.name, { exact: true })).toBeVisible();
  await expect(drawer.getByText('Synthetic location 997', { exact: true })).toHaveCount(0);
  await search.fill('not-found');
  await expect(drawer.getByText('Локацій за пошуком не знайдено')).toBeVisible();
  await search.clear();
  await expect(drawer.getByText(child.name, { exact: true })).toHaveCount(0);
  await search.fill('unicode-a1');
  await drawer.getByRole('button', { name: /UNICODE-A1/ }).click();
  await expect(drawer).toBeHidden();
  await expect(selector).toContainText(child.code);
  await expect(selector).toBeFocused();
  await expect.poll(() => requests.includes(child.id)).toBe(true);

  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(selector).toBeVisible();
    await expect(inventory.getByText('Айтеми та вкладеність', { exact: true })).toBeInViewport();
    const bounds = await inventory.boundingBox();
    expect(bounds.width).toBeGreaterThan(width - 60);
    expect(bounds.y).toBeLessThan(300);
    await selector.click();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('button', { name: `Розкрити локацію: ${root.name}` })).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }

  await page.getByRole('button', { name: 'Налаштування', exact: true }).click();
  await page.getByRole('dialog', { name: 'Налаштування' }).getByRole('button', { name: 'English' }).click();
  await page.keyboard.press('Escape');
  const englishSelector = page.getByRole('button', { name: /Select location:/ });
  const englishDrawer = page.getByRole('dialog', { name: 'Warehouse locations' });
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  const themes = settings.getByRole('group', { name: 'Interface theme' });
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const theme of ['Light', 'Dark', 'System']) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await themes.getByRole('button', { name: theme, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
    await settings.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(settings).toBeHidden();
    await englishSelector.click();
    await expect(englishDrawer.getByRole('textbox', { name: 'Search by name or code...' })).toBeVisible();
    await expect(englishDrawer.locator('[data-slot=card]')).toHaveCSS('background-color',
      theme === 'Light' ? 'rgb(255, 255, 255)' : 'rgb(17, 25, 35)');
    await expect(englishDrawer.getByRole('button', { name: `Expand location: ${root.name}` })).toHaveAttribute('aria-expanded', 'false');
    await englishDrawer.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(englishDrawer).toBeHidden();
  }
  await englishSelector.click();
  await englishDrawer.getByRole('button', { name: /All locations/ }).click();
  await expect(englishDrawer).toBeHidden();
  await expect(englishSelector).toContainText('All locations');
  await expect.poll(() => requests.at(-1)).toBe(null);

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(englishSelector).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Expand location: ${root.name}` })).toHaveAttribute('aria-expanded', 'false');
  expect(await policyViolations(page)).toEqual([]);
});

test('inventory details open from a row or keyboard and compact tables keep three columns', async ({ page }) => {
  const root = { ...makeItem(100), name: 'Synthetic parent with a long descriptive name',
    sku: 'PARENT-' + 'X'.repeat(48), quantity: 123456.75 };
  const child = { ...makeItem(101, root), name: 'Nested synthetic item', unit: 'pieces' };
  const moveRequests = [];
  await capturePolicyViolations(page);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [locationDto] } }));
  await page.route('**/api/items/level**', (route) => {
    const query = ItemLevelQuerySchema.parse(Object.fromEntries(new URL(route.request().url()).searchParams));
    const items = query.parentItemId === root.id
      ? [{ ...child, hasChildren: false }] : [{ ...root, hasChildren: true }];
    return route.fulfill({ json: ItemLevelResponseSchema.parse({ items, nextCursor: null }) });
  });
  await page.route('**/api/items/move-options/page**', (route) => route.fulfill({
    json: ItemMoveOptionsPageResponseSchema.parse({ items: [root, child], nextCursor: null }),
  }));
  await page.route('**/api/items/move-options/*', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1);
    if (id === 'page') return route.fallback();
    moveRequests.push(id);
    expect(id).toBe(child.id);
    return route.fulfill({ json: ItemMoveOptionResponseSchema.parse({ item: { ...child, quantity: 7 } }) });
  });

  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(`${origin}/app`);
  const table = page.getByRole('table', { name: 'Айтеми та вкладеність' });
  const rootRow = table.getByRole('row').filter({ has: page.getByText(root.sku, { exact: true }) });
  await expect(table.getByRole('columnheader')).toHaveText(['Назва', 'SKU', 'Залишок']);
  await rootRow.getByRole('button', { name: `Розкрити вкладені айтеми: ${root.name}` }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const childRow = table.getByRole('row').filter({ has: page.getByText(child.sku, { exact: true }) });
  await expect(childRow).toBeVisible();
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(table.getByRole('columnheader')).toHaveText(['Назва', 'SKU', 'Залишок']);
    await expect(childRow).toBeVisible();
    await expect.poll(() => table.evaluate((element) => element.parentElement.scrollWidth <= element.parentElement.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await childRow.getByText(child.sku, { exact: true }).click();
  let details = page.getByRole('dialog', { name: 'Деталі айтема' });
  await expect(details).toBeVisible();
  await expect(details.getByText(child.name, { exact: true })).toBeVisible();
  await expect(details.getByText(child.sku, { exact: true })).toBeVisible();
  await expect(details.getByText('1 pieces', { exact: true })).toBeVisible();
  await expect(details.getByText(`${location.code} · ${location.name}`, { exact: true })).toBeVisible();
  await expect(details.getByText(`${root.name} (${root.sku})`, { exact: true })).toBeVisible();
  await expect(details.getByText(child.id, { exact: true })).toBeVisible();
  await expect(details.getByText(user.id, { exact: true })).toBeVisible();
  await expect(details.getByText('Створено', { exact: true })).toBeVisible();
  await expect(details.getByText('Оновлено', { exact: true })).toBeVisible();
  expect(moveRequests).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();

  const detailsButton = childRow.getByRole('button', { name: `Переглянути деталі: ${child.name}` });
  await detailsButton.focus();
  await page.keyboard.press('Enter');
  await expect(details).toBeVisible();
  await details.getByRole('button', { name: 'Рух запасів', exact: true }).click();
  const moveDialog = page.getByRole('dialog', { name: 'Рух запасів' });
  await expect(details).toBeHidden();
  await expect(moveDialog).toBeVisible();
  await expect(moveDialog.getByRole('combobox', { name: 'Айтем' })).toContainText(child.sku);
  await expect(moveDialog.locator('#move-qty')).toHaveValue('7');
  expect(moveRequests.length).toBeGreaterThanOrEqual(1);
  expect(moveRequests.length).toBeLessThanOrEqual(2);
  expect([...new Set(moveRequests)]).toEqual([child.id]);
  await moveDialog.getByRole('button', { name: 'Скасувати', exact: true }).click();
  await expect(moveDialog).toBeHidden();

  await page.getByRole('button', { name: 'Налаштування', exact: true }).click();
  await page.getByRole('dialog', { name: 'Налаштування' }).getByRole('button', { name: 'English' }).click();
  await page.keyboard.press('Escape');
  const englishTable = page.getByRole('table', { name: 'Items and nesting' });
  await expect(englishTable.getByRole('columnheader')).toHaveText(['Name', 'SKU', 'On hand']);
  await page.setViewportSize({ width: 1280, height: 844 });
  await expect(englishTable.getByRole('columnheader')).toHaveText(['Name / Nesting', 'SKU', 'Location', 'On hand', 'Action']);
  const englishChild = englishTable.getByRole('row').filter({ has: page.getByText(child.sku, { exact: true }) });
  await expect(englishChild.getByRole('button', { name: 'Move', exact: true })).toBeVisible();
  await englishChild.getByRole('button', { name: `View item details: ${child.name}` }).click();
  details = page.getByRole('dialog', { name: 'Item details' });
  await expect(details.getByText('Parent item', { exact: true })).toBeVisible();
  await expect(details.getByText('Warehouse', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await englishChild.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Stock move' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Item details' })).toHaveCount(0);
  expect(await policyViolations(page)).toEqual([]);
});

test('settings popup stays anchored to the gear across viewport sizes without layout shift', async ({ page }, testInfo) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [locationDto] } }));
  await page.route('**/api/items/level**', (route) => route.fulfill({
    json: ItemLevelResponseSchema.parse({ items: [{ ...makeItem(1), hasChildren: false }], nextCursor: null }),
  }));
  await page.goto(`${origin}/app`);
  const gear = page.getByRole('button', { name: 'Налаштування', exact: true });
  const popup = page.getByRole('dialog', { name: 'Налаштування', exact: true });
  const header = page.getByRole('banner');

  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(gear).toBeVisible();
    const before = await header.boundingBox();
    await gear.focus();
    await page.keyboard.press('Enter');
    await expect(popup).toBeVisible();
    await expect(gear).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(async () => {
      const anchor = await gear.boundingBox();
      const bounds = await popup.boundingBox();
      const anchorCenter = anchor.x + anchor.width / 2;
      return bounds.y >= anchor.y + anchor.height - 1 &&
        bounds.y <= anchor.y + anchor.height + 20 &&
        bounds.x <= anchorCenter && bounds.x + bounds.width >= anchorCenter &&
        bounds.x >= 0 && bounds.x + bounds.width <= width;
    }).toBe(true);
    expect(Math.abs((await header.boundingBox()).height - before.height)).toBeLessThanOrEqual(1);
    await expect(popup.getByRole('group', { name: 'Тема інтерфейсу' })).toBeVisible();
    await expect(popup.getByRole('group', { name: 'Мова' })).toBeVisible();
    if (width === 390 || width === 1280) {
      await page.screenshot({ path: testInfo.outputPath(`settings-dev-${width}.png`), animations: 'disabled' });
    }
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await expect(gear).toBeFocused();
  }

  await gear.click();
  await popup.getByRole('button', { name: 'English' }).click();
  const english = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(english.getByRole('group', { name: 'Interface theme' })).toBeVisible();
  await page.getByRole('heading', { name: 'Warehouse ERP' }).click();
  await expect(english).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await english.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await english.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(english).toBeHidden();
});
