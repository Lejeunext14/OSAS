/**
 * One-time, idempotent password migration.
 *
 * Every legacy plaintext row is replaced with a scrypt hash of the same value,
 * so existing users keep their current password and are upgraded at rest.
 * Rows still on the shared default student password are flagged for claim.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/migrate-passwords.ts --dry-run
 *   npx dotenv -e .env -- npx tsx server/src/scripts/migrate-passwords.ts
 */
import { PrismaClient } from '@prisma/client';
import { hashPassword, isHashedPassword } from '../lib/password.js';

// Use the direct (unpooled) connection: hashing hundreds of rows can outlive
// the pooled connection's idle window on serverless Postgres.
const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL },
  },
});

const DRY_RUN = process.argv.includes('--dry-run');
const DEFAULT_STUDENT_PASSWORD = 'password123';

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, loginId: true, passwordHash: true },
  });

  const legacy = users.filter((user) => !isHashedPassword(user.passwordHash));
  console.log(`Scanned ${users.length} accounts; ${legacy.length} legacy plaintext password(s).`);

  if (DRY_RUN) {
    console.log('Dry run only — no passwords were changed.');
    return;
  }

  let migrated = 0;
  for (const user of legacy) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(user.passwordHash),
        ...(user.passwordHash === DEFAULT_STUDENT_PASSWORD
          ? { mustChangePassword: true }
          : {}),
      },
    });
    migrated += 1;
  }

  const remaining = await prisma.user.count({
    where: { passwordHash: { not: { startsWith: 'scrypt$' } } },
  });

  console.log(`Migrated ${migrated} account(s). Remaining plaintext rows: ${remaining}.`);
}

main()
  .catch((error) => {
    console.error('Password migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
