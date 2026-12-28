import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('authentication, stock receipt, persistence and logout', async ({ page, context }) => {
  await page.goto('/');
  await page.locator('#login-email').fill('admin@warehouse.local');
  await page.locator('#login-password').fill('incorrect-test-password');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  await page.locator('#login-password').fill('Admin12345!');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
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
  await dialog.getByRole('button', { name: 'Надходження', exact: true }).click();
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
  await page.reload();
  await expect(page.locator('#login-email')).toBeVisible();
});
