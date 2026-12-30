import { expect, test } from '@playwright/test';

test('session errors preserve server message and HTTP fallback', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 503, json: { error: 'Session service unavailable' } }));
  await page.goto('/login');
  await expect(page.getByText('Session service unavailable', { exact: true })).toBeVisible();
  await page.unroute('**/api/auth/me');
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 503, contentType: 'text/plain', body: 'Unavailable' }));
  await page.getByRole('button', { name: 'Спробувати знову' }).click();
  await expect(page.getByText('HTTP 503', { exact: true })).toBeVisible();
});

const invalidResponseMessage = 'Некоректна відповідь сервера. Оновіть сторінку перед повторною спробою.';

for (const [name, response] of [
  ['invalid session shape', { status: 200, json: { user: { id: 'not-a-uuid' } } }],
  ['malformed JSON', { status: 200, contentType: 'application/json', body: '{' }],
  ['HTML instead of JSON', { status: 200, contentType: 'text/html', body: '<html>Unexpected</html>' }],
]) {
  test(`rejects ${name} and recovers on retry`, async ({ page }) => {
    await page.route('**/api/auth/me', (route) => route.fulfill(response));
    await page.goto('/login');
    await expect(page.getByText(invalidResponseMessage, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Обліковий запис/ })).toHaveCount(0);
    await page.unroute('**/api/auth/me');
    await page.route('**/api/auth/me', (route) => route.fulfill({
      status: 401, contentType: 'application/json', body: '{',
    }));
    await page.getByRole('button', { name: 'Спробувати знову' }).click();
    await expect(page.locator('#login-email')).toBeVisible();
  });
}

test('malformed inventory is an error state, not a render crash or empty list', async ({ page }) => {
  const user = {
    id: '11111111-1111-4111-8111-111111111111', email: 'fixture@example.com',
    name: 'Fixture Admin', role: 'admin', isActive: true,
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  };
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/locations', (route) => route.fulfill({ json: { locations: [] } }));
  await page.route('**/api/items**', (route) => route.fulfill({ json: { items: [{ id: user.id, quantity: '10' }] } }));
  await page.goto('/app');
  await expect(page.getByRole('button', { name: /Обліковий запис/ })).toBeVisible();
  await expect(page.getByRole('alert').getByText(invalidResponseMessage)).toBeVisible();
});

test('malformed successful login cannot populate the session cache', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Authentication required' } }));
  await page.route('**/api/auth/login', (route) => route.fulfill({ json: { user: { role: 'admin' } } }));
  await page.goto('/login');
  await page.locator('#login-email').fill('fixture@example.com');
  await page.locator('#login-password').fill('test-password');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page.getByRole('alert').getByText(invalidResponseMessage)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('typed API errors localize by code regardless of server message', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Authentication required' } }));
  await page.route('**/api/auth/login', (route) => route.fulfill({ status: 401, json: { code: 'INVALID_CREDENTIALS', error: 'Changed server wording' } }));
  await page.goto('/login');
  await page.locator('#login-email').fill('fixture@example.com');
  await page.locator('#login-password').fill('test-password');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page.getByRole('alert')).toHaveText('Неправильна електронна адреса або пароль');
});

test('typed validation errors preserve field-level feedback', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Authentication required' } }));
  await page.route('**/api/auth/login', (route) => route.fulfill({
    status: 400, json: { code: 'VALIDATION_FAILED', error: {
      message: 'Validation failed', fieldErrors: { email: ['Invalid email address'] }, formErrors: [],
    } },
  }));
  await page.goto('/login');
  await page.locator('#login-email').fill('fixture@example.com');
  await page.locator('#login-password').fill('test-password');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page.getByRole('alert')).toHaveText('Введіть коректну електронну адресу');
});

test('rate-limited login displays a localized actionable error', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Authentication required' } }));
  await page.route('**/api/auth/login', (route) => route.fulfill({
    status: 429,
    headers: { 'Retry-After': '60' },
    json: { code: 'LOGIN_RATE_LIMITED', error: 'Too many login attempts. Try again later' },
  }));
  await page.goto('/login');
  await page.locator('#login-email').fill('fixture@example.com');
  await page.locator('#login-password').fill('test-password');
  await page.getByRole('button', { name: 'Увійти в систему' }).click();
  await expect(page.getByRole('alert')).toHaveText('Забагато спроб входу. Спробуйте пізніше');
  await expect(page).toHaveURL(/\/login$/);
});
