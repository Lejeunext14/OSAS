import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import { RequirementScope, ReqStatus } from '@prisma/client';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import {
  requirementAppliesToStudent,
  resolveRequirementScope,
} from '../services/requirementApplicability.service.js';
import { assignOrgRequirementToStudents } from '../services/orgClearance.service.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';

const SEED_STUDENT = '903111222';
const SEED_ORG = 'ORG-PADC';
const SEED_ORG_PASS = 'padc123';
const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';

let adminToken = '';
let orgToken = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

beforeAll(async () => {
  adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
  orgToken = await loginAs(SEED_ORG, SEED_ORG_PASS);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('requirement applicability', () => {
  const member = { course: 'BSIT', status: 'ACTIVE', activeOrgIds: new Set(['org-padc']) };
  const nonMember = { course: 'BSIT', status: 'ACTIVE', activeOrgIds: new Set<string>() };

  it('derives ORG_MEMBERS for org-owned definitions and COURSE for course targets', () => {
    expect(
      resolveRequirementScope({ orgId: 'org-padc', targetCourse: null, scope: null })
    ).toBe(RequirementScope.ORG_MEMBERS);
    expect(
      resolveRequirementScope({ orgId: null, targetCourse: 'BSIT', scope: null })
    ).toBe(RequirementScope.COURSE);
    expect(
      resolveRequirementScope({ orgId: null, targetCourse: null, scope: null })
    ).toBe(RequirementScope.ALL_STUDENTS);
  });

  it('requires an ACTIVE membership for org-owned requirements', () => {
    const def = { orgId: 'org-padc', targetCourse: 'BSIT', scope: null };
    expect(requirementAppliesToStudent(def, member)).toBe(true);
    expect(requirementAppliesToStudent(def, nonMember)).toBe(false);
  });

  it('ignores membership for course-scoped requirements and filters by course', () => {
    const def = { orgId: null, targetCourse: 'BSIT', scope: RequirementScope.COURSE };
    expect(requirementAppliesToStudent(def, nonMember)).toBe(true);
    expect(requirementAppliesToStudent(def, { course: 'BSOA', status: 'ACTIVE' })).toBe(false);
  });

  it('treats every SSG-owned requirement as campus-wide', () => {
    const def = {
      orgId: 'org-ssg',
      orgCode: 'SSG',
      targetCourse: null,
      scope: RequirementScope.ORG_MEMBERS,
    };
    expect(resolveRequirementScope(def)).toBe(RequirementScope.ALL_STUDENTS);
    expect(requirementAppliesToStudent(def, { course: 'BSOA', status: 'ACTIVE' })).toBe(true);
  });

  it('honors status-scoped definitions when the status is known', () => {
    const def = {
      orgId: null,
      targetCourse: null,
      targetStatus: 'GRADUATED',
      scope: RequirementScope.ALL_STUDENTS,
    };
    expect(requirementAppliesToStudent(def, { course: 'BSIT', status: 'ACTIVE' })).toBe(false);
    expect(requirementAppliesToStudent(def, { course: 'BSIT', status: 'GRADUATED' })).toBe(true);
  });
});

describe('RuleEngineService.summarizeClearance', () => {
  it('counts only CLEARED rows as cleared and recommends signing at 100%', () => {
    const result = RuleEngineService.summarizeClearance([
      { status: ReqStatus.CLEARED },
      { status: ReqStatus.SUBMITTED },
      { status: ReqStatus.PENDING },
      { status: ReqStatus.FLAGGED },
    ]);

    expect(result.totalRequirements).toBe(4);
    expect(result.clearedRequirements).toBe(1);
    expect(result.submittedRequirements).toBe(1);
    expect(result.flaggedRequirements).toBe(1);
    expect(result.pendingRequirements).toBe(1);
    expect(result.progressPercentage).toBe(25);
    expect(result.isFullyCleared).toBe(false);
    expect(result.recommendedForSigning).toBe(false);
    expect(result.overallStatus).toBe('NEEDS_ATTENTION');
  });

  it('marks a fully cleared student as recommended for signing', () => {
    const result = RuleEngineService.summarizeClearance([
      { status: ReqStatus.CLEARED },
      { status: ReqStatus.CLEARED },
    ]);
    expect(result.progressPercentage).toBe(100);
    expect(result.isFullyCleared).toBe(true);
    expect(result.recommendedForSigning).toBe(true);
    expect(result.overallStatus).toBe('CLEARED');
  });
});

describe('assignOrgRequirementToStudents', () => {
  function fakeDb() {
    return {
      user: { findMany: vi.fn() },
      orgMembership: { findMany: vi.fn().mockResolvedValue([{ userId: 'member-1' }]) },
      studentRequirement: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
  }

  const org = { id: 'org-padc', orgCode: 'PADC', targetCourse: 'BSIT' };
  const def = { id: 'def-1', orgId: 'org-padc', targetCourse: null, scope: null };

  it('assigns member-scoped requirements from ACTIVE members only', async () => {
    const db = fakeDb();
    await assignOrgRequirementToStudents(
      org,
      def,
      'term-1',
      db as unknown as Parameters<typeof assignOrgRequirementToStudents>[3]
    );

    expect(db.user.findMany).not.toHaveBeenCalled();
    expect(db.orgMembership.findMany).toHaveBeenCalledWith({
      where: { orgId: 'org-padc', status: 'ACTIVE' },
      select: { userId: true },
    });
    expect(db.studentRequirement.createMany).toHaveBeenCalledWith({
      data: [
        { studentId: 'member-1', requirementId: 'def-1', termId: 'term-1', status: ReqStatus.PENDING },
      ],
      skipDuplicates: true,
    });
  });

  it('assigns course-scoped requirements to the target course only', async () => {
    const db = fakeDb();
    db.user.findMany.mockResolvedValue([{ id: 'course-1' }]);

    await assignOrgRequirementToStudents(
      org,
      { ...def, scope: RequirementScope.COURSE, targetCourse: 'BSIT' },
      'term-1',
      db as unknown as Parameters<typeof assignOrgRequirementToStudents>[3]
    );

    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { role: 'STUDENT', profile: { course: 'BSIT' } },
      select: { id: true },
    });
    expect(db.orgMembership.findMany).not.toHaveBeenCalled();
    expect(db.studentRequirement.createMany).toHaveBeenCalledWith({
      data: [
        { studentId: 'course-1', requirementId: 'def-1', termId: 'term-1', status: ReqStatus.PENDING },
      ],
      skipDuplicates: true,
    });
  });

  it('assigns SSG requirements to every student, ignoring membership', async () => {
    const db = fakeDb();
    db.user.findMany.mockResolvedValue([{ id: 'student-1' }, { id: 'student-2' }]);

    await assignOrgRequirementToStudents(
      { id: 'org-ssg', orgCode: 'SSG', targetCourse: null },
      { ...def, orgId: 'org-ssg' },
      'term-1',
      db as unknown as Parameters<typeof assignOrgRequirementToStudents>[3]
    );

    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { role: 'STUDENT' },
      select: { id: true },
    });
    expect(db.orgMembership.findMany).not.toHaveBeenCalled();
    expect(db.studentRequirement.createMany).toHaveBeenCalledWith({
      data: [
        { studentId: 'student-1', requirementId: 'def-1', termId: 'term-1', status: ReqStatus.PENDING },
        { studentId: 'student-2', requirementId: 'def-1', termId: 'term-1', status: ReqStatus.PENDING },
      ],
      skipDuplicates: true,
    });
  });
});

describe('SAS-only approval guard', () => {
  async function seedRequirementId(): Promise<string> {
    const row = await prisma.studentRequirement.findFirst({
      where: { student: { loginId: SEED_STUDENT } },
      select: { id: true },
    });
    expect(row).not.toBeNull();
    return row!.id;
  }

  it('rejects an organization token verifying a requirement it does not own', async () => {
    const row = await prisma.studentRequirement.findFirst({
      where: {
        student: { loginId: SEED_STUDENT },
        requirement: { code: 'req_library' },
      },
      select: { id: true },
    });
    expect(row).not.toBeNull();

    const res = await request(app)
      .patch(`/api/v1/students/${SEED_STUDENT}/requirements/${row!.id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ status: 'CLEARED' });

    expect(res.status).toBe(403);
  });

  it('allows an organization to verify its own requirement, without a final clearance toggle', async () => {
    const row = await prisma.studentRequirement.findFirst({
      where: {
        student: { loginId: SEED_STUDENT },
        requirement: { code: 'req_padc' },
      },
      select: { id: true, status: true },
    });
    expect(row).not.toBeNull();

    const res = await request(app)
      .patch(`/api/v1/students/${SEED_STUDENT}/requirements/${row!.id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ status: 'CLEARED' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CLEARED');

    await prisma.studentRequirement.update({
      where: { id: row!.id },
      data: { status: row!.status, verifiedAt: null, verifiedById: null },
    });
  });

  it('hides violations from an org unless SAS opts it in', async () => {
    const res = await request(app)
      .get('/api/v1/violations')
      .set('Authorization', `Bearer ${orgToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('invalidates the previous token when the account logs in again', async () => {
    const first = await loginAs(SEED_STUDENT, 'password123');
    const second = await loginAs(SEED_STUDENT, 'password123');

    const stale = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${first}`);
    expect(stale.status).toBe(401);

    const fresh = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${second}`);
    expect(fresh.status).toBe(200);
  });

  it('rejects an organization token using the org bulk sign-off endpoint', async () => {
    const res = await request(app)
      .post('/api/v1/organizations/PADC/clearance-checklist/bulk-update')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ studentIds: [], status: 'CLEARED' });

    expect(res.status).toBe(403);
  });

  it('rejects an invalid status from an admin token', async () => {
    const reqId = await seedRequirementId();
    const res = await request(app)
      .patch(`/api/v1/students/${SEED_STUDENT}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'NOT_A_STATUS' });

    expect(res.status).toBe(400);
  });
});
