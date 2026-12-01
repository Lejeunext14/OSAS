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

  let seedUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';
  if (seedUrl) {
    if (!seedUrl.includes('pool_timeout')) {
      seedUrl += (seedUrl.includes('?') ? '&' : '?') + 'pool_timeout=60';
    }
    if (!seedUrl.includes('connection_limit')) {
      seedUrl += '&connection_limit=20';
    }
  }

  const seedEnv = {
    ...process.env,
    DATABASE_URL: seedUrl,
  };

  execSync('npx prisma db push --accept-data-loss', {
    cwd: root,
    stdio: 'inherit',
    env: seedEnv,
  });

  try {
    execSync('npx tsx prisma/seed.ts', {
      cwd: root,
      stdio: 'inherit',
      env: seedEnv,
    });
  } catch {
    console.warn('Initial seed failed, retrying seed once...');
    execSync('npx tsx prisma/seed.ts', {
      cwd: root,
      stdio: 'inherit',
      env: seedEnv,
    });
  }
}