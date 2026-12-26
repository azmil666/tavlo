import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command:
        'DATABASE_URL=postgresql://tavlo:tavlo_dev_password@127.0.0.1:5433/tavlo_test FRONTEND_ORIGIN=http://127.0.0.1:5173 PORT=3001 AUTH_RATE_LIMIT_MAX=100 API_RATE_LIMIT_MAX=2000 pnpm --filter @tavlo/api start',
      url: 'http://127.0.0.1:3001/api/v1/health',
      reuseExistingServer: !process.env.CI,
      cwd: '..',
    },
    {
      command: 'pnpm --filter @tavlo/web dev --port 5173 --host 127.0.0.1',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: !process.env.CI,
      cwd: '..',
    },
  ],
});
