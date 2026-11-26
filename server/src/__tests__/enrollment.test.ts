import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const TEST_STUDENT_LOGIN = 'ENROLL-TEST-001';
const TEST_STUDENT_PASS = 'password123';
const TEST_YEAR = '2098-2099';

let adminToken = '';
let studentToken = '';
let originalActiveTermId = '';
let testTermId = '';
let testStudentId = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

beforeAll(async () => {
  adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);

  const originalActive = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  expect(originalActive).not.toBeNull();
  originalActiveTermId = originalActive!.id;

  await prisma.user.deleteMany({ where: { loginId: TEST_STUDENT_LOGIN } });
  await prisma.academicTerm.deleteMany({ where: { academicYear: TEST_YEAR, term: 'SUMMER' } });

  const term = await prisma.academicTerm.create({
    data: {
      academicYear: TEST_YEAR,
      term: 'SUMMER',
      startDate: new Date('2098-05-01'),
      endDate: new Date('2098-07-31'),
    },
  });
  testTermId = term.id;

  const student = await prisma.user.create({
    data: {
      loginId: TEST_STUDENT_LOGIN,
      passwordHash: TEST_STUDENT_PASS,
      role: 'STUDENT',
      isActive: true,
      profile: {
        create: {
          schoolId: TEST_STUDENT_LOGIN,
          email: 'enrollment.tester@omsc.edu.ph',
          firstName: 'Enrollment',
          lastName: 'Tester',
          course: 'BSIT',
          department: 'General Academic',
          yearLevel: '1st Year',
          section: 'A',
          campus: 'Mamburao',
          status: 'ACTIVE',
        },
      },
    },
  });
  testStudentId = student.id;

  studentToken = await loginAs(TEST_STUDENT_LOGIN, TEST_STUDENT_PASS);
});

afterAll(async () => {
  if (originalActiveTermId) {
    await request(app)
      .patch(`/api/v1/terms/${originalActiveTermId}/activate`)
      .set('Authorization', `Bearer ${adminToken}`);
  }
  await prisma.academicTerm.deleteMany({ where: { academicYear: TEST_YEAR, term: 'SUMMER' } });
  await prisma.user.deleteMany({ where: { loginId: TEST_STUDENT_LOGIN } });
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { action: { in: ['ENROLLMENT_LATE_ADDED', 'ENROLLMENT_MARKED_NOT_ENROLLED', 'SEMESTER_ID_BULK_VALIDATED', 'SEMESTER_CARRY_OVER'] } },
        { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: 'enrollment_reenroll.csv' } },
      ],
    },
  });
  await prisma.importBatch.deleteMany({ where: { fileName: 'enrollment_reenroll.csv' } });
  await prisma.$disconnect();
});

describe('Semester enrollment workflow', () => {
  it('does not generate requirements for an active student without an enrollment record', async () => {
    const activation = await request(app)
      .patch(`/api/v1/terms/${testTermId}/activate`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(activation.status).toBe(200);

    const requirementCount = await prisma.studentRequirement.count({
      where: { studentId: testStudentId, termId: testTermId },
    });
    expect(requirementCount).toBe(0);

    const detail = await request(app)
      .get(`/api/v1/students/${testStudentId}?termId=${testTermId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.enrollment.isEnrolled).toBe(false);
    expect(detail.body.requirements).toHaveLength(0);
  });

  it('late-enrolls a student through the admin action and generates requirements', async () => {
    const res = await request(app)
      .patch(`/api/v1/terms/${testTermId}/enrollments/${testStudentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isEnrolled: true, reason: 'Late enrollment approved by SAS' });

    expect(res.status).toBe(200);
    expect(res.body.isEnrolled).toBe(true);

    const enrollment = await prisma.enrollmentRecord.findUnique({
      where: { studentId_termId: { studentId: testStudentId, termId: testTermId } },
    });
    expect(enrollment?.isEnrolled).toBe(true);
    expect(enrollment?.statusReason).toContain('Late enrollment');
    expect(enrollment?.source).toBe('LATE_ENROLLMENT');
    expect(enrollment?.decidedAt).not.toBeNull();

    const requirementCount = await prisma.studentRequirement.count({
      where: { studentId: testStudentId, termId: testTermId },
    });
    expect(requirementCount).toBeGreaterThan(0);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'ENROLLMENT_LATE_ADDED', targetId: enrollment!.id },
    });
    expect(audit).toBeTruthy();
    expect((audit?.payloadDelta as { reason?: string }).reason).toContain('Late enrollment');
  });

  it('allows an enrolled student to view requirements and submit proof', async () => {
    const detail = await request(app)
      .get(`/api/v1/students/${testStudentId}?termId=${testTermId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.enrollment.isEnrolled).toBe(true);
    expect(detail.body.requirements.length).toBeGreaterThan(0);

    const requirementId = detail.body.requirements[0].id as string;
    const upload = await request(app)
      .post(`/api/v1/students/requirements/${requirementId}/document`)
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('proof'), { filename: 'proof.txt', contentType: 'text/plain' });
    expect(upload.status).toBe(201);
  });

  it('marks the student not enrolled, hides clearance, blocks uploads, and excludes official counts', async () => {
    const requirementsBefore = await prisma.studentRequirement.findMany({
      where: { studentId: testStudentId, termId: testTermId },
      select: { id: true },
    });

    const res = await request(app)
      .patch(`/api/v1/terms/${testTermId}/enrollments/${testStudentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isEnrolled: false, reason: 'Did not enroll on time' });
    expect(res.status).toBe(200);
    expect(res.body.isEnrolled).toBe(false);

    const enrollment = await prisma.enrollmentRecord.findUnique({
      where: { studentId_termId: { studentId: testStudentId, termId: testTermId } },
    });
    expect(enrollment?.statusReason).toBe('Did not enroll on time');
    expect(enrollment?.source).toBe('ADMIN_EXCLUSION');

    const studentDetail = await request(app)
      .get(`/api/v1/students/${testStudentId}?termId=${testTermId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentDetail.status).toBe(200);
    expect(studentDetail.body.enrollment.isEnrolled).toBe(false);
    expect(studentDetail.body.requirements).toHaveLength(0);

    const upload = await request(app)
      .post(`/api/v1/students/requirements/${requirementsBefore[0].id}/document`)
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('another proof'), { filename: 'proof-2.txt', contentType: 'text/plain' });
    expect(upload.status).toBe(403);

    const summary = await request(app)
      .get(`/api/v1/reports/summary?termId=${testTermId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summary.status).toBe(200);
    expect(summary.body.totalStudents).toBe(0);
    expect(summary.body.rosterSource).toBe('ENROLLMENT');

    const ledgers = await request(app)
      .get('/api/v1/reports/ledgers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ledgers.status).toBe(200);
    expect(ledgers.body.roster.some((row: { schoolId: string }) => row.schoolId === TEST_STUDENT_LOGIN)).toBe(false);

    const officialList = await request(app)
      .get(`/api/v1/students?termId=${testTermId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(officialList.status).toBe(200);
    expect(officialList.body.some((row: { studentId: string }) => row.studentId === TEST_STUDENT_LOGIN)).toBe(false);

    const managementList = await request(app)
      .get(`/api/v1/students?termId=${testTermId}&includeNotEnrolled=true&enrollmentStatus=Not Enrolled`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(managementList.status).toBe(200);
    const managed = managementList.body.find((row: { studentId: string }) => row.studentId === TEST_STUDENT_LOGIN);
    expect(managed).toBeTruthy();
    expect(managed.enrollmentStatus).toBe('NOT_ENROLLED');
    expect(managed.enrollmentReason).toBe('Did not enroll on time');
  });

  it('does not silently re-enroll a student when the same import is run again', async () => {
    const res = await request(app)
      .post('/api/v1/data-integration/execute-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        termId: testTermId,
        fileName: 'enrollment_reenroll.csv',
        validRecords: [{
          schoolId: TEST_STUDENT_LOGIN,
          firstName: 'Enrollment',
          lastName: 'Tester',
          course: 'BSIT',
          yearLevel: '1st Year',
          section: 'A',
          department: 'General Academic',
          campus: 'Mamburao',
        }],
      });
    expect(res.status).toBe(200);

    const enrollment = await prisma.enrollmentRecord.findUnique({
      where: { studentId_termId: { studentId: testStudentId, termId: testTermId } },
    });
    expect(enrollment?.isEnrolled).toBe(false);
  });

  it('lists pending semester IDs and bulk-validates them', async () => {
    const loginId = 'ENROLL-BULK-001';
    await prisma.user.deleteMany({ where: { loginId } });
    const student = await prisma.user.create({
      data: {
        loginId,
        passwordHash: 'password123',
        role: 'STUDENT',
        isActive: true,
        profile: {
          create: {
            schoolId: loginId,
            firstName: 'Bulk',
            lastName: 'Validator',
            course: 'BSIT',
            department: 'General Academic',
            yearLevel: '1st Year',
            section: 'A',
            campus: 'San Jose',
            status: 'ACTIVE',
          },
        },
      },
    });

    try {
      await prisma.enrollmentRecord.create({
        data: {
          studentId: student.id,
          termId: testTermId,
          course: 'BSIT',
          yearLevel: '1st Year',
          section: 'A',
          isEnrolled: false,
          approvalStatus: 'PENDING_ID_VALIDATION',
          source: 'IMPORT',
        },
      });

      const pending = await request(app)
        .get(`/api/v1/terms/${testTermId}/enrollments/pending-id`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(pending.status).toBe(200);
      expect(pending.body.students.some((row: { studentId: string }) => row.studentId === student.id)).toBe(true);

      const summary = await request(app)
        .get(`/api/v1/reports/summary?termId=${testTermId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(summary.status).toBe(200);
      expect(summary.body.pendingIdValidationCount).toBe(1);
      // A pending ID is not an officially enrolled student yet.
      expect(summary.body.totalStudents).toBe(0);

      const bulk = await request(app)
        .post(`/api/v1/terms/${testTermId}/enrollments/validate-id`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ studentIds: [student.id] });
      expect(bulk.status).toBe(200);
      expect(bulk.body.approvedCount).toBe(1);

      const enrollment = await prisma.enrollmentRecord.findUnique({
        where: { studentId_termId: { studentId: student.id, termId: testTermId } },
      });
      expect(enrollment?.approvalStatus).toBe('APPROVED');
      expect(enrollment?.isEnrolled).toBe(true);
      expect(enrollment?.idValidatedAt).not.toBeNull();
      expect(await prisma.studentRequirement.count({
        where: { studentId: student.id, termId: testTermId },
      })).toBeGreaterThan(0);

      const after = await request(app)
        .get(`/api/v1/reports/summary?termId=${testTermId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(after.body.pendingIdValidationCount).toBe(0);
      expect(after.body.totalStudents).toBe(1);
    } finally {
      await prisma.user.delete({ where: { id: student.id } });
    }
  });

  it('excludes unverified accounts from official student totals', async () => {
    const loginId = 'ENROLL-INACTIVE-001';
    await prisma.user.deleteMany({ where: { loginId } });

    const unverified = await prisma.user.create({
      data: {
        loginId,
        passwordHash: 'password123',
        role: 'STUDENT',
        isActive: false,
        profile: {
          create: {
            schoolId: loginId,
            firstName: 'Unverified',
            lastName: 'Account',
            course: 'BSIT',
            department: 'General Academic',
            yearLevel: '1st Year',
            section: 'A',
            campus: 'Mamburao',
            status: 'ACTIVE',
          },
        },
      },
    });

    try {
      await prisma.enrollmentRecord.create({
        data: {
          studentId: unverified.id,
          termId: testTermId,
          course: 'BSIT',
          yearLevel: '1st Year',
          section: 'A',
          isEnrolled: true,
          approvalStatus: 'APPROVED',
          source: 'IMPORT',
        },
      });

      const summary = await request(app)
        .get(`/api/v1/reports/summary?termId=${testTermId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(summary.status).toBe(200);
      expect(summary.body.totalStudents).toBe(0);
    } finally {
      await prisma.user.delete({ where: { id: unverified.id } });
    }
  });

  it('excludes alumni from the not-enrolled management list', async () => {
    const activeLogin = 'ENROLL-NOREC-001';
    const alumniLogin = 'ENROLL-ALUM-001';
    await prisma.user.deleteMany({ where: { loginId: { in: [activeLogin, alumniLogin] } } });

    const [activeStudent, alumni] = await Promise.all([
      prisma.user.create({
        data: {
          loginId: activeLogin,
          passwordHash: 'password123',
          role: 'STUDENT',
          isActive: true,
          profile: {
            create: {
              schoolId: activeLogin,
              firstName: 'No',
              lastName: 'Record',
              course: 'BSIT',
              department: 'General Academic',
              yearLevel: '1st Year',
              section: 'A',
              campus: 'Mamburao',
              status: 'ACTIVE',
            },
          },
        },
      }),
      prisma.user.create({
        data: {
          loginId: alumniLogin,
          passwordHash: 'password123',
          role: 'STUDENT',
          isActive: true,
          profile: {
            create: {
              schoolId: alumniLogin,
              firstName: 'Earlier',
              lastName: 'Graduate',
              course: 'BSIT',
              department: 'General Academic',
              yearLevel: '4th Year',
              section: 'A',
              campus: 'Mamburao',
              status: 'GRADUATED',
            },
          },
        },
      }),
    ]);

    try {
      const list = await request(app)
        .get(`/api/v1/students?termId=${testTermId}&includeNotEnrolled=true`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(list.status).toBe(200);
      const ids = list.body.map((row: { id: string }) => row.id);
      expect(ids).toContain(activeStudent.id);
      expect(ids).not.toContain(alumni.id);
    } finally {
      await prisma.user.deleteMany({
        where: { loginId: { in: [activeLogin, alumniLogin] } },
      });
    }
  });

  it('carries over last semester students as pending, then validates them', async () => {
    const loginId = 'ENROLL-CARRY-001';
    await prisma.user.deleteMany({ where: { loginId } });
    await prisma.academicTerm.deleteMany({
      where: { academicYear: TEST_YEAR, term: 'SECOND_SEMESTER' },
    });

    const previousTerm = await prisma.academicTerm.create({
      data: {
        academicYear: TEST_YEAR,
        term: 'SECOND_SEMESTER',
        startDate: new Date('2098-01-05'),
        endDate: new Date('2098-04-30'),
      },
    });

    const student = await prisma.user.create({
      data: {
        loginId,
        passwordHash: 'password123',
        role: 'STUDENT',
        isActive: true,
        profile: {
          create: {
            schoolId: loginId,
            firstName: 'Carry',
            lastName: 'Over',
            course: 'BSIT',
            department: 'General Academic',
            yearLevel: '1st Year',
            section: 'A',
            campus: 'Mamburao',
            status: 'ACTIVE',
          },
        },
      },
    });

    try {
      await prisma.enrollmentRecord.create({
        data: {
          studentId: student.id,
          termId: previousTerm.id,
          course: 'BSIT',
          yearLevel: '1st Year',
          section: 'A',
          isEnrolled: true,
          approvalStatus: 'APPROVED',
          source: 'IMPORT',
        },
      });

      const carry = await request(app)
        .post(`/api/v1/terms/${testTermId}/enrollments/carry-over`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(carry.status).toBe(200);
      expect(carry.body.previousTermId).toBe(previousTerm.id);
      expect(carry.body.createdCount).toBe(1);

      const pendingRecord = await prisma.enrollmentRecord.findUnique({
        where: { studentId_termId: { studentId: student.id, termId: testTermId } },
      });
      expect(pendingRecord?.approvalStatus).toBe('PENDING_ID_VALIDATION');
      expect(pendingRecord?.isEnrolled).toBe(false);
      expect(pendingRecord?.source).toBe('SEMESTER_CARRY_OVER');
      expect(await prisma.studentRequirement.count({
        where: { studentId: student.id, termId: testTermId },
      })).toBe(0);

      const pending = await request(app)
        .get(`/api/v1/terms/${testTermId}/enrollments/pending-id`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(pending.status).toBe(200);
      expect(pending.body.students.some((row: { studentId: string }) => row.studentId === student.id)).toBe(true);

      const validation = await request(app)
        .post(`/api/v1/terms/${testTermId}/enrollments/${student.id}/validate-id`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(validation.status).toBe(200);
      expect(validation.body.approvalStatus).toBe('APPROVED');
      expect(await prisma.studentRequirement.count({
        where: { studentId: student.id, termId: testTermId },
      })).toBeGreaterThan(0);
    } finally {
      await prisma.user.delete({ where: { id: student.id } });
      await prisma.academicTerm.delete({ where: { id: previousTerm.id } });
    }
  });
});
