/**
 * Seed the current school year (2026-2027) with a realistic student body.
 *
 * The script is additive and idempotent: it creates the two semester terms,
 * 560 students, their enrollment records, requirement checklists, and default
 * org memberships. Re-running it skips rows that already exist.
 *
 * Cohort layout (defaults):
 *   - 440 students enrolled in BOTH semesters (carried over from 1st to 2nd)
 *   -  60 students enrolled in the 1st semester only (graduated/dropped/on leave)
 *   -  40 students registered for the 1st semester but pending ID validation
 *   -  20 students registered for the 2nd semester but pending ID validation
 *
 * This makes the 1st semester (540 records) larger than the 2nd semester
 * (460 records), while most 2nd-semester students are carry-overs.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/seed-school-year.ts
 *   ... -- --dry-run          # preview counts without writing
 *   ... -- --reset            # delete students created by a previous run
 *   ... -- --students 600     # override the total
 *   ... -- --no-activate      # keep the current active term unchanged
 *   ... -- --json             # machine-readable summary
 */
import {
  EnrollmentApprovalStatus,
  EnrollmentType,
  Prisma,
  ReqCategory,
  ReqStatus,
  SemesterTerm,
  StudentStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';

const ACADEMIC_YEAR = '2026-2027';
const CAMPUS = 'Mamburao';
const SEED_MARKER = 'Seeded AY 2026-2027 demo student';
const PASSWORD = 'password123';
const DEFAULT_TOTAL = 560;

const FIRST_TERM_DATES = {
  startDate: new Date('2026-08-03T00:00:00Z'),
  endDate: new Date('2026-12-18T23:59:59Z'),
};
const SECOND_TERM_DATES = {
  startDate: new Date('2027-01-11T00:00:00Z'),
  endDate: new Date('2027-05-28T23:59:59Z'),
};
const FIRST_DECISION_AT = new Date('2026-08-15T08:00:00Z');
const SECOND_DECISION_AT = new Date('2027-01-20T08:00:00Z');

const FIRST_NAMES = [
  'Maria', 'Jose', 'Juan', 'Ana', 'Mark', 'John', 'Angel', 'Joshua', 'Nicole', 'Christian',
  'Angela', 'Paolo', 'Jasmine', 'Miguel', 'Sofia', 'Gabriel', 'Andrea', 'Rafael', 'Bianca', 'Carlo',
  'Patricia', 'Daniel', 'Camille', 'Emmanuel', 'Kristine', 'Adrian', 'Michelle', 'Kenneth', 'Alyssa', 'Jomar',
  'Rhea', 'Nathaniel', 'Charmaine', 'Jerome', 'Darlene', 'Alvin', 'Roselle', 'Francis', 'Mylene', 'Dexter',
  'Loraine', 'Ivan', 'Kristel', 'Rolando', 'Editha', 'Ricardo', 'Marilyn', 'Eduardo', 'Josephine', 'Renato',
];

const LAST_NAMES = [
  'Santos', 'Reyes', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Rivera',
  'Gonzales', 'Ramos', 'Aquino', 'Villanueva', 'Castro', 'Salazar', 'Mercado', 'Manalo', 'Pascual', 'Dizon',
  'Navarro', 'Lim', 'Tan', 'Fernandez', 'Aguilar', 'Marquez', 'Domingo', 'Soriano', 'Velasco', 'Padilla',
  'Cabrera', 'Estrada', 'Lucero', 'Valdez', 'Roxas', 'Alonzo', 'Herrera', 'Magbanua', 'Malabanan', 'Abad',
  'Bernardo', 'Cortez', 'Fajardo', 'Javier', 'Lazaro', 'Macaraeg', 'Noble', 'Quinto', 'Salvador', 'Ubaldo',
];

// Weighted pool: BSIT 35%, BEEd 20%, BSBA-OM 20%, BSBA-FM 15%, BSOA 10%.
const COURSE_POOL = [
  'BSIT', 'BSIT', 'BSIT', 'BSIT', 'BSIT', 'BSIT', 'BSIT',
  'BEEd', 'BEEd', 'BEEd', 'BEEd',
  'BSBA-OM', 'BSBA-OM', 'BSBA-OM', 'BSBA-OM',
  'BSBA-FM', 'BSBA-FM', 'BSBA-FM',
  'BSOA', 'BSOA',
];

const DEPARTMENTS: Record<string, string> = {
  BSIT: 'College of Computer Studies',
  BEEd: 'College of Education',
  'BSBA-OM': 'College of Business Administration',
  'BSBA-FM': 'College of Business Administration',
  BSOA: 'College of Business and Accountancy',
};

const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const SECTIONS = ['A', 'B', 'C', 'D'];

const ADMIN_REQ_CODES = [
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

const COURSE_REQ_CODES: Record<string, string[]> = {
  BSIT: ['req_padc', 'req_it_club'],
  BEEd: ['req_ymo', 'req_edu_club'],
  'BSBA-OM': ['req_joes', 'req_biz_club'],
  'BSBA-FM': ['req_jfms'],
  BSOA: ['req_oeas'],
};

const COURSE_ORG_CODES: Record<string, string[]> = {
  BSIT: ['SSG', 'PADC'],
  BEEd: ['SSG', 'BEED'],
  'BSBA-OM': ['SSG', 'OM'],
  'BSBA-FM': ['SSG', 'FM'],
  BSOA: ['SSG', 'BSOA'],
};

const REQUIREMENT_DEFS: Prisma.RequirementDefinitionCreateManyInput[] = [
  { code: 'req_valid_id', name: 'Validated ID', category: ReqCategory.ADMINISTRATIVE, orderIndex: 1 },
  { code: 'req_class_slip', name: 'Class Admission Slip (No Pending)', category: ReqCategory.ADMINISTRATIVE, orderIndex: 2 },
  { code: 'req_handbook', name: 'Student Handbook Confirmation', category: ReqCategory.ADMINISTRATIVE, orderIndex: 3 },
  { code: 'req_email_receipt', name: 'Email Receipt Verification', category: ReqCategory.ADMINISTRATIVE, orderIndex: 4 },
  { code: 'req_guidance', name: 'Guidance Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 5 },
  { code: 'req_admission', name: 'Admission Office Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 6 },
  { code: 'req_medical', name: 'Medical & Dental Unit Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 7 },
  { code: 'req_library', name: 'Librarian Verification Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 8 },
  { code: 'req_org_slip', name: 'Orgs & Clubs Slip', category: ReqCategory.ADMINISTRATIVE, orderIndex: 9 },
  { code: 'req_ssg', name: 'SSG Clearance', category: ReqCategory.ORGANIZATION, orderIndex: 10 },
  { code: 'req_padc', name: 'PADC Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSIT', orderIndex: 11 },
  { code: 'req_it_club', name: 'IT Club Receipt', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSIT', orderIndex: 12 },
  { code: 'req_ymo', name: 'YMO Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BEEd', orderIndex: 11 },
  { code: 'req_edu_club', name: 'Education Club Receipt', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BEEd', orderIndex: 12 },
  { code: 'req_joes', name: 'JOES Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSBA-OM', orderIndex: 11 },
  { code: 'req_jfms', name: 'JFMS Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSBA-FM', orderIndex: 11 },
  { code: 'req_oeas', name: 'OEAS Clearance', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSOA', orderIndex: 11 },
  { code: 'req_biz_club', name: 'Business Club Receipt', category: ReqCategory.DEPARTMENTAL, targetCourse: 'BSBA-OM', orderIndex: 12 },
  { code: 'req_yearbook', name: 'Yearbook / Graduation Pictorial Claim', category: ReqCategory.ADMINISTRATIVE, targetStatus: StudentStatus.GRADUATED, orderIndex: 13 },
];

type Cohort = 'BOTH' | 'FIRST_ONLY' | 'FIRST_PENDING' | 'SECOND_PENDING';

interface StudentSpec {
  index: number;
  loginId: string;
  firstName: string;
  lastName: string;
  email: string;
  schoolId: string;
  course: string;
  department: string;
  yearLevel: string;
  section: string;
  status: StudentStatus;
  cohort: Cohort;
  hasFirst: boolean;
  hasSecond: boolean;
  enrollmentType: EnrollmentType;
}

interface CohortCounts {
  both: number;
  firstOnly: number;
  firstPending: number;
  secondPending: number;
}

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function cohortCounts(total: number): CohortCounts {
  const both = Math.max(0, Math.round(total * 0.786));
  const firstOnly = Math.max(0, Math.round(total * 0.107));
  const firstPending = Math.max(0, Math.round(total * 0.071));
  const secondPending = Math.max(0, total - both - firstOnly - firstPending);
  return { both, firstOnly, firstPending, secondPending };
}

function buildStudentSpecs(total: number): StudentSpec[] {
  const counts = cohortCounts(total);
  return Array.from({ length: total }, (_, index) => {
    const course = COURSE_POOL[index % COURSE_POOL.length];
    const department = DEPARTMENTS[course] ?? 'General Academic';
    let cohort: Cohort;

    if (index < counts.both) cohort = 'BOTH';
    else if (index < counts.both + counts.firstOnly) cohort = 'FIRST_ONLY';
    else if (index < counts.both + counts.firstOnly + counts.firstPending) cohort = 'FIRST_PENDING';
    else cohort = 'SECOND_PENDING';

    let status: StudentStatus = StudentStatus.ACTIVE;
    let yearLevel = YEAR_LEVELS[index % YEAR_LEVELS.length];

    if (cohort === 'FIRST_ONLY') {
      const offset = index - counts.both;
      const graduatedCutoff = Math.ceil(counts.firstOnly * 0.42);
      const droppedCutoff = Math.ceil(counts.firstOnly * 0.75);
      if (offset < graduatedCutoff) {
        status = StudentStatus.GRADUATED;
        yearLevel = '4th Year';
      } else if (offset < droppedCutoff) {
        status = StudentStatus.DROPPED;
      } else {
        status = StudentStatus.ON_LEAVE;
      }
    }

    const loginId = `26${String(index + 1).padStart(7, '0')}`;
    return {
      index,
      loginId,
      firstName: FIRST_NAMES[index % FIRST_NAMES.length],
      lastName: LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length],
      email: `${loginId}@omsc.edu.ph`,
      schoolId: loginId,
      course,
      department,
      yearLevel,
      section: SECTIONS[(index * 3) % SECTIONS.length],
      status,
      cohort,
      hasFirst: cohort !== 'SECOND_PENDING',
      hasSecond: cohort === 'BOTH' || cohort === 'SECOND_PENDING',
      enrollmentType: index % 11 === 0 ? EnrollmentType.IRREGULAR : EnrollmentType.REGULAR,
    };
  });
}

function academicHistory(spec: StudentSpec): Prisma.InputJsonValue {
  const entries: Prisma.InputJsonObject[] = [];
  if (spec.hasFirst) {
    entries.push({
      academicYear: ACADEMIC_YEAR,
      semester: '1st Semester',
      yearLevel: spec.yearLevel,
      section: spec.section,
      department: spec.department,
      course: spec.course,
    });
  }
  if (spec.hasSecond) {
    entries.push({
      academicYear: ACADEMIC_YEAR,
      semester: '2nd Semester',
      yearLevel: spec.yearLevel,
      section: spec.section,
      department: spec.department,
      course: spec.course,
    });
  }
  return entries;
}

function requirementStatus(term: 'FIRST' | 'SECOND', studentIndex: number, reqIndex: number): ReqStatus {
  // A small slice of students are fully cleared in every term.
  if (studentIndex % 13 === 0) return ReqStatus.CLEARED;

  const bucket = (studentIndex * 7 + reqIndex * 5) % 20;
  if (term === 'FIRST') {
    if (bucket < 10) return ReqStatus.CLEARED;
    if (bucket < 16) return ReqStatus.PENDING;
    if (bucket < 19) return ReqStatus.SUBMITTED;
    return ReqStatus.DEFICIENT;
  }
  if (bucket < 6) return ReqStatus.CLEARED;
  if (bucket < 13) return ReqStatus.PENDING;
  if (bucket < 18) return ReqStatus.SUBMITTED;
  return ReqStatus.FLAGGED;
}

function verifiedDate(term: 'FIRST' | 'SECOND', studentIndex: number, reqIndex: number): Date {
  const base = term === 'FIRST' ? Date.UTC(2026, 7, 1) : Date.UTC(2027, 0, 5);
  return new Date(base + ((studentIndex + reqIndex) % 28) * 24 * 60 * 60 * 1000);
}

async function insertBatched<T>(
  label: string,
  rows: T[],
  insert: (batch: T[]) => Promise<unknown>,
  batchSize = 800,
): Promise<void> {
  for (let index = 0; index < rows.length; index += batchSize) {
    await insert(rows.slice(index, index + batchSize));
  }
  if (rows.length > 0) {
    console.log(`  ${label.padEnd(24)} ${String(rows.length).padStart(6)} rows`);
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const reset = process.argv.includes('--reset');
  const asJson = process.argv.includes('--json');
  const activate = !process.argv.includes('--no-activate');
  const studentsArg = argValue('--students');
  const total = studentsArg ? Number.parseInt(studentsArg, 10) : DEFAULT_TOTAL;

  if (!Number.isFinite(total) || total < 1) {
    throw new Error('--students must be a positive integer.');
  }

  const specs = buildStudentSpecs(total);
  const counts = cohortCounts(total);
  const firstEnrollmentCount = specs.filter((spec) => spec.hasFirst).length;
  const secondEnrollmentCount = specs.filter((spec) => spec.hasSecond).length;
  const carriedOver = specs.filter((spec) => spec.hasFirst && spec.hasSecond).length;
  const pendingCount = counts.firstPending + counts.secondPending;
  const approvedCount = counts.both + counts.firstOnly;

  if (reset) {
    const seeded = await prisma.profile.findMany({
      where: { bio: SEED_MARKER },
      select: { userId: true },
    });
    if (dryRun) {
      console.log(`[dry run] Would delete ${seeded.length} previously seeded students.`);
    } else if (seeded.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: seeded.map((profile) => profile.userId) } } });
      console.log(`Reset: removed ${seeded.length} previously seeded students.`);
    }
  }

  if (dryRun) {
    const summary = {
      mode: 'DRY_RUN',
      academicYear: ACADEMIC_YEAR,
      totalStudents: total,
      cohorts: counts,
      firstSemesterEnrollments: firstEnrollmentCount,
      secondSemesterEnrollments: secondEnrollmentCount,
      carriedOver,
      approvedStudents: approvedCount,
      pendingApplicants: pendingCount,
    };
    if (asJson) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      console.log('\nSchool-year seed (dry run)');
      console.log('─'.repeat(56));
      console.log(`  Academic year           ${ACADEMIC_YEAR}`);
      console.log(`  Students                ${total}`);
      console.log(`  1st semester records    ${firstEnrollmentCount}`);
      console.log(`  2nd semester records    ${secondEnrollmentCount}`);
      console.log(`  Carried over            ${carriedOver}`);
      console.log(`  Approved / with records ${approvedCount}`);
      console.log(`  Pending applicants      ${pendingCount}`);
      console.log('─'.repeat(56));
      console.log('No rows were written. Remove --dry-run to seed.');
    }
    return;
  }

  console.log(`\nSeeding AY ${ACADEMIC_YEAR}...`);
  console.log('─'.repeat(56));

  // 1. Requirement definitions (self-contained; skip any already present).
  await prisma.requirementDefinition.createMany({
    data: REQUIREMENT_DEFS,
    skipDuplicates: true,
  });
  const allReqCodes = Array.from(
    new Set([
      ...ADMIN_REQ_CODES,
      ...Object.values(COURSE_REQ_CODES).flat(),
      'req_yearbook',
    ]),
  );
  const requirementDefs = await prisma.requirementDefinition.findMany({
    where: { code: { in: allReqCodes } },
    select: { id: true, code: true },
  });
  const requirementIdByCode = new Map(requirementDefs.map((def) => [def.code, def.id]));

  // 2. Academic terms.
  const firstTerm = await prisma.academicTerm.upsert({
    where: {
      academicYear_term: { academicYear: ACADEMIC_YEAR, term: SemesterTerm.FIRST_SEMESTER },
    },
    update: FIRST_TERM_DATES,
    create: {
      academicYear: ACADEMIC_YEAR,
      term: SemesterTerm.FIRST_SEMESTER,
      ...FIRST_TERM_DATES,
    },
  });
  const secondTerm = await prisma.academicTerm.upsert({
    where: {
      academicYear_term: { academicYear: ACADEMIC_YEAR, term: SemesterTerm.SECOND_SEMESTER },
    },
    update: SECOND_TERM_DATES,
    create: {
      academicYear: ACADEMIC_YEAR,
      term: SemesterTerm.SECOND_SEMESTER,
      ...SECOND_TERM_DATES,
    },
  });

  if (activate) {
    await prisma.academicTerm.updateMany({ where: { isActive: true }, data: { isActive: false } });
    await prisma.academicTerm.update({ where: { id: firstTerm.id }, data: { isActive: true } });
  }

  const admin = await prisma.user.findFirst({
    where: { role: UserRole.ADMIN },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });
  const adminId = admin?.id ?? null;

  // 3. Students. Only create users that do not exist yet.
  const loginIds = specs.map((spec) => spec.loginId);
  const existingUsers = await prisma.user.findMany({
    where: { loginId: { in: loginIds } },
    select: { loginId: true },
  });
  const existingLoginIds = new Set(existingUsers.map((user) => user.loginId));
  const newSpecs = specs.filter((spec) => !existingLoginIds.has(spec.loginId));

  if (newSpecs.length > 0) {
    const defaultStudentPasswordHash = hashPassword(PASSWORD);
    await insertBatched('new users', newSpecs, (batch) =>
      prisma.user.createMany({
        data: batch.map((spec) => ({
          loginId: spec.loginId,
          passwordHash: defaultStudentPasswordHash,
          mustChangePassword: true,
          role: UserRole.STUDENT,
          isActive: spec.cohort !== 'FIRST_PENDING' && spec.cohort !== 'SECOND_PENDING',
        })),
        skipDuplicates: true,
      }),
      500,
    );
  }

  const users = await prisma.user.findMany({
    where: { loginId: { in: loginIds } },
    select: { id: true, loginId: true },
  });
  const userIdByLogin = new Map(users.map((user) => [user.loginId, user.id]));
  const seededSpecs = specs.filter((spec) => userIdByLogin.has(spec.loginId));

  // 4. Profiles.
  await insertBatched(
    'profiles',
    seededSpecs,
    (batch) =>
      prisma.profile.createMany({
        data: batch.map((spec) => ({
          userId: userIdByLogin.get(spec.loginId)!,
          firstName: spec.firstName,
          lastName: spec.lastName,
          email: spec.email,
          schoolId: spec.schoolId,
          course: spec.course,
          department: spec.department,
          yearLevel: spec.yearLevel,
          section: spec.section,
          campus: CAMPUS,
          status: spec.status,
          bio: SEED_MARKER,
          normalizedName: `${spec.firstName} ${spec.lastName}`.toLowerCase(),
          academicHistory: academicHistory(spec),
        })),
        skipDuplicates: true,
      }),
    500,
  );

  // 5. Enrollment records.
  const enrollmentRows: Prisma.EnrollmentRecordCreateManyInput[] = [];
  for (const spec of seededSpecs) {
    const studentId = userIdByLogin.get(spec.loginId)!;
    const approvedFirst = spec.cohort === 'BOTH' || spec.cohort === 'FIRST_ONLY';
    const approvedSecond = spec.cohort === 'BOTH';

    if (spec.hasFirst) {
      enrollmentRows.push({
        studentId,
        termId: firstTerm.id,
        course: spec.course,
        yearLevel: spec.yearLevel,
        section: spec.section,
        enrollmentType: spec.enrollmentType,
        isEnrolled: approvedFirst,
        approvalStatus: approvedFirst
          ? EnrollmentApprovalStatus.APPROVED
          : EnrollmentApprovalStatus.PENDING_ID_VALIDATION,
        statusReason: approvedFirst ? null : 'Awaiting physical ID validation',
        source: approvedFirst ? 'BACKFILL' : 'IMPORT',
        decidedById: approvedFirst ? adminId : null,
        decidedAt: approvedFirst ? FIRST_DECISION_AT : null,
        idValidatedAt: approvedFirst ? FIRST_DECISION_AT : null,
        idValidatedById: approvedFirst ? adminId : null,
        unitsEnrolled: approvedFirst ? 18 + (spec.index % 4) * 3 : 0,
      });
    }

    if (spec.hasSecond) {
      enrollmentRows.push({
        studentId,
        termId: secondTerm.id,
        course: spec.course,
        yearLevel: spec.yearLevel,
        section: spec.section,
        enrollmentType: spec.enrollmentType,
        isEnrolled: approvedSecond,
        approvalStatus: approvedSecond
          ? EnrollmentApprovalStatus.APPROVED
          : EnrollmentApprovalStatus.PENDING_ID_VALIDATION,
        statusReason: approvedSecond ? null : 'Awaiting physical ID validation',
        source: approvedSecond ? 'BACKFILL' : 'IMPORT',
        decidedById: approvedSecond ? adminId : null,
        decidedAt: approvedSecond ? SECOND_DECISION_AT : null,
        idValidatedAt: approvedSecond ? SECOND_DECISION_AT : null,
        idValidatedById: approvedSecond ? adminId : null,
        unitsEnrolled: approvedSecond ? 18 + (spec.index % 4) * 3 : 0,
      });
    }
  }
  await insertBatched('enrollment records', enrollmentRows, (batch) =>
    prisma.enrollmentRecord.createMany({ data: batch, skipDuplicates: true }),
  );

  // 6. Requirement checklists for approved enrollments.
  const requirementRows: Prisma.StudentRequirementCreateManyInput[] = [];
  for (const spec of seededSpecs) {
    const studentId = userIdByLogin.get(spec.loginId)!;
    const approvedFirst = spec.hasFirst && (spec.cohort === 'BOTH' || spec.cohort === 'FIRST_ONLY');
    const approvedSecond = spec.hasSecond && spec.cohort === 'BOTH';

    const codes = [...ADMIN_REQ_CODES, ...(COURSE_REQ_CODES[spec.course] ?? [])];
    if (spec.status === StudentStatus.GRADUATED) codes.push('req_yearbook');

    const pushRows = (term: 'FIRST' | 'SECOND', termId: string) => {
      codes.forEach((code, reqIndex) => {
        const requirementId = requirementIdByCode.get(code);
        if (!requirementId) return;

        const status =
          code === 'req_yearbook'
            ? ReqStatus.PENDING
            : requirementStatus(term, spec.index, reqIndex);
        const cleared = status === ReqStatus.CLEARED;
        const submitted = status === ReqStatus.SUBMITTED;
        const remarks =
          cleared
            ? 'Verified by SAS Office'
            : status === ReqStatus.DEFICIENT
              ? 'Missing or incomplete document'
              : status === ReqStatus.FLAGGED
                ? 'For review by SAS'
                : null;

        requirementRows.push({
          studentId,
          requirementId,
          termId,
          status,
          verifiedById: cleared ? adminId : null,
          verifiedAt: cleared ? verifiedDate(term, spec.index, reqIndex) : null,
          remarks,
          proofDocumentUrl: submitted ? `/uploads/seed/${studentId}-${requirementId}.pdf` : null,
          fileName: submitted ? `proof-${spec.index + 1}-${reqIndex + 1}.pdf` : null,
        });
      });
    };

    if (approvedFirst) pushRows('FIRST', firstTerm.id);
    if (approvedSecond) pushRows('SECOND', secondTerm.id);
  }
  await insertBatched('requirement records', requirementRows, (batch) =>
    prisma.studentRequirement.createMany({ data: batch, skipDuplicates: true }),
  );

  // 7. Default org memberships for approved students.
  const orgs = await prisma.organization.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true, orgCode: true },
  });
  const orgIdByCode = new Map(orgs.map((org) => [org.orgCode.toUpperCase(), org.id]));
  const membershipRows: Prisma.OrgMembershipCreateManyInput[] = [];
  for (const spec of seededSpecs) {
    if (spec.cohort === 'FIRST_PENDING' || spec.cohort === 'SECOND_PENDING') continue;
    const userId = userIdByLogin.get(spec.loginId)!;
    for (const code of COURSE_ORG_CODES[spec.course] ?? []) {
      const orgId = orgIdByCode.get(code.toUpperCase());
      if (orgId) membershipRows.push({ orgId, userId, role: 'MEMBER', status: 'ACTIVE' });
    }
  }
  await insertBatched('org memberships', membershipRows, (batch) =>
    prisma.orgMembership.createMany({ data: batch, skipDuplicates: true }),
  );

  const summary = {
    mode: 'APPLY',
    academicYear: ACADEMIC_YEAR,
    activeTerm: activate ? `${ACADEMIC_YEAR} First Semester` : 'unchanged',
    totalStudents: seededSpecs.length,
    createdUsers: newSpecs.length,
    skippedExistingUsers: specs.length - newSpecs.length,
    cohorts: counts,
    firstSemesterEnrollments: firstEnrollmentCount,
    secondSemesterEnrollments: secondEnrollmentCount,
    carriedOver,
    approvedStudents: approvedCount,
    pendingApplicants: pendingCount,
    requirementRows: requirementRows.length,
    membershipRows: membershipRows.length,
  };

  console.log('─'.repeat(56));
  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`  Academic year           ${ACADEMIC_YEAR}`);
    console.log(`  Active term             ${summary.activeTerm}`);
    console.log(`  Students                ${summary.totalStudents}`);
    console.log(`  Created this run        ${summary.createdUsers}`);
    console.log(`  1st semester records    ${summary.firstSemesterEnrollments}`);
    console.log(`  2nd semester records    ${summary.secondSemesterEnrollments}`);
    console.log(`  Carried over            ${summary.carriedOver}`);
    console.log(`  Approved / with records ${summary.approvedStudents}`);
    console.log(`  Pending applicants      ${summary.pendingApplicants}`);
    console.log('─'.repeat(56));
    console.log('Done.');
  }
}

main()
  .catch((err) => {
    console.error('School-year seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
