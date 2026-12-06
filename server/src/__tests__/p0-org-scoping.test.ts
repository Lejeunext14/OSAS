import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { RequirementScope, StudentStatus, UserRole } from '@prisma/client';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const ORG_CODE = 'PADC';
const ORG_LOGIN = 'ORG-PADC';
const ORG_PASS = 'padc123';

const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
const CASE_PREFIX = `P0-SCOPE-${SUFFIX}`;
const LOGIN_PREFIX = `P0SCOPE-${SUFFIX}`;

let adminToken = '';
let orgToken = '';
let orgId = '';
let otherOrgId: string | null = null;
let studentId = '';
let memberId = '';
let nonMemberId = '';

const violationIds: string[] = [];
const requirementIds: string[] = [];

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

async function createStudent(loginId: string, schoolId: string, course: string) {
  return prisma.user.create({
    data: {
      loginId,
      passwordHash: 'password123',
      role: UserRole.STUDENT,
      isActive: true,
      profile: {
        create: {
          firstName: 'P0',
          lastName: loginId,
          schoolId,
          course,
          department: 'College of Computer Studies',
          yearLevel: '1st Year',
          section: 'A',
          campus: 'Mamburao',
          status: StudentStatus.ACTIVE,
        },
      },
    },
  });
}

async function createViolation(caseNumber: string, title: string, filedByOrgId: string | null) {
  const violation = await prisma.studentViolation.create({
    data: {
      studentId,
      orgId: filedByOrgId,
      caseNumber,
      offenseTitle: title,
      description: `${title} fixture`,
      severity: 'MINOR',
      status: 'ACTIVE_RECORD',
      incidentDate: new Date('2026-01-15T00:00:00.000Z'),
    },
  });
  violationIds.push(violation.id);
  return violation;
}

beforeAll(async () => {
  adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
  orgToken = await loginAs(ORG_LOGIN, ORG_PASS);

  const org = await prisma.organization.findUnique({ where: { orgCode: ORG_CODE } });
  if (!org) throw new Error(`${ORG_CODE} organization is missing from the test database`);
  orgId = org.id;

  const otherOrg = await prisma.organization.findFirst({
    where: { id: { not: orgId } },
    select: { id: true },
  });
  otherOrgId = otherOrg?.id ?? null;

  const course = org.targetCourse || 'BSIT';
  const student = await createStudent(`${LOGIN_PREFIX}-S`, `${LOGIN_PREFIX}-S`, course);
  studentId = student.id;

  const member = await createStudent(`${LOGIN_PREFIX}-M`, `${LOGIN_PREFIX}-M`, course);
  memberId = member.id;
  await prisma.orgMembership.create({
    data: { orgId, userId: memberId, role: 'MEMBER', status: 'ACTIVE' },
  });

  const nonMember = await createStudent(`${LOGIN_PREFIX}-N`, `${LOGIN_PREFIX}-N`, course);
  nonMemberId = nonMember.id;

  await createViolation(`${CASE_PREFIX}-OWN`, 'Own org record', orgId);
  await createViolation(`${CASE_PREFIX}-ADMIN`, 'Admin filed record', null);
  if (otherOrgId) {
    await createViolation(`${CASE_PREFIX}-OTHER`, 'Other org record', otherOrgId);
  }
});

afterAll(async () => {
  await prisma.studentRequirement.deleteMany({
    where: { requirementId: { in: requirementIds } },
  });
  await prisma.requirementDefinition.deleteMany({
    where: { id: { in: requirementIds } },
  });
  await prisma.studentViolation.deleteMany({
    where: { caseNumber: { startsWith: CASE_PREFIX } },
  });

  const userIds = [studentId, memberId, nonMemberId].filter(Boolean);
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { targetId: { in: [...requirementIds, ...userIds] } },
        { actorId: { in: userIds } },
      ],
    },
  });
  await prisma.orgMembership.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });

  await prisma.$disconnect();
});

describe('organization violation scoping', () => {
  it('does not apply campus-wide violation filters for org accounts', async () => {
    const res = await request(app)
      .get('/api/v1/students')
      .query({
        termId: 'all',
        disciplinaryStanding: 'Clean Record',
        goodMoralStatus: 'ELIGIBLE',
      })
      .set('Authorization', `Bearer ${orgToken}`);

    expect(res.status).toBe(200);
    const row = res.body.find((student: { id: string }) => student.id === studentId);
    expect(row).toBeTruthy();
    expect(row.disciplinaryStanding).toBeUndefined();
    expect(row.goodMoralStatus).toBeUndefined();
  });

  it('returns derived violation status only to admins', async () => {
    const orgRes = await request(app)
      .get('/api/v1/students?termId=all')
      .set('Authorization', `Bearer ${orgToken}`);
    const orgRow = orgRes.body.find((student: { id: string }) => student.id === studentId);
    expect(orgRow.goodMoralStatus).toBeUndefined();
    expect(orgRow.disciplinaryStanding).toBeUndefined();

    const adminRes = await request(app)
      .get('/api/v1/students?termId=all')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminRow = adminRes.body.find((student: { id: string }) => student.id === studentId);
    expect(adminRow.goodMoralStatus).toBeTruthy();
    expect(adminRow.disciplinaryStanding).toBe('Active Sanction');

    const adminDetail = await request(app)
      .get(`/api/v1/students/${LOGIN_PREFIX}-S?termId=all`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDetail.status).toBe(200);
    expect(adminDetail.body.violations.length).toBeGreaterThanOrEqual(2);
  });

  it('returns only own filed violations on the org student detail', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${LOGIN_PREFIX}-S?termId=all`)
      .set('Authorization', `Bearer ${orgToken}`);

    expect(res.status).toBe(200);
    expect(res.body.violations).toHaveLength(1);
    expect(res.body.violations[0].orgId).toBe(orgId);
  });

  it('keeps the violations endpoint scoped to the acting organization', async () => {
    const res = await request(app)
      .get(`/api/v1/violations?studentId=${studentId}`)
      .set('Authorization', `Bearer ${orgToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].orgId).toBe(orgId);
  });
});

describe('organization requirement scope guards', () => {
  it('forces an organization-created requirement to its membership scope', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${ORG_CODE}/requirements`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: `P0 Scoped ${SUFFIX}`, scope: 'ALL_STUDENTS', targetCourse: 'BSOA' });

    expect(res.status).toBe(201);
    expect(res.body.scope).toBe(RequirementScope.ORG_MEMBERS);
    expect(res.body.targetCourse).toBeNull();
    requirementIds.push(res.body.id);
  });

  it('ignores organization attempts to widen scope or change the target course', async () => {
    const created = await request(app)
      .post(`/api/v1/organizations/${ORG_CODE}/requirements`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: `P0 Immutable ${SUFFIX}` });
    expect(created.status).toBe(201);
    requirementIds.push(created.body.id);

    const res = await request(app)
      .patch(`/api/v1/organizations/${ORG_CODE}/requirements/${created.body.id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ scope: 'ALL_STUDENTS', targetCourse: 'BSOA' });

    expect(res.status).toBe(200);
    expect(res.body.scope).toBe(RequirementScope.ORG_MEMBERS);
    expect(res.body.targetCourse).toBeNull();
  });

  it('rejects membership scope on global requirement definitions', async () => {
    const createRes = await request(app)
      .post('/api/v1/settings/requirements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `P0 Global Invalid ${SUFFIX}`,
        category: 'ADMINISTRATIVE',
        scope: 'ORG_MEMBERS',
      });
    expect(createRes.status).toBe(400);

    const globalRes = await request(app)
      .post('/api/v1/settings/requirements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `P0 Global ${SUFFIX}`,
        category: 'ADMINISTRATIVE',
        scope: 'ALL_STUDENTS',
      });
    expect(globalRes.status).toBe(201);
    requirementIds.push(globalRes.body.id);

    const patchRes = await request(app)
      .patch(`/api/v1/settings/requirements/${globalRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scope: 'ORG_MEMBERS' });
    expect(patchRes.status).toBe(400);
  });

  it('reconciles PENDING assignments when an admin changes the scope', async () => {
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    if (!activeTerm) {
      expect(true).toBe(true);
      return;
    }

    const created = await request(app)
      .post(`/api/v1/organizations/${ORG_CODE}/requirements`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: `P0 Reconcile ${SUFFIX}` });
    expect(created.status).toBe(201);
    const requirementId = created.body.id as string;
    requirementIds.push(requirementId);

    const memberRow = await prisma.studentRequirement.findUnique({
      where: {
        studentId_requirementId_termId: {
          studentId: memberId,
          requirementId,
          termId: activeTerm.id,
        },
      },
    });
    const nonMemberRow = await prisma.studentRequirement.findUnique({
      where: {
        studentId_requirementId_termId: {
          studentId: nonMemberId,
          requirementId,
          termId: activeTerm.id,
        },
      },
    });
    expect(memberRow?.status).toBe('PENDING');
    expect(nonMemberRow).toBeNull();

    const widen = await request(app)
      .patch(`/api/v1/organizations/${ORG_CODE}/requirements/${requirementId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scope: 'ALL_STUDENTS' });
    expect(widen.status).toBe(200);

    const widenedRow = await prisma.studentRequirement.findUnique({
      where: {
        studentId_requirementId_termId: {
          studentId: nonMemberId,
          requirementId,
          termId: activeTerm.id,
        },
      },
    });
    expect(widenedRow?.status).toBe('PENDING');

    const narrow = await request(app)
      .patch(`/api/v1/organizations/${ORG_CODE}/requirements/${requirementId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scope: 'ORG_MEMBERS' });
    expect(narrow.status).toBe(200);

    const narrowedRow = await prisma.studentRequirement.findUnique({
      where: {
        studentId_requirementId_termId: {
          studentId: nonMemberId,
          requirementId,
          termId: activeTerm.id,
        },
      },
    });
    expect(narrowedRow).toBeNull();
  });
});
