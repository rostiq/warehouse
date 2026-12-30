import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('authentication, stock receipt, persistence and logout', async ({ page, context }) => {
  await page.goto('/login');
  await page.locator('#login-email').fill('admin@warehouse.local');
  await page.locator('#login-password').fill('incorrect-test-password');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  await page.locator('#login-password').fill('Admin12345!');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('button', { name: /Обліковий запис/ })).toBeVisible();
  const cookie = (await context.cookies()).find((entry) => entry.name === 'warehouse_session');
  expect(cookie?.httpOnly).toBe(true);

  const locationsResponse = await page.request.get('/api/locations');
  expect(locationsResponse.ok()).toBeTruthy();
  const { locations } = await locationsResponse.json();
  const location = locations.find((entry) => entry.code === 'BIN-A1');
  expect(location).toBeDefined();

  const sku = `E2E-${randomUUID()}`;
  const itemResponse = await page.request.post('/api/items', {
    data: { sku, name: 'Browser receipt fixture', unit: 'pcs', quantity: 10, locationId: location.id },
  });
  expect(itemResponse.status()).toBe(201);

  await page.getByPlaceholder('Пошук за SKU або назвою...').fill(sku);
  const row = page.getByRole('row').filter({ hasText: sku });
  await expect(row).toContainText('10 pcs');

  await row.getByRole('button', { name: 'Рух', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('#move-qty')).toHaveValue('10');
  await expect(dialog.locator('#move-qty')).toHaveAttribute('readonly', '');
  await expect(dialog.getByText('Переміщується весь залишок айтема.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Надходження', exact: true }).click();
  await expect(dialog.locator('#move-qty')).toBeEditable();
  await dialog.locator('#move-qty').fill('3');
  const moveResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/stock-moves') && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Провести рух' }).click();
  expect((await moveResponse).status()).toBe(201);
  await expect(dialog).toBeHidden();
  await expect(row).toContainText('13 pcs');

  await page.reload();
  await expect(page.getByRole('button', { name: /Обліковий запис/ })).toBeVisible();
  await page.getByPlaceholder('Пошук за SKU або назвою...').fill(sku);
  await expect(row).toContainText('13 pcs');

  await page.getByRole('button', { name: /Обліковий запис/ }).click();
  await page.getByRole('button', { name: 'Вийти', exact: true }).click();
  await expect(page.locator('#login-email')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page.locator('#login-email')).toBeVisible();
});

test('a committed receipt with a lost response is not applied twice on retry', async ({ page }) => {
  const login = await page.request.post('/api/auth/login', {
    data: { email: 'admin@warehouse.local', password: 'Admin12345!' },
  });
  expect(login.status()).toBe(200);
  const { locations } = await (await page.request.get('/api/locations')).json();
  const location = locations.find((entry) => entry.code === 'BIN-A1');
  expect(location).toBeDefined();
  const sku = `RETRY-${randomUUID()}`;
  const created = await page.request.post('/api/items', {
    data: { sku, name: 'Retry receipt fixture', unit: 'pcs', quantity: 10, locationId: location.id },
  });
  expect(created.status()).toBe(201);
  const { item } = await created.json();
  const attempts = [];
  const results = [];
  await page.route('**/api/stock-moves', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    attempts.push(route.request().postDataJSON());
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    results.push((await response.json()).stockMove);
    if (attempts.length === 1) return route.abort('failed');
    return route.fulfill({ response });
  });

  await page.goto('/app');
  await page.getByPlaceholder('Пошук за SKU або назвою...').fill(sku);
  const row = page.getByRole('row').filter({ hasText: sku });
  await expect(row).toContainText('10 pcs');
  await row.getByRole('button', { name: 'Рух', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Надходження', exact: true }).click();
  await dialog.locator('#move-qty').fill('3');
  const submit = dialog.getByRole('button', { name: 'Провести рух' });
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('Результат руху не підтверджено');
  await expect.poll(() => attempts.length).toBe(1);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(dialog).toBeHidden();
  expect(attempts).toHaveLength(2);
  expect(attempts[0].operationId).toMatch(/^[0-9a-f-]{36}$/);
  expect(attempts[1]).toEqual(attempts[0]);
  expect(results[0].id).toBe(attempts[0].operationId);
  expect(results[1].id).toBe(results[0].id);
  await expect(row).toContainText('13 pcs');
  const { stockMoves } = await (await page.request.get('/api/stock-moves')).json();
  expect(stockMoves.filter((entry) => entry.itemId === item.id)).toHaveLength(1);
});

test('warehouse panels fill desktop height and scroll independently; mobile opens locations in a drawer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const login = await page.request.post('/api/auth/login', {
    data: { email: 'admin@warehouse.local', password: 'Admin12345!' },
  });
  expect(login.status()).toBe(200);
  const suffix = randomUUID().slice(0, 8);
  for (let index = 0; index < 28; index += 1) {
    const locationResponse = await page.request.post('/api/locations', {
      data: { code: `L-${suffix}-${index}`, name: `Layout location ${index}`, type: 'warehouse' },
    });
    expect(locationResponse.status()).toBe(201);
    const { location } = await locationResponse.json();
    const itemResponse = await page.request.post('/api/items', {
      data: { sku: `LAY-${suffix}-${index}`, name: `Layout item ${index}`, unit: 'pcs', quantity: 1, locationId: location.id },
    });
    expect(itemResponse.status()).toBe(201);
  }

  await page.goto('/app');
  const locationCard = page.locator('main [data-slot="card"]').filter({
    has: page.getByText('Локації складу', { exact: true }),
  });
  const itemsCard = page.locator('main [data-slot="card"]').filter({
    has: page.getByText('Айтеми та вкладеність', { exact: true }),
  });
  await expect(locationCard).toBeVisible();
  await expect(itemsCard).toBeVisible();
  await expect(itemsCard.getByRole('row').filter({ hasText: `LAY-${suffix}-27` })).toBeAttached();
  const left = await locationCard.boundingBox();
  const right = await itemsCard.boundingBox();
  expect(left).not.toBeNull();
  expect(right).not.toBeNull();
  expect(Math.abs(left.y - right.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(left.height - right.height)).toBeLessThanOrEqual(1);
  expect(left.y + left.height).toBeGreaterThan(680);
  expect(right.y + right.height).toBeLessThanOrEqual(720);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);

  const locationScroll = locationCard.locator('[data-slot="card-content"]');
  const itemScroll = itemsCard.locator('[data-slot="card-content"] > div').last();
  for (const scroll of [locationScroll, itemScroll]) {
    await expect.poll(() => scroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await scroll.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    expect(await scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  }
  await expect(itemsCard.getByPlaceholder('Пошук за SKU або назвою...')).toBeInViewport();
  await expect(page.getByText('Айтеми та вкладеність', { exact: true })).toBeInViewport();

  await page.setViewportSize({ width: 390, height: 844 });
  const selector = page.getByRole('button', { name: /Вибрати локацію:/ });
  await expect(locationCard).toHaveCount(0);
  await expect(selector).toBeVisible();
  await expect(itemsCard.getByText('Айтеми та вкладеність', { exact: true })).toBeInViewport();
  const mobileRight = await itemsCard.boundingBox();
  expect(mobileRight.y).toBeLessThan(300);
  await selector.click();
  const drawer = page.getByRole('dialog', { name: 'Локації складу' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(`L-${suffix}-27`, { exact: true })).toBeAttached();
  await expect.poll(() => drawer.locator('[data-slot="card-content"]').evaluate((element) =>
    element.scrollHeight > element.clientHeight)).toBe(true);
  expect(Math.abs((await itemsCard.boundingBox()).y - mobileRight.y)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(selector).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('unfiltered inventory pages roots and expands child levels on demand', async ({ page }) => {
  const login = await page.request.post('/api/auth/login', {
    data: { email: 'admin@warehouse.local', password: 'Admin12345!' },
  });
  expect(login.status()).toBe(200);
  const { locations } = await (await page.request.get('/api/locations')).json();
  const location = locations.find((entry) => entry.code === 'BIN-A1');
  expect(location).toBeDefined();
  const suffix = randomUUID().slice(0, 8);

  async function createFixture(label, parentItemId) {
    const response = await page.request.post('/api/items', {
      data: {
        sku: `TREE-${suffix}-${label}`,
        name: `Tree ${label} ${suffix}`,
        unit: 'pcs', quantity: 1, locationId: location.id, parentItemId,
      },
    });
    expect(response.status()).toBe(201);
    return (await response.json()).item;
  }

  const otherRoot = await createFixture('other');
  const root = await createFixture('pallet');
  const sibling = await createFixture('sibling', root.id);
  const child = await createFixture('box', root.id);
  const leaf = await createFixture('unit', child.id);
  const cursor = (item) => ({ createdAt: item.createdAt, id: item.id });
  const row = (item, hasChildren = false) => ({ ...item, hasChildren });
  const requests = [];
  await page.route('**/api/items**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    if (url.pathname !== '/api/items/level' || url.searchParams.has('search') || url.searchParams.has('locationId')) return route.continue();
    const parent = url.searchParams.get('parentItemId');
    const after = url.searchParams.get('afterId');
    if (parent === null) {
      if (after) {
        expect(after).toBe(root.id);
        expect(url.searchParams.get('afterCreatedAt')).toBe(root.createdAt);
        return route.fulfill({ json: { items: [row(otherRoot)], nextCursor: null } });
      }
      return route.fulfill({ json: { items: [row(root, true)], nextCursor: cursor(root) } });
    }
    if (parent === root.id) {
      if (after) {
        expect(after).toBe(child.id);
        expect(url.searchParams.get('afterCreatedAt')).toBe(child.createdAt);
        return route.fulfill({ json: { items: [row(sibling)], nextCursor: null } });
      }
      return route.fulfill({ json: { items: [row(child, true)], nextCursor: cursor(child) } });
    }
    expect(parent).toBe(child.id);
    return route.fulfill({ json: { items: [row(leaf)], nextCursor: null } });
  });

  await page.goto('/app');
  const inventory = page.getByRole('table', { name: 'Айтеми та вкладеність' });
  const itemRow = (item) => inventory.getByRole('row').filter({ has: page.getByText(item.sku, { exact: true }) });
  await expect(itemRow(root)).toBeVisible();
  await expect(itemRow(otherRoot)).toHaveCount(0);
  await expect(itemRow(child)).toHaveCount(0);
  expect(requests.every((url) => url.pathname === '/api/items/level' && !url.searchParams.has('parentItemId'))).toBe(true);

  await inventory.getByRole('button', { name: 'Завантажити ще', exact: true }).click();
  await expect(itemRow(otherRoot)).toBeVisible();
  const expandRoot = itemRow(root).getByRole('button', { name: `Розкрити вкладені айтеми: ${root.name}` });
  await expandRoot.click();
  await expect(itemRow(child)).toBeVisible();
  await expect(itemRow(leaf)).toHaveCount(0);
  await expect(itemRow(root).getByRole('button', { name: `Згорнути вкладені айтеми: ${root.name}` })).toHaveAttribute('aria-expanded', 'true');

  await itemRow(child).getByRole('button', { name: `Розкрити вкладені айтеми: ${child.name}` }).click();
  await expect(itemRow(leaf)).toBeVisible();
  await inventory.getByRole('button', { name: `Завантажити ще: ${root.name}` }).click();
  await expect(itemRow(sibling)).toBeVisible();
  await expect(itemRow(leaf)).toBeVisible();
  await itemRow(root).getByRole('button', { name: `Згорнути вкладені айтеми: ${root.name}` }).click();
  await expect(itemRow(child)).toHaveCount(0);
  await expect(itemRow(leaf)).toHaveCount(0);
  await expect(itemRow(sibling)).toHaveCount(0);
  await expect(itemRow(otherRoot)).toBeVisible();
  expect(requests.every((url) => url.pathname === '/api/items/level')).toBe(true);

  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 10_000));
  const search = page.getByPlaceholder('Пошук за SKU або назвою...');
  const searchRequests = () => requests.filter((url) => url.pathname === '/api/items/level' && url.searchParams.has('search'));
  await search.fill(leaf.sku.slice(0, 4));
  await page.clock.runFor(100);
  await search.fill(leaf.sku.slice(0, 8));
  await page.clock.runFor(100);
  await search.fill(leaf.sku);
  await page.clock.runFor(100);
  expect(searchRequests()).toHaveLength(0);
  await page.clock.runFor(250);
  await page.clock.resume();
  await expect(itemRow(leaf)).toBeVisible();
  expect(searchRequests().map((url) => url.searchParams.get('search'))).toEqual([leaf.sku]);

  await search.fill(`TREE-${suffix}`);
  await expect(itemRow(root)).toBeVisible();
  await expect(itemRow(child)).toHaveCount(0);
  await page.getByRole('button', { name: /BIN-A1/ }).first().click();
  await expect.poll(() => searchRequests().some((url) => url.searchParams.get('locationId') === location.id)).toBe(true);
  await expect(itemRow(root)).toBeVisible();
  await expect(page.getByText('Розкрийте вкладені айтеми, щоб переглянути всі збіги за фільтром.')).toBeVisible();
  await itemRow(root).getByRole('button', { name: `Розкрити вкладені айтеми: ${root.name}` }).click();
  await expect(itemRow(child)).toBeVisible();
  expect(searchRequests().some((url) => url.searchParams.get('parentItemId') === root.id &&
    url.searchParams.get('locationId') === location.id && url.searchParams.get('search') === `TREE-${suffix}`)).toBe(true);
  await search.fill('no-matching-item-for-' + suffix);
  await expect(page.getByText('Айтемів за обраним фільтром не знайдено')).toBeVisible();
  expect(requests.every((url) => url.pathname === '/api/items/level')).toBe(true);
});

test('normal API exposes no demo route or button', async ({ page }) => {
  expect((await page.request.get('/api/demo/status')).status()).toBe(404);
  expect((await page.request.post('/api/demo/login', {
    headers: { Origin: 'https://stage.reservoir.pp.ua' },
  })).status()).toBe(404);
  await page.goto('/app');
  await expect(page.locator('#login-email')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Спробувати демо' })).toHaveCount(0);
});

test('Stage demo UI enters the shared admin session without sending a password', async ({ page }) => {
  let signedIn = false;
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'stage-admin@warehouse.local',
    name: 'Stage Admin', role: 'admin', isActive: true,
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
  await page.route('**/api/demo/status', (route) => route.fulfill({ json: { enabled: true } }));
  await page.route('**/api/demo/login', async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postData()).toBeNull();
    signedIn = true;
    await route.fulfill({ json: { ok: true } });
  });
  await page.route('**/api/auth/me', (route) => signedIn
    ? route.fulfill({ json: { user } })
    : route.fulfill({ status: 401, json: { error: 'Authentication required' } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [] } }));
  await page.route('**/api/items**', (route) => route.fulfill({
    json: new URL(route.request().url()).pathname === '/api/items/level'
      ? { items: [], nextCursor: null } : { items: [] },
  }));
  await page.route('**/api/stock-moves/page**', (route) => route.fulfill({ json: { stockMoves: [], nextCursor: null } }));
  await page.route('**/api/auth/logout', async (route) => {
    signedIn = false;
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Спробувати демо' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText('Демо', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Обліковий запис.*Stage Admin/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Демо', { exact: true })).toBeVisible();
  const brand = page.getByRole('heading', { name: 'Warehouse ERP', exact: true });
  const uaBadge = page.getByText('Демо', { exact: true });
  expect((await uaBadge.boundingBox()).x).toBeGreaterThan((await brand.boundingBox()).x);
  await expect(page.getByText('Локації · Вкладені айтеми · Рухи запасів', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Налаштування', exact: true }).click();
  await page.getByRole('dialog', { name: 'Налаштування' }).getByRole('button', { name: 'English' }).click();
  await page.keyboard.press('Escape');
  const englishBadge = page.getByText('Demo', { exact: true });
  await expect(englishBadge).toBeVisible();
  expect((await englishBadge.boundingBox()).x).toBeGreaterThan((await brand.boundingBox()).x);
  await expect(page.getByText('Locations · Nested items · Stock moves', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Українська' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Обліковий запис/ }).click();
  await page.getByRole('button', { name: 'Вийти', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Спробувати демо' })).toBeVisible();
});

test('public landing is localized, responsive and links to sign-in and isolated Stage', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Твій склад. Під повним контролем.');
  await expect(page.getByText('Ілюстративні дані', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Спробувати демо' }).first()).toHaveAttribute('href', 'https://stage.reservoir.pp.ua/');
  await expect(page.locator('#login-email')).toHaveCount(0);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your warehouse. Under full control.');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your warehouse. Under full control.');
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.getByRole('banner').getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('#login-email')).toBeVisible();
  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('#login-email')).toBeVisible();
});

test('public landing remains visible when the session service fails', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 503, json: { error: 'Unavailable' } }));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Увійти' })).toBeVisible();
});

test('ERP settings modal preserves themes, locale and account access on mobile and desktop', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const login = await page.request.post('/api/auth/login', {
    data: { email: 'admin@warehouse.local', password: 'Admin12345!' },
  });
  expect(login.status()).toBe(200);
  await page.goto('/app');
  const html = page.locator('html');
  const gear = page.getByRole('button', { name: 'Налаштування', exact: true });
  const settings = page.getByRole('dialog', { name: 'Налаштування' });
  const themes = settings.getByRole('group', { name: 'Тема інтерфейсу' });
  const panel = page.locator('main [data-slot="card"]').filter({ has: page.getByText('Локації складу', { exact: true }) });
  await expect(gear).toBeVisible();
  await expect(page.getByRole('group', { name: 'Тема інтерфейсу' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Мова' })).toHaveCount(0);
  const avatar = page.getByRole('button', { name: /Обліковий запис/ });
  expect((await gear.boundingBox()).x).toBeLessThan((await avatar.boundingBox()).x);
  await gear.click();
  await expect(settings).toBeVisible();
  await expect(themes.getByRole('button', { name: 'Системна', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(panel).toHaveCSS('background-color', 'rgb(17, 25, 35)');

  await themes.getByRole('button', { name: 'Світла', exact: true }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
  await expect(panel).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await expect(gear).toBeFocused();
  await page.reload();
  await gear.click();
  await expect(themes.getByRole('button', { name: 'Світла', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(html).not.toHaveClass(/\bdark\b/);

  await themes.getByRole('button', { name: 'Темна', exact: true }).click();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveClass(/\bdark\b/);
  await settings.getByRole('button', { name: 'Закрити', exact: true }).click();
  await expect(settings).toBeHidden();
  await page.getByRole('button', { name: 'Нова локація' }).click();
  const dialog = page.getByRole('dialog', { name: 'Нова локація' });
  await expect(dialog).toHaveCSS('background-color', 'rgb(19, 28, 40)');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await gear.click();
  await themes.getByRole('button', { name: 'Системна', exact: true }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload();
  await gear.click();
  await expect(themes.getByRole('button', { name: 'Системна', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await settings.getByRole('button', { name: 'English' }).click();
  const english = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(english.getByRole('group', { name: 'Interface theme' }).getByRole('button', { name: 'System', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 320, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await english.getByRole('group', { name: 'Interface theme' }).getByRole('button', { name: 'Light', exact: true }).click();
  await english.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(english).toBeHidden();
  await page.getByRole('button', { name: /Account/ }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('group', { name: 'Interface theme' }).getByRole('button', { name: 'Light', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(html).not.toHaveClass(/\bdark\b/);
});

test('invalid stored theme falls back to the live system preference', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  await page.evaluate(() => localStorage.setItem('warehouse.theme', 'invalid-theme'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
});

test('invalid stored language falls back to Ukrainian', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('warehouse.language', 'unsupported'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Твій склад. Під повним контролем.');
});
