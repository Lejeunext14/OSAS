import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { ReqStatus, StudentStatus, UserRole } from '@prisma/client';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { computeComplianceSummary } from '../services/reports.service.js';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
const LOGIN_ID = `CLEAR-BLOCK-${SUFFIX}`;
const SCHOOL_ID = `CB${SUFFIX.replace('-', '')}`;

let adminToken = '';
let termId = '';
let requirementId = '';
let studentId = '';
let violationId = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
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

  const student = await prisma.user.create({
    data: {
      loginId: LOGIN_ID,
      passwordHash: 'password123',
      role: UserRole.STUDENT,
      isActive: true,
      profile: {
        create: {
          schoolId: SCHOOL_ID,
          firstName: 'Clearance',
          lastName: 'Blocker',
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
      studentId: student.id,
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
      studentId: student.id,
      requirementId,
      termId,
      status: ReqStatus.CLEARED,
      verifiedAt: new Date(),
    },
  });

  const violation = await prisma.studentViolation.create({
    data: {
      studentId: student.id,
      caseNumber: `CLEAR-BLOCK-${SUFFIX}`,
      offenseTitle: 'Clearance blocking fixture',
      description: 'Active violation used to verify clearance blocking.',
      severity: 'MINOR',
      status: 'ACTIVE_RECORD',
      incidentDate: new Date('2026-01-15T00:00:00.000Z'),
    },
  });
  violationId = violation.id;
});

afterAll(async () => {
  await prisma.studentViolation.deleteMany({ where: { id: violationId } });
  await prisma.user.deleteMany({ where: { id: studentId } });
  await prisma.$disconnect();
});

describe('violation-aware clearance policy', () => {
  it('does not mark complete requirements as cleared while an active violation exists', () => {
    const result = RuleEngineService.summarizeClearance(
      [{ status: ReqStatus.CLEARED }],
      1
    );

    expect(result.progressPercentage).toBe(100);
    expect(result.clearedRequirements).toBe(1);
    expect(result.blockingViolationCount).toBe(1);
    expect(result.isFullyCleared).toBe(false);
    expect(result.recommendedForSigning).toBe(false);
    expect(result.overallStatus).toBe('NEEDS_ATTENTION');
    expect(result.statusNote).toContain('1 active violation');
  });

  it('clears the same requirements once no active violation remains', () => {
    const result = RuleEngineService.summarizeClearance(
      [{ status: ReqStatus.CLEARED }],
      0
    );

    expect(result.isFullyCleared).toBe(true);
    expect(result.recommendedForSigning).toBe(true);
    expect(result.overallStatus).toBe('CLEARED');
    expect(result.blockingViolationCount).toBe(0);
  });

  it('returns the blocker on the student detail endpoint and clears after resolution', async () => {
    const blocked = await request(app)
      .get(`/api/v1/students/${LOGIN_ID}?termId=${termId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(blocked.status).toBe(200);
    expect(blocked.body.totalRequirements).toBe(1);
    expect(blocked.body.clearedRequirements).toBe(1);
    expect(blocked.body.isFullyCleared).toBe(false);
    expect(blocked.body.recommendedForSigning).toBe(false);
    expect(blocked.body.blockingViolationCount).toBe(1);
    expect(blocked.body.overallStatus).toBe('NEEDS_ATTENTION');

    const blockedSummary = await computeComplianceSummary({ termId });
    expect(blockedSummary.roster.find((row) => row.id === studentId)?.overallStatus).toBe('Not Cleared');

    await prisma.studentViolation.update({
      where: { id: violationId },
      data: { status: 'RESOLVED', isResolved: true, resolvedAt: new Date() },
    });

    const cleared = await request(app)
      .get(`/api/v1/students/${LOGIN_ID}?termId=${termId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(cleared.status).toBe(200);
    expect(cleared.body.isFullyCleared).toBe(true);
    expect(cleared.body.recommendedForSigning).toBe(true);
    expect(cleared.body.blockingViolationCount).toBe(0);
    expect(cleared.body.overallStatus).toBe('CLEARED');

    const clearedSummary = await computeComplianceSummary({ termId });
    expect(clearedSummary.roster.find((row) => row.id === studentId)?.overallStatus).toBe('Cleared');
  });
});
