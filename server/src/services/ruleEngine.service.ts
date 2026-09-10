import { prisma } from '../lib/prisma.js';
import { Prisma, ReqStatus, ViolationSeverity, ViolationStatus, GoodMoralStatus } from '@prisma/client';

export interface ClearanceEvaluation {
  totalRequirements: number;
  clearedRequirements: number;
  pendingRequirements: number;
  flaggedRequirements: number;
  progressPercentage: number;
  overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION';
  isFullyCleared: boolean;
}

export interface GoodMoralEvaluation {
  status: GoodMoralStatus;
  isEligible: boolean;
  activeViolationsCount: number;
  resolvedViolationsCount: number;
  flags: string[];
  recommendedAction: string;
  evaluatedAt: string;
}

export interface AttendanceCompliance {
  studentId: string;
  totalEvents: number;
  attendedEvents: number;
  missedEvents: number;
  complianceRate: number;
  orgBreakdown: Array<{
    orgId: string;
    orgCode: string;
    orgName: string;
    totalEvents: number;
    attendedEvents: number;
    complianceRate: number;
  }>;
  mandatoryEvents: {
    total: number;
    attended: number;
    complianceRate: number;
  };
}

const COURSE_REQUIREMENT_CODES: Record<string, string[]> = {
  'BSIT': ['req_padc', 'req_it_club'],
  'BEEd': ['req_ymo', 'req_edu_club'],
  'BSBA-OM': ['req_joes', 'req_biz_club'],
  'BSBA-FM': ['req_jfms', 'req_biz_club'],
  'BSOA': ['req_oeas'],
};

export const KNOWN_COURSES = Object.keys(COURSE_REQUIREMENT_CODES);

export class RuleEngineService {
  /**
   * Deterministically returns the required requirement codes for a given academic course.
   */
  static getRequiredCodesForCourse(course: string): string[] {
    const adminCodes = [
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

    return [...adminCodes, ...(COURSE_REQUIREMENT_CODES[course] || [])];
  }

  static isKnownCourse(course: string): boolean {
    return Object.prototype.hasOwnProperty.call(COURSE_REQUIREMENT_CODES, course);
  }

  /**
   * Ensures all required requirement records exist for a student for the specified active term.
   * Uses the batch createMany approach (three queries instead of a per-requirement upsert loop)
   * to avoid many sequential round trips on high-latency serverless Postgres connections.
   * Optionally run within an existing transaction client; otherwise uses the default prisma client.
   */
  static async syncStudentRequirements(
    studentId: string,
    course: string,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ) {
    const requiredCodes = this.getRequiredCodesForCourse(course);

    const definitions = await db.requirementDefinition.findMany({
      where: { code: { in: requiredCodes } },
    });
    if (definitions.length === 0) return;

    await db.studentRequirement.createMany({
      data: definitions.map((def) => ({
        studentId,
        requirementId: def.id,
        termId,
        status: ReqStatus.PENDING,
      })),
      skipDuplicates: true,
    });
  }

  /**
   * Batch variant used for spreadsheet imports. Ensures all required
   * requirement records exist for MANY students in a single term using only a
   * handful of queries (one findMany + one findMany + one createMany) instead
   * of a per-student, per-requirement upsert loop. `skipDuplicates` preserves
   * the previous "ensure exists" semantics (existing rows are left untouched).
   */
  static async syncStudentRequirementsBatch(
    students: Array<{ studentId: string; course: string }>,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ) {
    if (students.length === 0) return;

    const codesByStudent = new Map<string, string[]>();
    const allCodes = new Set<string>();
    for (const s of students) {
      const codes = this.getRequiredCodesForCourse(s.course);
      codesByStudent.set(s.studentId, codes);
      codes.forEach((c) => allCodes.add(c));
    }

    const definitions = await db.requirementDefinition.findMany({
      where: { code: { in: [...allCodes] } },
    });
    if (definitions.length === 0) return;

    const defByCode = new Map(definitions.map((d) => [d.code, d]));

    const existing = await db.studentRequirement.findMany({
      where: { studentId: { in: students.map((s) => s.studentId) }, termId },
      select: { studentId: true, requirementId: true },
    });
    const existingKeys = new Set(existing.map((r) => `${r.studentId}:${r.requirementId}`));

    const missing: Array<{
      studentId: string;
      requirementId: string;
      termId: string;
      status: ReqStatus;
    }> = [];
    for (const s of students) {
      for (const code of codesByStudent.get(s.studentId) || []) {
        const def = defByCode.get(code);
        if (!def || existingKeys.has(`${s.studentId}:${def.id}`)) continue;
        missing.push({
          studentId: s.studentId,
          requirementId: def.id,
          termId,
          status: ReqStatus.PENDING,
        });
      }
    }

    if (missing.length > 0) {
      await db.studentRequirement.createMany({ data: missing, skipDuplicates: true });
    }
  }

  /**
   * Assigns all org-custom requirement definitions to a newly added member.
   * Called from POST /organizations/:id/members after the OrgMembership is created.
   * Org custom requirements are assigned on membership add, not on import — this is
   * intentional because import is course-based enrollment, membership is a separate action.
   */
  static async syncOrgCustomRequirements(
    studentId: string,
    orgId: string,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ) {
    const defs = await db.requirementDefinition.findMany({ where: { orgId } });
    if (defs.length === 0) return;

    await db.studentRequirement.createMany({
      data: defs.map((def) => ({
        studentId,
        requirementId: def.id,
        termId,
        status: ReqStatus.PENDING,
      })),
      skipDuplicates: true,
    });
  }

  /**
   * Evaluates the student's clearance status across all assigned requirements for the active term.
   */
  static async evaluateClearance(studentId: string, termId: string): Promise<ClearanceEvaluation> {
    const requirements = await prisma.studentRequirement.findMany({
      where: {
        studentId,
        termId,
      },
    });

    const total = requirements.length;
    const cleared = requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
    const flagged = requirements.filter((r) => r.status === ReqStatus.FLAGGED || r.status === ReqStatus.DEFICIENT).length;
    const pending = total - cleared - flagged;

    const progress = total > 0 ? Math.round((cleared / total) * 100) : 0;
    const isFullyCleared = total > 0 && cleared === total;
    
    let overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION' = 'IN_PROGRESS';
    if (isFullyCleared) {
      overallStatus = 'CLEARED';
    } else if (flagged > 0 || progress < 40) {
      overallStatus = 'NEEDS_ATTENTION';
    }

    return {
      totalRequirements: total,
      clearedRequirements: cleared,
      pendingRequirements: pending,
      flaggedRequirements: flagged,
      progressPercentage: progress,
      overallStatus,
      isFullyCleared,
    };
  }

  /**
   * Deterministically evaluates student eligibility for a Good Moral Certificate.
   * Rules:
   * 1. If any unresolved violation with severity MAJOR or GRAVE exists -> DISQUALIFIED.
   * 2. If any violation is UNDER_INVESTIGATION -> REQUIRES_INTERVIEW (cannot issue pending investigation).
   * 3. If any ACTIVE_RECORD of MODERATE/MINOR severity exists -> IN_SETTLEMENT (must fulfill settlement/sanctions).
   * 4. If student has unexpunged MAJOR/GRAVE violations even if resolved -> REQUIRES_INTERVIEW (SAS Director review needed).
   * 5. Otherwise -> ELIGIBLE.
   */
  static async evaluateGoodMoralEligibility(
    studentId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<GoodMoralEvaluation> {
    const violations = await db.studentViolation.findMany({
      where: { studentId },
      orderBy: { incidentDate: 'desc' },
    });

    const flags: string[] = [];
    let status: GoodMoralStatus = GoodMoralStatus.ELIGIBLE;
    let isEligible = true;
    let recommendedAction = 'Eligible for Good Moral Certificate issuance.';

    const activeViolations = violations.filter(
      (v) => v.status === ViolationStatus.ACTIVE_RECORD || v.status === ViolationStatus.UNDER_INVESTIGATION
    );
    const resolvedViolations = violations.filter(
      (v) => v.status === ViolationStatus.RESOLVED || v.status === ViolationStatus.EXPUNGED || v.status === ViolationStatus.DISMISSED
    );

    const underInvestigation = violations.filter((v) => v.status === ViolationStatus.UNDER_INVESTIGATION);
    const activeMajorOrGrave = activeViolations.filter(
      (v) => v.severity === ViolationSeverity.MAJOR || v.severity === ViolationSeverity.GRAVE
    );
    const activeModerateOrMinor = activeViolations.filter(
      (v) => v.severity === ViolationSeverity.MODERATE || v.severity === ViolationSeverity.MINOR
    );
    const resolvedMajorOrGrave = violations.filter(
      (v) =>
        (v.severity === ViolationSeverity.MAJOR || v.severity === ViolationSeverity.GRAVE) &&
        v.status === ViolationStatus.RESOLVED
    );

    if (activeMajorOrGrave.length > 0) {
      status = GoodMoralStatus.DISQUALIFIED;
      isEligible = false;
      flags.push(
        `Disqualified due to ${activeMajorOrGrave.length} active major/grave disciplinary violation(s): ${activeMajorOrGrave.map((v) => v.offenseTitle).join(', ')}.`
      );
      recommendedAction = 'Cannot issue Good Moral Certificate. Case referred to SAS Disciplinary Committee.';
    } else if (underInvestigation.length > 0) {
      status = GoodMoralStatus.REQUIRES_INTERVIEW;
      isEligible = false;
      flags.push(
        `${underInvestigation.length} violation case(s) currently under formal investigation: ${underInvestigation.map((v) => v.caseNumber).join(', ')}.`
      );
      recommendedAction = 'Hold issuance pending resolution of active investigation. SAS interview required.';
    } else if (activeModerateOrMinor.length > 0) {
      status = GoodMoralStatus.IN_SETTLEMENT;
      isEligible = false;
      flags.push(
        `Pending completion of sanctions for ${activeModerateOrMinor.length} minor/moderate record(s): ${activeModerateOrMinor.map((v) => v.offenseTitle).join(', ')}.`
      );
      recommendedAction = 'Advise student to submit completion of sanctions / community service rendering to SAS.';
    } else if (resolvedMajorOrGrave.length > 0) {
      status = GoodMoralStatus.REQUIRES_INTERVIEW;
      isEligible = false;
      flags.push(
        `Student has prior resolved major/grave record(s). SAS Director special clearance interview required.`
      );
      recommendedAction = 'Schedule interview with SAS Director for discretionary clearance endorsement.';
    }

    return {
      status,
      isEligible,
      activeViolationsCount: activeViolations.length,
      resolvedViolationsCount: resolvedViolations.length,
      flags,
      recommendedAction,
      evaluatedAt: new Date().toISOString(),
    };
  }

  /**
   * Computes attendance compliance rate for a student across all events and per organization.
   * Includes mandatory events (MANDATORY, ADMINISTRATIVE) and org-specific events.
   */
  static async computeAttendanceCompliance(
    studentId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<AttendanceCompliance> {
    // Get all events the student could attend (MANDATORY + ADMINISTRATIVE + org events for their memberships)
    const memberships = await db.orgMembership.findMany({
      where: { userId: studentId, status: 'ACTIVE' },
      select: { orgId: true },
    });
    const orgIds = memberships.map(m => m.orgId);

    // Fetch all relevant events
    const events = await db.calendarEvent.findMany({
      where: {
        OR: [
          { type: 'MANDATORY' },
          { type: 'ADMINISTRATIVE' },
          { orgId: { in: orgIds } },
        ],
      },
      select: { id: true, type: true, orgId: true, organization: { select: { orgCode: true, orgName: true } } },
    });

    // Fetch student's attendance records
    const attendance = await db.eventAttendance.findMany({
      where: { studentId },
      select: { eventId: true, status: true },
    });

    const attendanceMap = new Map(attendance.map(a => [a.eventId, a.status]));

    // Compute overall compliance
    const totalEvents = events.length;
    const attendedEvents = events.filter(e => attendanceMap.get(e.id) === 'PRESENT').length;
    const missedEvents = totalEvents - attendedEvents;
    const complianceRate = totalEvents > 0 ? Math.round((attendedEvents / totalEvents) * 100) : 100;

    // Compute mandatory events compliance
    const mandatoryEvents = events.filter(e => e.type === 'MANDATORY' || e.type === 'ADMINISTRATIVE');
    const attendedMandatory = mandatoryEvents.filter(e => attendanceMap.get(e.id) === 'PRESENT').length;
    const mandatoryRate = mandatoryEvents.length > 0 ? Math.round((attendedMandatory / mandatoryEvents.length) * 100) : 100;

    // Compute per-org breakdown
    const orgBreakdown = [];
    for (const orgId of orgIds) {
      const orgEvents = events.filter(e => e.orgId === orgId);
      if (orgEvents.length === 0) continue;
      const orgAttendance = orgEvents.filter(e => attendanceMap.get(e.id) === 'PRESENT').length;
      const org = orgEvents[0].organization;
      orgBreakdown.push({
        orgId,
        orgCode: org?.orgCode || 'UNKNOWN',
        orgName: org?.orgName || 'Unknown Organization',
        totalEvents: orgEvents.length,
        attendedEvents: orgAttendance,
        complianceRate: Math.round((orgAttendance / orgEvents.length) * 100),
      });
    }

    return {
      studentId,
      totalEvents,
      attendedEvents,
      missedEvents,
      complianceRate,
      orgBreakdown,
      mandatoryEvents: {
        total: mandatoryEvents.length,
        attended: attendedMandatory,
        complianceRate: mandatoryRate,
      },
    };
  }

  /**
   * Batch computes attendance compliance for multiple students.
   * Useful for org-level analytics and reporting.
   */
  static async computeAttendanceComplianceBatch(
    studentIds: string[],
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<AttendanceCompliance[]> {
    const results: AttendanceCompliance[] = [];
    for (const studentId of studentIds) {
      results.push(await this.computeAttendanceCompliance(studentId, db));
    }
    return results;
  }
}

