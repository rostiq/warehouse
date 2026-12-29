import { expect, test } from '@playwright/test';

function operation(page, method, path) {
  return page.locator(`.opblock.opblock-${method}`).filter({
    has: page.locator('.opblock-summary-path').filter({ hasText: new RegExp(`^${path}$`) }),
  });
}

async function executeGet(page, path) {
  const block = operation(page, 'get', path);
  await block.locator('.opblock-summary').click();
  await block.getByRole('button', { name: 'Try it out', exact: true }).click();
  const response = page.waitForResponse((response) =>
    response.url().endsWith('/api' + path) && response.request().method() === 'GET');
  await block.getByRole('button', { name: 'Execute', exact: true }).click();
  return response;
}

test('Swagger UI loads the contract and executes GET requests using the normal session', async ({ page }) => {
  const externalRequests = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173/')) externalRequests.push(request.url());
  });
  await page.goto('/api/docs');
  await expect(page.locator('.swagger-ui .info .title')).toContainText('Warehouse ERP API');

  const health = await executeGet(page, '/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ ok: true });

  const anonymous = await executeGet(page, '/auth/me');
  expect(anonymous.status()).toBe(401);

  const write = operation(page, 'post', '/stock-moves');
  await write.locator('.opblock-summary').click();
  await expect(write.getByRole('button', { name: 'Try it out', exact: true })).toHaveCount(0);

  const login = await page.request.post('/api/auth/login', {
    data: { email: 'admin@warehouse.local', password: 'Admin12345!' },
  });
  expect(login.status()).toBe(200);
  await page.goto('/api/docs/');
  const authenticated = await executeGet(page, '/auth/me');
  expect(authenticated.status()).toBe(200);
  expect((await authenticated.json()).user.email).toBe('admin@warehouse.local');
  expect(externalRequests).toEqual([]);
});
