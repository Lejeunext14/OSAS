import { defineConfig } from '@playwright/test';
import { config as loadEnv } from 'dotenv';

/**
 * Screenshot capture for Chapter IV of the paper (not a test suite).
 *
 * Local mode (default): starts the API with .env.e2e (local Postgres, seeded
 * demo data) and the Vite dev server, then captures every page.
 *   npm run db:push:e2e && npm run db:seed:e2e
 *   npm run screens
 *
 * Live mode: set SCREENS_BASE_URL to a deployed site and pass credentials
 * through SCREENS_* environment variables (see e2e/screens/chapter4.spec.ts).
 * No servers are started in this mode.
 */
const liveBaseUrl = process.env.SCREENS_BASE_URL;
const e2eEnv = loadEnv({ path: '.env.e2e' }).parsed ?? {};

export default defineConfig({
  testDir: './e2e/screens',
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [['list']],
  outputDir: './test-results/screens',
  use: {
    baseURL: liveBaseUrl || 'http://127.0.0.1:5173',
    browserName: 'chromium',
    channel: process.env.SCREENS_CHANNEL || 'chrome',
    headless: true,
    viewport: { width: 1600, height: 820 },
    deviceScaleFactor: 1.5,
    colorScheme: 'light',
  },
  webServer: liveBaseUrl
    ? undefined
    : [
        {
          command: 'npx tsx server/src/index.ts',
          env: { ...process.env, ...e2eEnv, PORT: '5000' },
          port: 5000,
          reuseExistingServer: true,
          timeout: 120_000,
        },
        {
          command: 'npm run dev -- --host 127.0.0.1',
          env: { ...process.env, VITE_API_URL: e2eEnv.VITE_API_URL || 'http://localhost:5000/api/v1' },
          url: 'http://127.0.0.1:5173',
          reuseExistingServer: true,
          timeout: 120_000,
        },
      ],
});
