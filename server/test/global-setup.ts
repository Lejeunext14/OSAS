import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Seeds the shared test branch from scratch before the suite runs.
 * - Requires DATABASE_URL to already point at the .env.test branch (npm run
 *   test injects it via dotenv-cli).
 * - The existing seed (prisma/seed.ts) wipes all tables then creates a known
 *   baseline: active academic term, requirement definitions, admin user, orgs,
 *   and a small set of demo students.
 */
export default async function globalSetup() {
  const root = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
  const envPath = path.join(root, '.env.test');

  if (!process.env.DATABASE_URL) {
    throw new Error(
      `DATABASE_URL is not set. Run tests via 'npm run test' (loads ${envPath}).`
    );
  }
  if (!fs.existsSync(envPath)) {
    throw new Error(
      `Missing ${envPath}. Copy .env.example.test and fill in the Neon test branch URLs.`
    );
  }

  execSync('npx prisma db push', {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env },
  });
execSync('npx tsx prisma/seed.ts', {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env },
  });
}