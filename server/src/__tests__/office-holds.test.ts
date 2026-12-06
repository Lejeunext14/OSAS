import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { ReqStatus, StudentStatus, UserRole } from '@prisma/client';
import { computeComplianceSummary } from '../services/reports.service.js';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
const STUDENT_LOGIN = `OFFICE-HOLD-${SUFFIX}`;
const SCHOOL_ID = `OH${SUFFIX.replace('-', '')}`;
const CLINIC_LOGIN = `OFF-CLINIC-${SUFFIX}`;
const GUIDANCE_LOGIN = `OFF-GUIDANCE-${SUFFIX}`;
const PASSWORD = 'office123';

let adminToken = '';
let clinicToken = '';
let guidanceToken = '';
let termId = '';
let studentId = '';
let requirementId = '';
let clinicOfficeId = '';
let guidanceOfficeId = '';
let clinicUserId = '';
let guidanceUserId = '';
let holdId = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

async function createFocal(officeId: string, loginId: string, firstName: string) {
  const res = await request(app)
    .post(`/api/v1/offices/${officeId}/staff`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      loginId,
      password: PASSWORD,
      firstName,
      lastName: 'Focal',
      role: 'FOCAL',
    });
  expect(res.status).toBe(201);
  return res.body.userId as string;
}

beforeAll(async () => {
  adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);

  const term = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  if (!term) throw new Error('No active academic term in the test database');
  termId = term.id;

  const definition = await prisma.requirementDefinition.findFirst({
    where: { orgId: null, targetStatus: null },
    orderBy: { orderIndex: 'asc' },
  });
  if (!definition) throw new Error('No requirement definition in the test database');
  requirementId = definition.id;

  const officeRes = await request(app)
    .get('/api/v1/offices')
    .set('Authorization', `Bearer ${adminToken}`);
  expect(officeRes.status).toBe(200);
  const clinic = officeRes.body.find((office: { code: string }) => office.code === 'CLINIC');
  const guidance = officeRes.body.find((office: { code: string }) => office.code === 'GUIDANCE');
  if (!clinic || !guidance) throw new Error('Seeded CLINIC and GUIDANCE offices are required');
  clinicOfficeId = clinic.id;
  guidanceOfficeId = guidance.id;

  const student = await prisma.user.create({
    data: {
      loginId: STUDENT_LOGIN,
      passwordHash: 'password123',
      role: UserRole.STUDENT,
      isActive: true,
      profile: {
        create: {
          schoolId: SCHOOL_ID,
          firstName: 'Office',
          lastName: 'Held',
          course: 'BSIT',
          department: 'College of Computer Studies',
          yearLevel: '1st Year',
          section: 'A',
          campus: 'Mamburao',
          status: StudentStatus.ACTIVE,
        },
      },
    },
  });
  studentId = student.id;

  await prisma.enrollmentRecord.create({
    data: {
      studentId,
      termId,
      course: 'BSIT',
      yearLevel: '1st Year',
      section: 'A',
      isEnrolled: true,
      approvalStatus: 'APPROVED',
      source: 'BACKFILL',
    },
  });

  await prisma.studentRequirement.create({
    data: {
      studentId,
      requirementId,
      termId,
      status: ReqStatus.CLEARED,
      verifiedAt: new Date(),
    },
  });

  clinicUserId = await createFocal(clinicOfficeId, CLINIC_LOGIN, 'Clinic');
  guidanceUserId = await createFocal(guidanceOfficeId, GUIDANCE_LOGIN, 'Guidance');

  clinicToken = await loginAs(CLINIC_LOGIN, PASSWORD);
  guidanceToken = await loginAs(GUIDANCE_LOGIN, PASSWORD);
});

afterAll(async () => {
  await prisma.officeHold.deleteMany({ where: { studentId } });
  await prisma.notification.deleteMany({ where: { userId: studentId } });
  await prisma.user.deleteMany({ where: { id: { in: [studentId, clinicUserId, guidanceUserId] } } });
  await prisma.$disconnect();
});

describe('office hold workflow', () => {
  it('scopes office focal accounts to their own office', async () => {
    const clinicOffices = await request(app)
      .get('/api/v1/offices')
      .set('Authorization', `Bearer ${clinicToken}`);

    expect(clinicOffices.status).toBe(200);
    expect(clinicOffices.body).toHaveLength(1);
    expect(clinicOffices.body[0].id).toBe(clinicOfficeId);
    expect(clinicOffices.body[0].code).toBe('CLINIC');

    const otherOfficeStaff = await request(app)
      .get(`/api/v1/offices/${guidanceOfficeId}/staff`)
      .set('Authorization', `Bearer ${clinicToken}`);
    expect(otherOfficeStaff.status).toBe(403);
  });

  it('lets the office search a student and place a term-bound hold', async () => {
    const search = await request(app)
      .get(`/api/v1/office-holds/students/search?search=${SCHOOL_ID}`)
      .set('Authorization', `Bearer ${clinicToken}`);

    expect(search.status).toBe(200);
    expect(search.body.some((student: { id: string }) => student.id === studentId)).toBe(true);

    const created = await request(app)
      .post('/api/v1/office-holds')
      .set('Authorization', `Bearer ${clinicToken}`)
      .send({
        studentId: SCHOOL_ID,
        officeId: guidanceOfficeId,
        termId,
        reason: 'Unsettled clinic fee',
        notes: 'Verify at the clinic counter',
      });

    expect(created.status).toBe(201);
    expect(created.body.officeId).toBe(clinicOfficeId);
    expect(created.body.officeCode).toBe('CLINIC');
    expect(created.body.status).toBe('ACTIVE');
    expect(created.body.student.schoolId).toBe(SCHOOL_ID);
    holdId = created.body.id;
  });

  it('blocks clearance through the canonical detail endpoint and report summary', async () => {
    const detail = await request(app)
      .get(`/api/v1/students/${STUDENT_LOGIN}?termId=${termId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(detail.status).toBe(200);
    expect(detail.body.clearedRequirements).toBe(1);
    expect(detail.body.isFullyCleared).toBe(false);
    expect(detail.body.recommendedForSigning).toBe(false);
    expect(detail.body.blockingOfficeHoldCount).toBe(1);
    expect(detail.body.blockingOfficeHolds[0]).toMatchObject({
      officeCode: 'CLINIC',
      reason: 'Unsettled clinic fee',
    });
    expect(detail.body.officeHolds[0].status).toBe('ACTIVE');

    const summary = await computeComplianceSummary({ termId });
    expect(summary.roster.find((row) => row.id === studentId)?.overallStatus).toBe('Not Cleared');
  });

  it('hides the hold from another office and forbids cross-office resolution', async () => {
    const guidanceList = await request(app)
      .get('/api/v1/office-holds')
      .set('Authorization', `Bearer ${guidanceToken}`);

    expect(guidanceList.status).toBe(200);
    expect(guidanceList.body.some((hold: { id: string }) => hold.id === holdId)).toBe(false);

    const forbidden = await request(app)
      .patch(`/api/v1/office-holds/${holdId}`)
      .set('Authorization', `Bearer ${guidanceToken}`)
      .send({ status: 'RESOLVED' });

    expect(forbidden.status).toBe(403);
  });

  it('shows admin all holds and per-office summary counts', async () => {
    const adminList = await request(app)
      .get('/api/v1/office-holds?status=ACTIVE')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminList.status).toBe(200);
    expect(adminList.body.some((hold: { id: string }) => hold.id === holdId)).toBe(true);

    const summary = await request(app)
      .get('/api/v1/office-holds/summary')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(summary.status).toBe(200);
    expect(summary.body.totalActiveHolds).toBeGreaterThanOrEqual(1);
    const clinicSummary = summary.body.offices.find(
      (office: { id: string }) => office.id === clinicOfficeId
    );
    expect(clinicSummary.activeHolds).toBeGreaterThanOrEqual(1);
  });

  it('clears clearance after the owning office resolves the hold', async () => {
    const resolved = await request(app)
      .patch(`/api/v1/office-holds/${holdId}`)
      .set('Authorization', `Bearer ${clinicToken}`)
      .send({ status: 'RESOLVED' });

    expect(resolved.status).toBe(200);
    expect(resolved.body.status).toBe('RESOLVED');
    expect(resolved.body.resolvedAt).toBeTruthy();

    const detail = await request(app)
      .get(`/api/v1/students/${STUDENT_LOGIN}?termId=${termId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(detail.status).toBe(200);
    expect(detail.body.blockingOfficeHoldCount).toBe(0);
    expect(detail.body.isFullyCleared).toBe(true);
    expect(detail.body.recommendedForSigning).toBe(true);
    expect(detail.body.officeHolds[0].status).toBe('RESOLVED');

    const summary = await computeComplianceSummary({ termId });
    expect(summary.roster.find((row) => row.id === studentId)?.overallStatus).toBe('Cleared');
  });
});
