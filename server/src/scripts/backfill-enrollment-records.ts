/**
 * Backfill EnrollmentRecord rows from existing requirement activity.
 *
 * For every term, students who already have StudentRequirement rows are given
 * an enrollment row synthesized from their current profile (course, year level,
 * section). This lets term dashboards and analytics use the enrollment roster
 * instead of inferring it from requirement rows.
 *
 * Safety properties:
 *   - DRY RUN by default. Nothing is written without `--apply`.
 *   - Never overwrites an existing EnrollmentRecord (create-only, skipDuplicates).
 *   - Only terms with requirement rows are considered; `--term` limits the run.
 *   - Every applied term writes an audit entry recording the synthesized source.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/backfill-enrollment-records.ts
 *   ... -- --term "2025-2026 SECOND_SEMESTER"   # specific term (id or label)
 *   ... -- --apply                              # actually insert
 *   ... -- --json                               # machine-readable report
 */
import { prisma } from '../lib/prisma.js';

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function termLabel(t: { academicYear: string; term: string }): string {
  return `${t.academicYear} ${t.term}`;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const asJson = process.argv.includes('--json');
  const termArg = argValue('--term');

  const terms = await prisma.academicTerm.findMany({
    orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
  });

  const selectedTerms = termArg
    ? terms.filter(
        (t) => t.id === termArg || termLabel(t).toLowerCase() === termArg.toLowerCase()
      )
    : terms;

  if (termArg && selectedTerms.length === 0) {
    throw new Error(`Term not found: ${termArg}`);
  }

  const report: Array<{
    termId: string;
    term: string;
    studentsWithRequirementRows: number;
    existingEnrollmentRows: number;
    missingEnrollmentRows: number;
    created: number;
  }> = [];

  for (const term of selectedTerms) {
    const pairs = await prisma.studentRequirement.groupBy({
      by: ['studentId'],
      where: { termId: term.id },
    });
    if (pairs.length === 0) continue;

    const studentIds = pairs.map((p) => p.studentId);
    const [profiles, existing] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: studentIds } },
        select: {
          id: true,
          profile: { select: { course: true, yearLevel: true, section: true } },
        },
      }),
      prisma.enrollmentRecord.findMany({
        where: { termId: term.id, studentId: { in: studentIds } },
        select: { studentId: true },
      }),
    ]);

    const existingIds = new Set(existing.map((row) => row.studentId));
    const missing = profiles
      .filter((student) => !existingIds.has(student.id))
      .map((student) => ({
        studentId: student.id,
        termId: term.id,
        course: student.profile?.course ?? 'Unassigned',
        yearLevel: student.profile?.yearLevel ?? 'Unspecified',
        section: student.profile?.section ?? 'N/A',
        isEnrolled: true,
        approvalStatus: 'APPROVED' as const,
        idValidatedAt: new Date(),
        source: 'BACKFILL',
      }));

    let created = 0;
    if (apply && missing.length > 0) {
      const result = await prisma.enrollmentRecord.createMany({
        data: missing,
        skipDuplicates: true,
      });
      created = result.count;

      await prisma.auditLog.create({
        data: {
          action: 'ENROLLMENT_BACKFILL',
          targetEntity: 'EnrollmentRecord',
          payloadDelta: {
            termId: term.id,
            term: termLabel(term),
            created,
            source: 'SYNTHESIZED_FROM_PROFILE',
          },
        },
      });
    }

    report.push({
      termId: term.id,
      term: termLabel(term),
      studentsWithRequirementRows: studentIds.length,
      existingEnrollmentRows: existing.length,
      missingEnrollmentRows: missing.length,
      created,
    });
  }

  const totals = report.reduce(
    (acc, row) => ({
      studentsWithRequirementRows: acc.studentsWithRequirementRows + row.studentsWithRequirementRows,
      existingEnrollmentRows: acc.existingEnrollmentRows + row.existingEnrollmentRows,
      missingEnrollmentRows: acc.missingEnrollmentRows + row.missingEnrollmentRows,
      created: acc.created + row.created,
    }),
    { studentsWithRequirementRows: 0, existingEnrollmentRows: 0, missingEnrollmentRows: 0, created: 0 }
  );

  const output = { mode: apply ? 'APPLY' : 'DRY_RUN', totals, terms: report };

  if (asJson) {
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  console.log(`\nEnrollment backfill ${apply ? 'APPLY' : 'DRY RUN'}`);
  console.log('─'.repeat(86));
  if (report.length === 0) {
    console.log('No terms have requirement rows; nothing to synthesize.');
    return;
  }
  for (const row of report) {
    console.log(
      `  ${row.term.padEnd(24)} students=${String(row.studentsWithRequirementRows).padStart(5)}` +
        ` existing=${String(row.existingEnrollmentRows).padStart(5)}` +
        ` missing=${String(row.missingEnrollmentRows).padStart(5)}` +
        ` created=${String(row.created).padStart(5)}`
    );
  }
  console.log('─'.repeat(86));
  console.log(
    `Terms ${report.length} | students ${totals.studentsWithRequirementRows} | existing ${totals.existingEnrollmentRows} | missing ${totals.missingEnrollmentRows} | created ${totals.created}`
  );
  if (!apply && totals.missingEnrollmentRows > 0) {
    console.log('\nNo rows were written (dry run). Re-run with --apply to create them.');
  }
}

main()
  .catch((err) => {
    console.error('Enrollment backfill failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
