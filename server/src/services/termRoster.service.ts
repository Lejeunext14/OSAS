import { EnrollmentApprovalStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export type TermRosterSource = 'ENROLLMENT' | 'REQUIREMENTS';

export interface TermRoster {
  studentIds: string[];
  source: TermRosterSource;
}

/**
 * Resolve the roster of students for a term.
 *
 * EnrollmentRecord is authoritative once a term has any enrollment rows. When
 * it does, only rows that are both enrolled and SAS-approved are included, so
 * pending ID validation is never counted as an official student. Requirement
 * activity is no longer unioned in, because that made not-enrolled students
 * look official. Older terms that were never backfilled fall back to the
 * students who have requirement rows for that term, and callers surface the
 * source so the UI can label synthesized data instead of presenting it as
 * official enrollment.
 */
export async function resolveTermRoster(termId: string): Promise<TermRoster> {
  const [enrollments, requirementRows] = await Promise.all([
    prisma.enrollmentRecord.findMany({
      where: { termId },
      select: { studentId: true, isEnrolled: true, approvalStatus: true },
    }),
    prisma.studentRequirement.findMany({
      where: { termId },
      select: { studentId: true },
      distinct: ['studentId'],
    }),
  ]);

  if (enrollments.length > 0) {
    return {
      studentIds: enrollments
        .filter(
          (row) =>
            row.isEnrolled && row.approvalStatus === EnrollmentApprovalStatus.APPROVED
        )
        .map((row) => row.studentId),
      source: 'ENROLLMENT',
    };
  }

  return {
    studentIds: requirementRows.map((row) => row.studentId),
    source: 'REQUIREMENTS',
  };
}
