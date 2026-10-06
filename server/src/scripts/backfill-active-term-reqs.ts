/**
 * One-off script: provision student_requirement rows for the currently active
 * academic term for all students who don't yet have them.
 *
 * Run with:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/backfill-active-term-reqs.ts
 */
import { prisma } from '../lib/prisma.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';

async function main() {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  if (!activeTerm) {
    console.log('No active term found — nothing to provision.');
    return;
  }
  console.log(`Active term: ${activeTerm.academicYear} ${activeTerm.term} (${activeTerm.id})`);

  const before = await prisma.studentRequirement.count({ where: { termId: activeTerm.id } });
  console.log(`Existing reqs for this term: ${before}`);

  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    select: { id: true, profile: { select: { course: true } } },
  });

  const rows = students
    .map((s) => ({ studentId: s.id, course: s.profile?.course ?? '' }))
    .filter((s) => s.course !== '');

  console.log(`Students to sync: ${rows.length}`);
  if (rows.length > 0) {
    await RuleEngineService.syncStudentRequirementsBatch(rows, activeTerm.id);
  }

  const after = await prisma.studentRequirement.count({ where: { termId: activeTerm.id } });
  console.log(`Reqs after provision: ${after} (+${after - before} created)`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
