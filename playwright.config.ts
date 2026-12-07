import { defineConfig } from '@playwright/test';
import { config as loadEnv } from 'dotenv';

const testEnv = loadEnv({ path: '.env.test' }).parsed ?? {};
const testDatabaseUrl = (testEnv.DATABASE_URL || '')
  .replace('connection_limit=20', 'connection_limit=5')
  .replace('pool_timeout=30', 'pool_timeout=60');

/**
 * Real-browser regression suite. It always uses the isolated .env.test Neon
 * branch; global setup reseeds that branch before the run.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  globalSetup: './e2e/global-setup.ts',
  reporter: [['line']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    browserName: 'chromium',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx server/src/index.ts',
      env: {
        ...process.env,
        ...testEnv,
        PORT: '5000',
        DATABASE_URL: testDatabaseUrl,
      },
      port: 5000,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
