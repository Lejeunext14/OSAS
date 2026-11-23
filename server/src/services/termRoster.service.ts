import { prisma } from '../lib/prisma.js';

export type TermRosterSource = 'ENROLLMENT' | 'REQUIREMENTS';

export interface TermRoster {
  studentIds: string[];
  source: TermRosterSource;
}

/**
 * Resolve the roster of students for a term.
 *
 * EnrollmentRecord is authoritative once a term has any enrolled rows. Older
 * terms that were never backfilled fall back to the students who have
 * requirement rows for that term, and callers surface the source so the UI can
 * label synthesized data instead of presenting it as official enrollment.
 */
export async function resolveTermRoster(termId: string): Promise<TermRoster> {
  const [enrollments, requirementRows] = await Promise.all([
    prisma.enrollmentRecord.findMany({
      where: { termId },
      select: { studentId: true, isEnrolled: true },
    }),
    prisma.studentRequirement.findMany({
      where: { termId },
      select: { studentId: true },
      distinct: ['studentId'],
    }),
  ]);

  if (enrollments.length > 0) {
    // A partial import may add enrollment rows for only the uploaded students.
    // Union with requirement activity so existing term students are never
    // dropped, but honor an explicit isEnrolled=false exclusion.
    const disenrolled = new Set(
      enrollments.filter((row) => !row.isEnrolled).map((row) => row.studentId)
    );
    const ids = new Set(
      enrollments.filter((row) => row.isEnrolled).map((row) => row.studentId)
    );
    for (const row of requirementRows) {
      if (!disenrolled.has(row.studentId)) ids.add(row.studentId);
    }
    return { studentIds: [...ids], source: 'ENROLLMENT' };
  }

  return {
    studentIds: requirementRows.map((row) => row.studentId),
    source: 'REQUIREMENTS',
  };
}
