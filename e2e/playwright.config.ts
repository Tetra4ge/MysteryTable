import path from 'node:path';
import dotenv from 'dotenv';
import { defineConfig, devices } from '@playwright/test';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const DASHBOARD_URL = process.env.DASHBOARD_URL || 'http://localhost:3000';
const API_URL = process.env.API_URL || 'http://localhost:8000';

export default defineConfig({
  testDir: './tests',
  globalSetup: './fixtures/global_setup.ts',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: DASHBOARD_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'cd ../backend && uv run uvicorn main:app --port 8000',
      url: `${API_URL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'cd ../dashboard && npm run dev -- --port 3000',
      url: DASHBOARD_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
