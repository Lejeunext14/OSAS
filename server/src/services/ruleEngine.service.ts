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

    const courseMap: Record<string, string[]> = {
      'BSIT': ['req_padc', 'req_it_club'],
      'BEEd': ['req_ymo', 'req_edu_club'],
      'BSBA-OM': ['req_joes', 'req_biz_club'],
      'BSBA-FM': ['req_jfms', 'req_biz_club'],
      'BSOA': ['req_oeas'],
    };

    return [...adminCodes, ...(courseMap[course] || [])];
  }

  /**
   * Ensures all required requirement records exist for a student for the specified active term.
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

    for (const def of definitions) {
      await db.studentRequirement.upsert({
        where: {
          studentId_requirementId_termId: {
            studentId,
            requirementId: def.id,
            termId,
          },
        },
        update: {},
        create: {
          studentId,
          requirementId: def.id,
          termId,
          status: ReqStatus.PENDING,
        },
      });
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
