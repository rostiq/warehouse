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
