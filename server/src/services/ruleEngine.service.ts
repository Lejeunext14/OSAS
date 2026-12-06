import { prisma } from '../lib/prisma.js';
import { Prisma, ReqStatus, RequirementScope, StudentStatus, ViolationSeverity, ViolationStatus, GoodMoralStatus, OfficeHoldStatus } from '@prisma/client';
import { requirementAppliesToStudent, resolveRequirementScope } from './requirementApplicability.service.js';

export interface ClearanceOfficeHoldBlocker {
  id: string;
  officeId: string;
  officeCode: string;
  officeName: string;
  reason: string;
}

export interface ClearanceEvaluation {
  totalRequirements: number;
  clearedRequirements: number;
  pendingRequirements: number;
  submittedRequirements: number;
  flaggedRequirements: number;
  progressPercentage: number;
  overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION';
  statusNote: string;
  isFullyCleared: boolean;
  /** Active violations that must be resolved before clearance can be signed. */
  blockingViolationCount: number;
  /** Active office holds that must be resolved before clearance can be signed. */
  blockingOfficeHoldCount: number;
  /** Office hold detail; callers may redact this for actors without hold visibility. */
  blockingOfficeHolds: ClearanceOfficeHoldBlocker[];
  /** True only when every requirement is CLEARED and no active blocker remains. */
  recommendedForSigning: boolean;
}

/** Violation states that still block semester clearance. */
export const ACTIVE_CLEARANCE_VIOLATION_STATUSES = [
  ViolationStatus.UNDER_INVESTIGATION,
  ViolationStatus.ACTIVE_RECORD,
] as const;

export interface GoodMoralEvaluation {
  status: GoodMoralStatus;
  isEligible: boolean;
  activeViolationsCount: number;
  resolvedViolationsCount: number;
  flags: string[];
  recommendedAction: string;
  evaluatedAt: string;
}

const COURSE_REQUIREMENT_CODES: Record<string, string[]> = {
  'BSIT': ['req_padc', 'req_it_club'],
  'BEEd': ['req_ymo', 'req_edu_club'],
  'BSBA-OM': ['req_joes', 'req_biz_club'],
  'BSBA-FM': ['req_jfms', 'req_biz_club'],
  'BSOA': ['req_oeas'],
};

export const KNOWN_COURSES = Object.keys(COURSE_REQUIREMENT_CODES);

// Program codes are matched case-insensitively because Settings stores them
// uppercased while some legacy constants (e.g. BEEd) use mixed case.
const COURSE_REQUIREMENT_CODES_NORMALIZED: Record<string, string[]> = Object.fromEntries(
  Object.entries(COURSE_REQUIREMENT_CODES).map(([code, reqs]) => [code.toUpperCase(), reqs]),
);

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

    const normalized = (course || '').trim().toUpperCase();
    return [...adminCodes, ...(COURSE_REQUIREMENT_CODES_NORMALIZED[normalized] || [])];
  }

  /**
   * Get all global requirement definitions applicable to a course (including course-specific and general).
   * Status-scoped definitions (e.g. the GRADUATED-only yearbook claim) are excluded here and
   * are bound by syncStatusRequirements instead.
   */
  static async getRequiredDefinitionsForCourse(course: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
    const defs = await db.requirementDefinition.findMany({
      where: {
        orgId: null,
        targetStatus: null,
        OR: [
          { targetCourse: null },
          { targetCourse: course },
          { targetCourse: '' },
        ],
      },
      orderBy: { orderIndex: 'asc' },
    });

    // Membership-scoped definitions are bound through org membership, never
    // through the course-wide sync, even if they were created as global rows.
    return defs.filter((def) => resolveRequirementScope(def) !== RequirementScope.ORG_MEMBERS);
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
    const definitions = await this.getRequiredDefinitionsForCourse(course, db);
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
   * Binds requirement definitions that only apply to a specific student status
   * (e.g. the yearbook / graduation pictorial claim for GRADUATED students) and
   * drops still-unverified assignments that no longer match the student's status.
   * Returns the number of newly created student requirement rows.
   */
  static async syncStatusRequirements(
    studentId: string,
    status: StudentStatus,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<number> {
    const statusDefs = await db.requirementDefinition.findMany({
      where: { orgId: null, targetStatus: { not: null } },
      select: { id: true, targetStatus: true },
    });
    if (statusDefs.length === 0) return 0;

    const applicableIds = statusDefs.filter((d) => d.targetStatus === status).map((d) => d.id);
    const staleIds = statusDefs.filter((d) => d.targetStatus !== status).map((d) => d.id);

    let created = 0;
    if (applicableIds.length > 0) {
      const result = await db.studentRequirement.createMany({
        data: applicableIds.map((requirementId) => ({
          studentId,
          requirementId,
          termId,
          status: ReqStatus.PENDING,
        })),
        skipDuplicates: true,
      });
      created = result.count;
    }

    if (staleIds.length > 0) {
      await db.studentRequirement.deleteMany({
        where: {
          studentId,
          termId,
          requirementId: { in: staleIds },
          status: ReqStatus.PENDING,
        },
      });
    }

    return created;
  }

  /**
   * The default org mapping: course code -> orgCodes the student is auto-enrolled into.
   * SSG is campus-wide so every student gets it regardless of course.
   */
  static readonly DEFAULT_ORG_MEMBERSHIPS: Record<string, string[]> = {
    'BSIT':    ['SSG', 'PADC'],
    'BEEd':    ['SSG', 'BEED'],
    'BSBA-OM': ['SSG', 'OM'],
    'BSBA-FM': ['SSG', 'FM'],
    'BSOA':    ['SSG', 'BSOA'],
  };

  /**
   * Auto-enrolls a student into the default organizations for their course.
   * Creates OrgMembership rows (skipDuplicates) and binds any org-custom
   * requirements the org has defined for the active term.
   *
   * Safe to call multiple times — duplicate memberships are silently skipped.
   */
  static async syncDefaultOrgMemberships(
    studentId: string,
    course: string,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<void> {
    const orgCodes = this.DEFAULT_ORG_MEMBERSHIPS[course] ?? [];
    const wantedCodes = new Set(orgCodes.map((code) => code.toUpperCase()));
    const normalizedCourse = course.trim().toUpperCase();
    const allActiveOrgs = await db.organization.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      select: { id: true, orgCode: true, targetCourse: true },
    });
    const orgs = allActiveOrgs.filter(
      (org) =>
        wantedCodes.has(org.orgCode.toUpperCase()) ||
        (normalizedCourse && org.targetCourse?.trim().toUpperCase() === normalizedCourse)
    );
    if (orgs.length === 0) return;

    await db.orgMembership.createMany({
      data: orgs.map((org) => ({
        orgId: org.id,
        userId: studentId,
        role: 'MEMBER',
        status: 'ACTIVE',
      })),
      skipDuplicates: true,
    });

    // Bind any org-custom requirements those orgs have defined
    for (const org of orgs) {
      await this.syncOrgCustomRequirements(studentId, org.id, termId, db);
    }
  }

  /**
   * Removes org memberships that were auto-assigned for the old course but are
   * not part of the new course defaults. Shared orgs (present in both) are kept.
   * Called before syncDefaultOrgMemberships when a student's course is changed.
   */
  static async removeStaleOrgMemberships(
    studentId: string,
    oldCourse: string,
    newCourse: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<void> {
    const oldCodes = this.DEFAULT_ORG_MEMBERSHIPS[oldCourse] ?? [];
    const newCodes = new Set((this.DEFAULT_ORG_MEMBERSHIPS[newCourse] ?? []).map((c) => c.toUpperCase()));
    const staleCodes = new Set(
      oldCodes.filter((c) => !newCodes.has(c.toUpperCase())).map((c) => c.toUpperCase())
    );
    if (staleCodes.size === 0) return;

    const allOrgs = await db.organization.findMany({ select: { id: true, orgCode: true } });
    const staleOrgs = allOrgs.filter((org) => staleCodes.has(org.orgCode.toUpperCase()));
    if (staleOrgs.length === 0) return;

    await db.orgMembership.deleteMany({
      where: { userId: studentId, orgId: { in: staleOrgs.map((o) => o.id) } },
    });
  }

  /**
   * Batch variant of removeStaleOrgMemberships for spreadsheet imports.
   * Deletes only (student, org) pairs that were defaults of the old course but
   * are not defaults of the new course, preserving new/shared memberships.
   * Returns the number of membership rows removed.
   */
  static async removeStaleOrgMembershipsBatch(
    changes: Array<{ studentId: string; oldCourse?: string | null; newCourse: string }>,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<number> {
    const staleOrgIdsByStudent = new Map<string, Set<string>>();
    const staleCodes = new Set<string>();

    for (const change of changes) {
      if (!change.oldCourse || change.oldCourse === change.newCourse) continue;
      const oldCodes = this.DEFAULT_ORG_MEMBERSHIPS[change.oldCourse] ?? [];
      const newCodes = new Set(
        (this.DEFAULT_ORG_MEMBERSHIPS[change.newCourse] ?? []).map((code) => code.toUpperCase())
      );
      const staleCodesForStudent = oldCodes
        .map((code) => code.toUpperCase())
        .filter((code) => !newCodes.has(code));
      if (staleCodesForStudent.length === 0) continue;

      const studentStaleCodes = staleOrgIdsByStudent.get(change.studentId) ?? new Set<string>();
      for (const code of staleCodesForStudent) {
        staleCodes.add(code);
        studentStaleCodes.add(code);
      }
      staleOrgIdsByStudent.set(change.studentId, studentStaleCodes);
    }

    if (staleCodes.size === 0) return 0;

    const allOrgs = await db.organization.findMany({ select: { id: true, orgCode: true } });
    const orgIdByCode = new Map(
      allOrgs
        .filter((org) => staleCodes.has(org.orgCode.toUpperCase()))
        .map((org) => [org.orgCode.toUpperCase(), org.id])
    );

    const pairs: Array<{ userId: string; orgId: string }> = [];
    for (const [studentId, codes] of staleOrgIdsByStudent) {
      for (const code of codes) {
        const orgId = orgIdByCode.get(code);
        if (orgId) pairs.push({ userId: studentId, orgId });
      }
    }
    if (pairs.length === 0) return 0;

    // Chunk the OR list: an import can change thousands of courses, and a
    // single query with one predicate per (student, org) pair gets unwieldy.
    let removed = 0;
    for (let i = 0; i < pairs.length; i += 500) {
      const result = await db.orgMembership.deleteMany({
        where: { OR: pairs.slice(i, i + 500) },
      });
      removed += result.count;
    }
    return removed;
  }

  /**
   * Batch variant of syncDefaultOrgMemberships for spreadsheet imports.
   * Resolves all relevant orgs once, then bulk-inserts memberships.
   */
  static async syncDefaultOrgMembershipsBatch(
    students: Array<{ studentId: string; course: string }>,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<void> {
    if (students.length === 0) return;

    const allActiveOrgs = await db.organization.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      select: { id: true, orgCode: true, targetCourse: true },
    });

    const matchedOrgIds = new Set<string>();
    const membershipRows: Array<{ orgId: string; userId: string; role: string; status: string }> = [];
    const orgStudentMap = new Map<string, string[]>();

    for (const s of students) {
      const codes = new Set((this.DEFAULT_ORG_MEMBERSHIPS[s.course] ?? []).map((c) => c.toUpperCase()));
      const normalizedCourse = s.course.trim().toUpperCase();
      for (const org of allActiveOrgs) {
        const matchesDefault = codes.has(org.orgCode.toUpperCase());
        const matchesTargetCourse = Boolean(normalizedCourse && org.targetCourse?.trim().toUpperCase() === normalizedCourse);
        if (!matchesDefault && !matchesTargetCourse) continue;
        matchedOrgIds.add(org.id);
        membershipRows.push({ orgId: org.id, userId: s.studentId, role: 'MEMBER', status: 'ACTIVE' });
        const list = orgStudentMap.get(org.id) ?? [];
        list.push(s.studentId);
        orgStudentMap.set(org.id, list);
      }
    }

    if (membershipRows.length === 0) return;
    await db.orgMembership.createMany({ data: membershipRows, skipDuplicates: true });

    // Bind org-custom requirements for each affected org
    for (const orgId of matchedOrgIds) {
      const orgStudentIds = orgStudentMap.get(orgId) ?? [];
      for (const studentId of orgStudentIds) {
        await this.syncOrgCustomRequirements(studentId, orgId, termId, db);
      }
    }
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

    // Group students by course to batch definition queries efficiently
    const studentsByCourse = new Map<string, string[]>();
    for (const s of students) {
      const course = s.course || '';
      const list = studentsByCourse.get(course) || [];
      list.push(s.studentId);
      studentsByCourse.set(course, list);
    }

    // Get all definitions for all courses involved
    const allDefinitions: Array<{ id: string; course?: string }> = [];
    for (const [course] of studentsByCourse) {
      const defs = await this.getRequiredDefinitionsForCourse(course, db);
      allDefinitions.push(...defs);
    }

    // Deduplicate definitions
    const uniqueDefs = Array.from(
      new Map(allDefinitions.map((d) => [d.id, d])).values()
    );
    if (uniqueDefs.length === 0) return;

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
      const defsForCourse = await this.getRequiredDefinitionsForCourse(s.course, db);
      for (const def of defsForCourse) {
        const key = `${s.studentId}:${def.id}`;
        if (existingKeys.has(key)) continue;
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
   * Also called from syncDefaultOrgMemberships when auto-enrolling on import.
   */
  static async syncOrgCustomRequirements(
    studentId: string,
    orgId: string,
    termId: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ) {
    const [defs, student, org] = await Promise.all([
      db.requirementDefinition.findMany({ where: { orgId } }),
      db.user.findUnique({
        where: { id: studentId },
        select: {
          profile: { select: { course: true, status: true } },
          memberships: { where: { orgId, status: 'ACTIVE' }, select: { orgId: true } },
        },
      }),
      db.organization.findUnique({ where: { id: orgId }, select: { orgCode: true } }),
    ]);
    if (defs.length === 0 || !student) return;

    const activeOrgIds = new Set(student.memberships.map((m) => m.orgId));
    const applicable = defs.filter((def) =>
      requirementAppliesToStudent({ ...def, orgCode: org?.orgCode }, {
        course: student.profile?.course,
        status: student.profile?.status,
        activeOrgIds,
      })
    );
    if (applicable.length === 0) return;

    await db.studentRequirement.createMany({
      data: applicable.map((def) => ({
        studentId,
        requirementId: def.id,
        termId,
        status: ReqStatus.PENDING,
      })),
      skipDuplicates: true,
    });
  }

  /**
   * Counts unresolved conduct cases per student. Clearance is campus-wide, so
   * this deliberately counts every active violation, not only the subset an
   * organization is allowed to view.
   */
  static async countActiveViolations(
    studentIds: ReadonlyArray<string>,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<Map<string, number>> {
    const ids = [...new Set(studentIds.filter(Boolean))];
    if (ids.length === 0) return new Map();

    const rows = await db.studentViolation.groupBy({
      by: ['studentId'],
      where: {
        studentId: { in: ids },
        status: { in: [...ACTIVE_CLEARANCE_VIOLATION_STATUSES] },
      },
      _count: { _all: true },
    });

    return new Map(rows.map((row) => [row.studentId, row._count._all]));
  }

  /**
   * Active office holds are campus-wide blockers. A hold with no term applies
   * to every term; a term-bound hold applies only to that term.
   */
  static async getActiveOfficeHolds(
    studentIds: ReadonlyArray<string>,
    termId?: string | null,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<Map<string, ClearanceOfficeHoldBlocker[]>> {
    const ids = [...new Set(studentIds.filter(Boolean))];
    if (ids.length === 0) return new Map();

    const holds = await db.officeHold.findMany({
      where: {
        studentId: { in: ids },
        status: OfficeHoldStatus.ACTIVE,
        ...(termId ? { OR: [{ termId: null }, { termId }] } : {}),
      },
      select: {
        id: true,
        studentId: true,
        reason: true,
        office: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const byStudent = new Map<string, ClearanceOfficeHoldBlocker[]>();
    for (const hold of holds) {
      const list = byStudent.get(hold.studentId) ?? [];
      list.push({
        id: hold.id,
        officeId: hold.office.id,
        officeCode: hold.office.code,
        officeName: hold.office.name,
        reason: hold.reason,
      });
      byStudent.set(hold.studentId, list);
    }
    return byStudent;
  }

  /**
   * Canonical clearance computation. Every surface (student view, admin list,
   * detail pages, reports) must use this so the numbers cannot drift.
   *
   * Requirements, conduct, and office accountability are separate data sources:
   * SAS can clear every requirement while a violation or office hold still
   * blocks final clearance.
   */
  static summarizeClearance(
    requirements: ReadonlyArray<{ status: ReqStatus | string }>,
    blockingViolationCount = 0,
    blockingOfficeHoldCount = 0,
    blockingOfficeHolds: ReadonlyArray<ClearanceOfficeHoldBlocker> = []
  ): ClearanceEvaluation {
    const total = requirements.length;
    const cleared = requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
    const flagged = requirements.filter(
      (r) => r.status === ReqStatus.FLAGGED || r.status === ReqStatus.DEFICIENT
    ).length;
    const submitted = requirements.filter((r) => r.status === ReqStatus.SUBMITTED).length;
    const pending = total - cleared - flagged - submitted;
    const activeViolations = Math.max(0, Math.trunc(blockingViolationCount));
    const activeOfficeHolds = Math.max(
      0,
      Math.trunc(blockingOfficeHoldCount),
      blockingOfficeHolds.length
    );

    const progress = total > 0 ? Math.round((cleared / total) * 100) : 0;
    const requirementsComplete = total > 0 && cleared === total;
    const hasBlockers = activeViolations > 0 || activeOfficeHolds > 0;
    const isFullyCleared = requirementsComplete && !hasBlockers;

    let overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION' = 'IN_PROGRESS';
    if (isFullyCleared) {
      overallStatus = 'CLEARED';
    } else if (hasBlockers || flagged > 0 || progress < 40) {
      overallStatus = 'NEEDS_ATTENTION';
    }

    const blockerParts: string[] = [];
    if (activeViolations > 0) {
      blockerParts.push(`${activeViolations} active violation${activeViolations === 1 ? '' : 's'}`);
    }
    if (activeOfficeHolds > 0) {
      const officeNames = [...new Set(blockingOfficeHolds.map((hold) => hold.officeName))];
      const officeSuffix = officeNames.length > 0 ? ` (${officeNames.join(', ')})` : '';
      blockerParts.push(
        `${activeOfficeHolds} active office hold${activeOfficeHolds === 1 ? '' : 's'}${officeSuffix}`
      );
    }
    const blockerLabel = blockerParts.join(' and ');

    let statusNote: string;
    if (total === 0 && !hasBlockers) {
      statusNote = 'No clearance requirements assigned yet';
    } else if (total === 0) {
      statusNote = `No clearance requirements assigned, but ${blockerLabel} blocks clearance`;
    } else if (hasBlockers && requirementsComplete) {
      statusNote = `All requirements cleared by SAS, but ${blockerLabel} blocks clearance`;
    } else if (hasBlockers) {
      statusNote = `${cleared} of ${total} requirements cleared (${total - cleared} remaining); ${blockerLabel} also blocks clearance`;
    } else if (isFullyCleared) {
      statusNote = 'All requirements cleared by SAS — ready for clearance slip';
    } else {
      statusNote = `${cleared} of ${total} requirements cleared (${total - cleared} remaining)`;
    }

    return {
      totalRequirements: total,
      clearedRequirements: cleared,
      pendingRequirements: Math.max(pending, 0),
      submittedRequirements: submitted,
      flaggedRequirements: flagged,
      progressPercentage: progress,
      overallStatus,
      statusNote,
      isFullyCleared,
      blockingViolationCount: activeViolations,
      blockingOfficeHoldCount: activeOfficeHolds,
      blockingOfficeHolds: [...blockingOfficeHolds],
      recommendedForSigning: isFullyCleared,
    };
  }

  /**
   * Evaluates the student's clearance status across all assigned requirements for the given term.
   */
  static async evaluateClearance(studentId: string, termId: string): Promise<ClearanceEvaluation> {
    const [requirements, violationCounts, officeHolds] = await Promise.all([
      prisma.studentRequirement.findMany({
        where: { studentId, termId },
      }),
      this.countActiveViolations([studentId]),
      this.getActiveOfficeHolds([studentId], termId),
    ]);
    const holds = officeHolds.get(studentId) ?? [];
    return this.summarizeClearance(
      requirements,
      violationCounts.get(studentId) ?? 0,
      holds.length,
      holds
    );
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
   * Automatically clears a student's clearance requirement when attendance is marked
   * as PRESENT for a mandatory event that has an associated requirement definition.
   */
  static async autoClearAttendanceRequirement(
    eventId: string,
    studentId: string,
    actorId?: string,
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<boolean> {
    const event = await db.calendarEvent.findUnique({
      where: { id: eventId },
      include: { requirement: true },
    });

    if (!event || event.type !== 'MANDATORY' || !event.requirementId) {
      return false;
    }

    let targetTermId = event.termId;
    if (!targetTermId) {
      const activeTerm = await db.academicTerm.findFirst({ where: { isActive: true } });
      targetTermId = activeTerm?.id ?? null;
    }
    if (!targetTermId) {
      return false;
    }

    const studentReq = await db.studentRequirement.findFirst({
      where: {
        studentId,
        requirementId: event.requirementId,
        termId: targetTermId,
      },
    });

    if (studentReq) {
      if (studentReq.status === ReqStatus.CLEARED) {
        return false;
      }
      await db.studentRequirement.update({
        where: { id: studentReq.id },
        data: {
          status: ReqStatus.CLEARED,
          remarks: `Auto-cleared via attendance for mandatory event: ${event.title}`,
          verifiedById: actorId || null,
          verifiedAt: new Date(),
        },
      });
    } else {
      await db.studentRequirement.create({
        data: {
          studentId,
          requirementId: event.requirementId,
          termId: targetTermId,
          status: ReqStatus.CLEARED,
          remarks: `Auto-cleared via attendance for mandatory event: ${event.title}`,
          verifiedById: actorId || null,
          verifiedAt: new Date(),
        },
      });
    }

    await db.auditLog.create({
      data: {
        actorId: actorId || null,
        action: 'REQUIREMENT_AUTO_CLEARED_ATTENDANCE',
        targetEntity: 'StudentRequirement',
        targetId: studentReq?.id || event.requirementId,
        payloadDelta: {
          studentId,
          eventId,
          eventTitle: event.title,
          requirementId: event.requirementId,
          requirementCode: event.requirement?.code,
          status: ReqStatus.CLEARED,
        },
      },
    });

    return true;
  }
}

