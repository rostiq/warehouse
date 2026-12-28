import { defineConfig, devices } from '@playwright/test';

const databaseUrl = process.env.WAREHOUSE_TEST_DATABASE_URL;
if (!databaseUrl) {
  throw new Error('Set WAREHOUSE_TEST_DATABASE_URL to a disposable local PostgreSQL database');
}
const database = new URL(databaseUrl);
if (!['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
    database.pathname !== '/warehouse_test') {
  throw new Error('Browser tests require a local warehouse_test database');
}

const apiOrigin = 'http://127.0.0.1:3101';
const webOrigin = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: webOrigin,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run start -w @warehouse/api',
      url: `${apiOrigin}/api/ready`,
      env: {
        DATABASE_URL: databaseUrl,
        NODE_ENV: 'test',
        PORT: '3101',
        SESSION_SECRET: 'playwright-test-only-secret',
        CORS_ORIGIN: webOrigin,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npm run dev -w @warehouse/web -- --host 127.0.0.1 --port 4173 --strictPort',
      url: webOrigin,
      env: { VITE_DEV_API_URL: apiOrigin },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
