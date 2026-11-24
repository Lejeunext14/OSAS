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
        { action: { in: ['ENROLLMENT_LATE_ADDED', 'ENROLLMENT_MARKED_NOT_ENROLLED'] } },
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
});
