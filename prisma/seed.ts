import { 
  PrismaClient, 
  UserRole, 
  StudentStatus, 
  SemesterTerm, 
  ReqCategory, 
  ReqStatus, 
  CalendarEventType 
} from '@prisma/client';
import { DEMO_ADMINS, DEMO_STUDENTS, DEMO_ADMIN_PASSWORD, DEMO_STUDENT_PASSWORD } from './demoAccounts.js';
import { RuleEngineService } from '../server/src/services/ruleEngine.service.js';
import { hashPassword } from '../server/src/lib/password.js';
import {
  ensureProgramDefaults,
  ensureSectionDefaults,
  ensureYearLevelDefaults,
} from '../server/src/services/academicConfig.service.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Preparing database...');

  // 1. Clean existing records in reverse dependency order
  await prisma.auditLog.deleteMany();
  await prisma.eventAttendance.deleteMany();
  await prisma.studentViolation.deleteMany();
  await prisma.officeHold.deleteMany();
  await prisma.officeStaff.deleteMany();
  await prisma.officeUnit.deleteMany();
  await prisma.enrollmentRecord.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.studentRequirement.deleteMany();
  await prisma.requirementDefinition.deleteMany();
  await prisma.orgMembership.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.academicTerm.deleteMany();
  await prisma.user.deleteMany();
  await prisma.yearLevel.deleteMany();
  await prisma.section.deleteMany();
  await prisma.program.deleteMany();

  // 1b. Restore the default academic configuration (programs, sections, year
  // levels) so forms and filters have values on a freshly seeded database.
  await ensureProgramDefaults();
  await ensureSectionDefaults();
  await ensureYearLevelDefaults();

  // 2. Seed office units used by cross-office clearance holds.
  await prisma.officeUnit.createMany({
    data: [
      { code: 'CLINIC', name: 'Clinic / Medical & Dental Unit' },
      { code: 'ADMISSION', name: 'Admission Office' },
      { code: 'GUIDANCE', name: 'Guidance Office' },
      { code: 'MARKETING', name: 'Marketing Office' },
      { code: 'NSRP', name: 'NSRP / Graduation Continuation' },
    ],
    skipDuplicates: true,
  });

  // 3. Seed Active Academic Term
  const activeTerm = await prisma.academicTerm.create({
    data: {
      academicYear: '2025-2026',
      term: SemesterTerm.FIRST_SEMESTER,
      startDate: new Date('2025-08-01'),
      endDate: new Date('2025-12-31'),
      isActive: true,
    },
  });


  // 3. Seed Requirement Definitions (9 Administrative + Department Specifics)
  const reqDefsData = [
    { code: 'req_valid_id', name: 'Validated ID', category: ReqCategory.ADMINISTRATIVE, orderIndex: 1 },
    { code: 'req_class_slip', name: 'Class Admission Slip (No Pending)', category: ReqCategory.ADMINISTRATIVE, orderIndex: 2 },
    { code: 'req_handbook', name: 'Student Handbook Confirmation', category: ReqCategory.ADMINISTRATIVE, orderIndex: 3 },
    { code: 'req_email_receipt', name: 'Email Receipt Verification', category: ReqCategory.ADMINISTRATIVE, orderIndex: 4 },
    { code: 'req_guidance', name: 'Guidance Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 5 },
    { code: 'req_admission', name: 'Admission Office Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 6 },
    { code: 'req_medical', name: 'Medical & Dental Unit Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 7 },
    { code: 'req_library', name: 'Librarian Verification Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 8 },
    { code: 'req_org_slip', name: 'Orgs & Clubs Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 9 },
    
    // Org / Department clearances
    { code: 'req_ssg', name: 'SSG Clearance', category: ReqCategory.ORGANIZATION, orderIndex: 10 },
    { code: 'req_padc', name: 'PADC Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSIT', orderIndex: 11 },
    { code: 'req_it_club', name: 'IT Club Receipt', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSIT', orderIndex: 12 },
    { code: 'req_ymo', name: 'YMO Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BEEd', orderIndex: 11 },
    { code: 'req_edu_club', name: 'Education Club Receipt', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BEEd', orderIndex: 12 },
    { code: 'req_joes', name: 'JOES Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSBA-OM', orderIndex: 11 },
    { code: 'req_jfms', name: 'JFMS Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSBA-FM', orderIndex: 11 },
    { code: 'req_oeas', name: 'OEAS Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSOA', orderIndex: 11 },
    { code: 'req_biz_club', name: 'Business Club Receipt', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSBA-OM', orderIndex: 12 },

    // Graduating-only: claimed after clearance is complete
    { code: 'req_yearbook', name: 'Yearbook / Graduation Pictorial Claim', category: ReqCategory.ADMINISTRATIVE, targetStatus: StudentStatus.GRADUATED, orderIndex: 13 },
  ];

  const createdReqs: Record<string, string> = {};
  for (const def of reqDefsData) {
    const record = await prisma.requirementDefinition.create({ data: def });
    createdReqs[def.code] = record.id;
  }


  // 4. Seed Admin Users
  let adminUser: Awaited<ReturnType<typeof prisma.user.create>> | null = null;
  const demoAdminPasswordHash = hashPassword(DEMO_ADMIN_PASSWORD);
  const demoStudentPasswordHash = hashPassword(DEMO_STUDENT_PASSWORD);
  for (const admin of DEMO_ADMINS) {
    const created = await prisma.user.create({
      data: {
        loginId: admin.loginId,
        passwordHash: demoAdminPasswordHash,
        role: UserRole.ADMIN,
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
    if (!adminUser) adminUser = created;
  }
  const adminUserId = adminUser!.id;


  // 5. Seed Organizations
  const orgsData = [
    { loginId: 'ORG-SSG', orgCode: 'SSG', name: 'Supreme Student Government', category: 'Student Government' },
    { loginId: 'ORG-PADC', orgCode: 'PADC', name: 'Philippine Android Developers Community', category: 'BSIT', targetCourse: 'BSIT' },
    { loginId: 'ORG-OM', orgCode: 'OM', name: 'Operations Management Society', category: 'BSBA-OM', targetCourse: 'BSBA-OM' },
    { loginId: 'ORG-FM', orgCode: 'FM', name: 'Junior Financial Management Society', category: 'BSBA-FM', targetCourse: 'BSBA-FM' },
    { loginId: 'ORG-BEED', orgCode: 'BEEd', name: 'Young Mentors Organization', category: 'BEEd', targetCourse: 'BEEd' },
    { loginId: 'ORG-BSOA', orgCode: 'BSOA', name: 'Office Administration Society', category: 'BSOA', targetCourse: 'BSOA' },
  ];

  const orgIds: Record<string, string> = {};
  for (const org of orgsData) {
    const user = await prisma.user.create({
      data: {
        loginId: org.loginId,
        passwordHash: hashPassword(org.orgCode.toLowerCase() + '123'),
        role: UserRole.ORGANIZATION,
      },
    });

    const created = await prisma.organization.create({
      data: {
        userId: user.id,
        orgCode: org.orgCode,
        orgName: org.name,
        category: org.category,
        targetCourse: org.targetCourse,
      },
    });
    orgIds[org.orgCode] = created.id;
  }


  // 6. Seed Students & Profiles
  for (const st of DEMO_STUDENTS) {
    const user = await prisma.user.create({
      data: {
        loginId: st.loginId,
        passwordHash: demoStudentPasswordHash,
        role: UserRole.STUDENT,
        profile: {
          create: {
            schoolId: st.schoolId,
            email: st.email,
            firstName: st.firstName,
            lastName: st.lastName,
            course: st.course,
            department: st.department,
            yearLevel: st.yearLevel,
            section: st.section,
            campus: st.campus,
            status: st.status,
            bio: st.bio,
            academicHistory: [
              {
                academicYear: '2025-2026',
                semester: '1st Semester',
                yearLevel: st.yearLevel,
                section: st.section,
                department: st.department,
              },
            ],
          },
        },
      },
    });

    // Every seeded student is officially enrolled in the active term.
    await prisma.enrollmentRecord.create({
      data: {
        studentId: user.id,
        termId: activeTerm.id,
        course: st.course,
        yearLevel: st.yearLevel,
        section: st.section,
        isEnrolled: true,
        approvalStatus: 'APPROVED',
        idValidatedAt: new Date(),
        source: 'BACKFILL',
      },
    });

    // Assign Requirements for student
    const adminReqCodes = [
      'req_valid_id',
      'req_class_slip',
      'req_handbook',
      'req_email_receipt',
      'req_guidance',
      'req_admission',
      'req_medical',
      'req_library',
      'req_org_slip',
      'req_ssg',
    ];

    const courseSpecificReqs: Record<string, string[]> = {
      'BSIT': ['req_padc', 'req_it_club'],
      'BEEd': ['req_ymo', 'req_edu_club'],
      'BSBA-OM': ['req_joes', 'req_biz_club'],
      'BSBA-FM': ['req_jfms'],
      'BSOA': ['req_oeas'],
    };

    const targetReqs = [...adminReqCodes, ...(courseSpecificReqs[st.course] || [])];

    for (const [idx, code] of targetReqs.entries()) {
      const reqId = createdReqs[code];
      if (!reqId) continue;

      const isCleared = st.allCleared || idx < 4; // Alex 100%, others partially cleared

      await prisma.studentRequirement.create({
        data: {
          studentId: user.id,
          requirementId: reqId,
          termId: activeTerm.id,
          status: isCleared ? ReqStatus.CLEARED : ReqStatus.PENDING,
          verifiedById: isCleared ? adminUserId : null,
          verifiedAt: isCleared ? new Date() : null,
          remarks: isCleared ? 'Verified by SAS Office' : null,
        },
      });
    }

    // Match every other enrollment path: a student's course determines their
    // default organizations (SSG campus-wide plus the course org).
    await RuleEngineService.syncDefaultOrgMemberships(user.id, st.course, activeTerm.id, prisma);

    // Graduating-only claims (e.g. yearbook) are bound by status, never auto-cleared
    if (st.status === StudentStatus.GRADUATED) {
      await prisma.studentRequirement.create({
        data: {
          studentId: user.id,
          requirementId: createdReqs['req_yearbook'],
          termId: activeTerm.id,
          status: ReqStatus.PENDING,
        },
      });
    }
  }


  // 7. Seed Calendar Events
  await prisma.calendarEvent.createMany({
    data: [
      {
        title: 'General Assembly',
        time: '09:00 AM',
        location: 'Main Auditorium',
        type: CalendarEventType.MANDATORY,
        color: 'blue',
        date: new Date('2026-06-15T09:00:00Z'),
        termId: activeTerm.id,
      },
      {
        title: 'PADC Workshop',
        time: '01:30 PM',
        location: 'Lab 302',
        type: CalendarEventType.ORGANIZATION,
        color: 'purple',
        date: new Date('2026-06-18T13:30:00Z'),
        termId: activeTerm.id,
        orgId: orgIds['PADC'],
      },
      {
        title: 'Requirements Deadline',
        time: '05:00 PM',
        location: 'Registrar Office',
        type: CalendarEventType.ADMINISTRATIVE,
        color: 'red',
        date: new Date('2026-06-25T17:00:00Z'),
        termId: activeTerm.id,
      },
    ],
  });
  console.log('Database ready.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
