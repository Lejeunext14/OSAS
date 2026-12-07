/**
 * Additive seeding of the demo admin/student accounts listed in prisma/demoAccounts.ts.
 *
 * Unlike `prisma/seed.ts`, this never deletes anything: it only creates accounts that
 * do not exist yet, then syncs their clearance requirements and default org memberships
 * for the active term. Safe to run against an existing (non-empty) database.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/seed-demo-accounts.ts
 */
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import {
  DEMO_ADMINS,
  DEMO_STUDENTS,
  DEMO_ADMIN_PASSWORD,
  DEMO_STUDENT_PASSWORD,
} from '../../../prisma/demoAccounts.js';

async function main() {
  const demoAdminPasswordHash = hashPassword(DEMO_ADMIN_PASSWORD);
  const demoStudentPasswordHash = hashPassword(DEMO_STUDENT_PASSWORD);
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

  let createdAdmins = 0;
  let linkedEmails = 0;
  for (const admin of DEMO_ADMINS) {
    const existing = await prisma.user.findUnique({
      where: { loginId: admin.loginId },
      include: { profile: true },
    });
    if (existing) {
      console.log(`  = admin ${admin.loginId} already exists`);
      if (existing.profile && !existing.profile.email) {
        await prisma.profile.update({ where: { id: existing.profile.id }, data: { email: admin.email } });
        linkedEmails += 1;
        console.log(`    ~ linked email ${admin.email}`);
      }
      continue;
    }
    await prisma.user.create({
      data: {
        loginId: admin.loginId,
        passwordHash: demoAdminPasswordHash,
        role: 'ADMIN',
        profile: {
          create: {
            firstName: admin.firstName,
            lastName: admin.lastName,
            email: admin.email,
            department: admin.department,
            bio: admin.bio,
          },
        },
      },
    });
    createdAdmins += 1;
    console.log(`  + admin ${admin.loginId} (${admin.firstName} ${admin.lastName})`);
  }

  let createdStudents = 0;
  for (const student of DEMO_STUDENTS) {
    const existing = await prisma.user.findUnique({
      where: { loginId: student.loginId },
      include: { profile: true },
    });
    if (existing) {
      console.log(`  = student ${student.loginId} already exists`);
      if (existing.profile && !existing.profile.email) {
        await prisma.profile.update({ where: { id: existing.profile.id }, data: { email: student.email } });
        linkedEmails += 1;
        console.log(`    ~ linked email ${student.email}`);
      }
      continue;
    }

    const user = await prisma.user.create({
      data: {
        loginId: student.loginId,
        passwordHash: demoStudentPasswordHash,
        role: 'STUDENT',
        profile: {
          create: {
            schoolId: student.schoolId,
            email: student.email,
            firstName: student.firstName,
            lastName: student.lastName,
            course: student.course,
            department: student.department,
            yearLevel: student.yearLevel,
            section: student.section,
            campus: student.campus,
            status: student.status,
            bio: student.bio,
            academicHistory: [
              {
                academicYear: '2025-2026',
                semester: '1st Semester',
                yearLevel: student.yearLevel,
                section: student.section,
                department: student.department,
              },
            ],
          },
        },
      },
    });

    if (activeTerm) {
      await RuleEngineService.syncStudentRequirements(user.id, student.course, activeTerm.id);
      await RuleEngineService.syncStatusRequirements(user.id, student.status, activeTerm.id);
      await RuleEngineService.syncDefaultOrgMemberships(user.id, student.course, activeTerm.id);
    } else {
      console.warn(`  ! no active academic term — skipped requirements for ${student.loginId}`);
    }

    createdStudents += 1;
    console.log(
      `  + student ${student.loginId} (${student.firstName} ${student.lastName}, ${student.course}, ${student.status})`
    );
  }

  await prisma.auditLog.create({
    data: {
      action: 'DEMO_ACCOUNTS_SEEDED',
      targetEntity: 'User',
      payloadDelta: { admins: createdAdmins, students: createdStudents, linkedEmails },
    },
  });

  console.log(
    `Done: ${createdAdmins} admin(s) and ${createdStudents} student(s) created; ${linkedEmails} existing profile(s) linked to an email.`
  );
}

main()
  .catch((error) => {
    console.error('Seeding demo accounts failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
