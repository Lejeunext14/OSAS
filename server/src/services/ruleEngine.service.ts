import { prisma } from '../lib/prisma';
import { Prisma, ReqStatus } from '@prisma/client';

export interface ClearanceEvaluation {
  totalRequirements: number;
  clearedRequirements: number;
  pendingRequirements: number;
  flaggedRequirements: number;
  progressPercentage: number;
  overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION';
  isFullyCleared: boolean;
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
}
