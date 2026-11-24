/**
 * Backfill missing default organization memberships.
 *
 * Every student is expected to belong to SSG (campus-wide) plus the
 * organization for their course (BSIT -> PADC, BEEd -> BEED, ...). Students
 * created before automatic membership sync, or created directly outside the
 * normal registration/import/seed flows, can be missing those rows.
 *
 * This script is additive and non-destructive: it only creates missing
 * memberships and never removes or changes existing ones.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/backfill-default-org-memberships.ts
 *   ... -- --course BSIT          # limit to one course
 *   ... -- --apply                # actually create rows
 *   ... -- --json                 # machine-readable report
 */
import { prisma } from '../lib/prisma.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const apply = process.argv.includes('--apply');
  const asJson = process.argv.includes('--json');
  const courseArg = argValue('--course');

  const allCourses = Object.keys(RuleEngineService.DEFAULT_ORG_MEMBERSHIPS);
  if (courseArg && !allCourses.includes(courseArg)) {
    throw new Error(
      `Unknown course: ${courseArg}. Expected one of: ${allCourses.join(', ')}`
    );
  }
  const courses = courseArg ? [courseArg] : allCourses;

  const [students, activeOrgs] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'STUDENT', profile: { course: { in: courses } } },
      select: {
        id: true,
        loginId: true,
        profile: { select: { course: true } },
        memberships: { select: { orgId: true } },
      },
    }),
    prisma.organization.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, orgCode: true },
    }),
  ]);

  const orgIdByCode = new Map(
    activeOrgs.map((org) => [org.orgCode.toUpperCase(), org.id])
  );

  const report = courses.map((course) => ({
    course,
    expectedOrgCodes: RuleEngineService.DEFAULT_ORG_MEMBERSHIPS[course],
    unmatchedOrgCodes: RuleEngineService.DEFAULT_ORG_MEMBERSHIPS[course].filter(
      (code) => !orgIdByCode.has(code.toUpperCase())
    ),
    studentsWithCourse: 0,
    studentsMissingMemberships: 0,
    missingMemberships: 0,
    created: 0,
  }));
  const reportByCourse = new Map(report.map((row) => [row.course, row]));

  const rowsToCreate: Array<{
    orgId: string;
    userId: string;
    role: string;
    status: string;
  }> = [];

  for (const student of students) {
    const course = student.profile?.course;
    if (!course) continue;
    const row = reportByCourse.get(course);
    if (!row) continue;

    row.studentsWithCourse++;

    const expectedOrgIds = new Set(
      (RuleEngineService.DEFAULT_ORG_MEMBERSHIPS[course] ?? [])
        .map((code) => orgIdByCode.get(code.toUpperCase()))
        .filter((id): id is string => Boolean(id))
    );
    const existingOrgIds = new Set(student.memberships.map((m) => m.orgId));
    const missingOrgIds = [...expectedOrgIds].filter((id) => !existingOrgIds.has(id));

    if (missingOrgIds.length > 0) {
      row.studentsMissingMemberships++;
      row.missingMemberships += missingOrgIds.length;
      for (const orgId of missingOrgIds) {
        rowsToCreate.push({
          orgId,
          userId: student.id,
          role: 'MEMBER',
          status: 'ACTIVE',
        });
      }
    }
  }

  if (apply && rowsToCreate.length > 0) {
    const result = await prisma.orgMembership.createMany({
      data: rowsToCreate,
      skipDuplicates: true,
    });

    // createMany returns the total created. Attribute the planned rows per
    // course; skipDuplicates can only lower the total in a concurrent run.
    for (const row of report) row.created = row.missingMemberships;
    const planned = report.reduce((sum, row) => sum + row.created, 0);
    if (result.count < planned) {
      const diff = planned - result.count;
      report[report.length - 1].created -= diff;
    }

    await prisma.auditLog.create({
      data: {
        action: 'DEFAULT_ORG_MEMBERSHIP_BACKFILL',
        targetEntity: 'OrgMembership',
        payloadDelta: {
          courses,
          created: result.count,
          missingMemberships: rowsToCreate.length,
        },
      },
    });
  }

  const totals = report.reduce(
    (acc, row) => ({
      studentsWithCourse: acc.studentsWithCourse + row.studentsWithCourse,
      studentsMissingMemberships:
        acc.studentsMissingMemberships + row.studentsMissingMemberships,
      missingMemberships: acc.missingMemberships + row.missingMemberships,
      created: acc.created + row.created,
    }),
    {
      studentsWithCourse: 0,
      studentsMissingMemberships: 0,
      missingMemberships: 0,
      created: 0,
    }
  );

  const output = {
    mode: apply ? 'APPLY' : 'DRY_RUN',
    totals,
    courses: report,
  };

  if (asJson) {
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  console.log(`\nDefault organization membership backfill ${apply ? 'APPLY' : 'DRY RUN'}`);
  console.log('─'.repeat(96));
  for (const row of report) {
    console.log(
      `  ${row.course.padEnd(10)} students=${String(row.studentsWithCourse).padStart(5)}` +
        ` missing=${String(row.studentsMissingMemberships).padStart(5)}` +
        ` memberships=${String(row.missingMemberships).padStart(6)}` +
        ` created=${String(row.created).padStart(5)}` +
        (row.unmatchedOrgCodes.length > 0
          ? `  (no active org: ${row.unmatchedOrgCodes.join(', ')})`
          : '')
    );
  }
  console.log('─'.repeat(96));
  console.log(
    `Courses ${report.length} | students ${totals.studentsWithCourse} | missing students ${totals.studentsMissingMemberships} | memberships ${totals.missingMemberships} | created ${totals.created}`
  );
  if (!apply && totals.missingMemberships > 0) {
    console.log('\nNo rows were written (dry run). Re-run with --apply to create them.');
  }
}

main()
  .catch((err) => {
    console.error('Default membership backfill failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
