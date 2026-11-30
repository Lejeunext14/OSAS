/**
 * Normalize every student profile to the single campus this deployment uses.
 *
 * The system serves only the Mamburao campus, but older records (seed data,
 * manual enrollment, imports) may still hold "San Jose", "Sablayan", or null.
 * This script rewrites those values to "Mamburao".
 *
 * Dry run by default. Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/normalize-campus.ts
 *   ... -- --apply     # actually update profiles
 *   ... -- --json      # machine-readable report
 */
import { prisma } from '../lib/prisma.js';

const CAMPUS = 'Mamburao';

async function main() {
  const apply = process.argv.includes('--apply');
  const asJson = process.argv.includes('--json');

  const staleProfiles = await prisma.profile.findMany({
    where: {
      OR: [{ campus: null }, { campus: { not: CAMPUS } }],
    },
    select: { id: true, campus: true },
  });

  const counts = new Map<string, number>();
  for (const profile of staleProfiles) {
    const key = profile.campus ?? '(null)';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let updated = 0;
  if (apply && staleProfiles.length > 0) {
    const result = await prisma.profile.updateMany({
      where: { id: { in: staleProfiles.map((profile) => profile.id) } },
      data: { campus: CAMPUS },
    });
    updated = result.count;
  }

  const report = {
    mode: apply ? 'APPLY' : 'DRY_RUN',
    targetCampus: CAMPUS,
    staleProfiles: staleProfiles.length,
    updated,
    byCurrentValue: Object.fromEntries([...counts.entries()].sort()),
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`\nCampus normalization ${apply ? 'APPLY' : 'DRY RUN'} -> ${CAMPUS}`);
  console.log('─'.repeat(60));
  if (counts.size === 0) {
    console.log('  Every profile already uses the single campus.');
  } else {
    for (const [value, count] of [...counts.entries()].sort()) {
      console.log(`  ${value.padEnd(12)} ${String(count).padStart(5)}`);
    }
  }
  console.log('─'.repeat(60));
  console.log(
    `Profiles needing change: ${staleProfiles.length} | updated: ${updated}`
  );
  if (!apply && staleProfiles.length > 0) {
    console.log('\nNo rows were written (dry run). Re-run with --apply to update them.');
  }
}

main()
  .catch((err) => {
    console.error('Campus normalization failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
