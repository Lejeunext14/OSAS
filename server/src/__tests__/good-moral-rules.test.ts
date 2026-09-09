import { describe, it, expect, vi } from 'vitest';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { ViolationSeverity, ViolationStatus, GoodMoralStatus } from '@prisma/client';

describe('RuleEngineService - evaluateGoodMoralEligibility', () => {
  it('returns ELIGIBLE when student has no disciplinary records', async () => {
    const mockDb = {
      studentViolation: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as Parameters<typeof RuleEngineService.evaluateGoodMoralEligibility>[1];

    const res = await RuleEngineService.evaluateGoodMoralEligibility('student-1', mockDb);
    expect(res.status).toBe(GoodMoralStatus.ELIGIBLE);
    expect(res.isEligible).toBe(true);
    expect(res.activeViolationsCount).toBe(0);
    expect(res.flags).toHaveLength(0);
  });

  it('returns DISQUALIFIED when student has active MAJOR or GRAVE violations', async () => {
    const mockDb = {
      studentViolation: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'v-1',
            caseNumber: 'CASE-2026-001',
            offenseTitle: 'Academic Dishonesty',
            severity: ViolationSeverity.MAJOR,
            status: ViolationStatus.ACTIVE_RECORD,
            incidentDate: new Date('2026-03-01'),
          },
        ]),
      },
    } as unknown as Parameters<typeof RuleEngineService.evaluateGoodMoralEligibility>[1];

    const res = await RuleEngineService.evaluateGoodMoralEligibility('student-2', mockDb);
    expect(res.status).toBe(GoodMoralStatus.DISQUALIFIED);
    expect(res.isEligible).toBe(false);
    expect(res.activeViolationsCount).toBe(1);
    expect(res.flags[0]).toContain('Academic Dishonesty');
  });

  it('returns REQUIRES_INTERVIEW when student has a case UNDER_INVESTIGATION', async () => {
    const mockDb = {
      studentViolation: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'v-2',
            caseNumber: 'CASE-2026-002',
            offenseTitle: 'Campus Disturbance',
            severity: ViolationSeverity.MINOR,
            status: ViolationStatus.UNDER_INVESTIGATION,
            incidentDate: new Date('2026-08-15'),
          },
        ]),
      },
    } as unknown as Parameters<typeof RuleEngineService.evaluateGoodMoralEligibility>[1];

    const res = await RuleEngineService.evaluateGoodMoralEligibility('student-3', mockDb);
    expect(res.status).toBe(GoodMoralStatus.REQUIRES_INTERVIEW);
    expect(res.isEligible).toBe(false);
    expect(res.flags[0]).toContain('CASE-2026-002');
  });

  it('returns IN_SETTLEMENT when student has active MINOR or MODERATE record', async () => {
    const mockDb = {
      studentViolation: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'v-3',
            caseNumber: 'CASE-2026-003',
            offenseTitle: 'Uniform Non-Compliance',
            severity: ViolationSeverity.MINOR,
            status: ViolationStatus.ACTIVE_RECORD,
            incidentDate: new Date('2026-05-10'),
          },
        ]),
      },
    } as unknown as Parameters<typeof RuleEngineService.evaluateGoodMoralEligibility>[1];

    const res = await RuleEngineService.evaluateGoodMoralEligibility('student-4', mockDb);
    expect(res.status).toBe(GoodMoralStatus.IN_SETTLEMENT);
    expect(res.isEligible).toBe(false);
    expect(res.flags[0]).toContain('Uniform Non-Compliance');
  });

  it('returns ELIGIBLE when prior minor violations are RESOLVED', async () => {
    const mockDb = {
      studentViolation: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'v-4',
            caseNumber: 'CASE-2026-004',
            offenseTitle: 'Uniform Non-Compliance',
            severity: ViolationSeverity.MINOR,
            status: ViolationStatus.RESOLVED,
            incidentDate: new Date('2026-01-10'),
          },
        ]),
      },
    } as unknown as Parameters<typeof RuleEngineService.evaluateGoodMoralEligibility>[1];

    const res = await RuleEngineService.evaluateGoodMoralEligibility('student-5', mockDb);
    expect(res.status).toBe(GoodMoralStatus.ELIGIBLE);
    expect(res.isEligible).toBe(true);
    expect(res.activeViolationsCount).toBe(0);
    expect(res.resolvedViolationsCount).toBe(1);
  });
});
