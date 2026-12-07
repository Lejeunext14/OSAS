import { execSync } from 'node:child_process';

/**
 * Reseed the isolated test branch before every browser run. The suite is for
 * real flows, so it must never inherit stale or production data.
 */
export default async function globalSetup() {
  if (process.env.E2E_SKIP_SEED === '1') {
    console.log('E2E_SKIP_SEED=1 — reusing the current isolated test-branch data.');
    return;
  }

  execSync('npx dotenv -e .env.test -- npx prisma db push --accept-data-loss', {
    stdio: 'inherit',
  });
  execSync('npx dotenv -e .env.test -- npx tsx prisma/seed.ts', {
    stdio: 'inherit',
    timeout: 600_000,
  });
}
