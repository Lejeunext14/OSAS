import { prisma } from '../lib/prisma.js';
import { RuleEngineService } from './ruleEngine.service.js';
import { EnrollmentApprovalStatus, SemesterTerm, UserRole } from '@prisma/client';

/**
 * Philippine OMS academic calendar (typical ranges). Configurable per term
 * type so the schedule can be adjusted without code changes to the chain logic.
 */
export const TERM_SCHEDULE: Record<
  SemesterTerm,
  { startOffset: number; startMonth: number; startDay: number; endMonth: number; endDay: number }
> = {
  [SemesterTerm.FIRST_SEMESTER]: { startOffset: 0, startMonth: 8, startDay: 1, endMonth: 12, endDay: 31 },
  [SemesterTerm.SECOND_SEMESTER]: { startOffset: 1, startMonth: 1, startDay: 1, endMonth: 5, endDay: 31 },
  [SemesterTerm.SUMMER]: { startOffset: 1, startMonth: 5, startDay: 1, endMonth: 7, endDay: 31 },
};

const ORDER: SemesterTerm[] = [
  SemesterTerm.FIRST_SEMESTER,
  SemesterTerm.SECOND_SEMESTER,
  SemesterTerm.SUMMER,
];

/**
 * Returns the next semester in the cycle, plus whether the academic year
 * label rolls over (only when leaving SUMMER into FIRST_SEMESTER).
 */
export function deriveNextTerm(
  academicYear: string,
  term: SemesterTerm
): { academicYear: string; term: SemesterTerm } {
  const idx = ORDER.indexOf(term);
  const nextTerm = ORDER[(idx + 1) % ORDER.length];

  let nextYear = academicYear;
  if (term === SemesterTerm.SUMMER && nextTerm === SemesterTerm.FIRST_SEMESTER) {
    const [start] = academicYear.split('-').map((s) => s.trim());
    const y = (parseInt(start || '0', 10) || 0) + 1;
    nextYear = `${y}-${y + 1}`;
  }

  return { academicYear: nextYear, term: nextTerm };
}

/** Builds realistic start/end Date objects for a given (academicYear, term). */
export function computeTermDates(academicYear: string, term: SemesterTerm): { startDate: Date; endDate: Date } {
  const [startYearStr] = academicYear.split('-').map((s) => s.trim());
  const cal = TERM_SCHEDULE[term];
  const baseYear = (parseInt(startYearStr || '0', 10) || 0) + cal.startOffset;
  const startDate = new Date(Date.UTC(baseYear, cal.startMonth - 1, cal.startDay));
  const endDate = new Date(Date.UTC(baseYear, cal.endMonth - 1, cal.endDay));
  return { startDate, endDate };
}

/**
 * Creates the full set of term rows for a given academic year if missing
 * (1st Sem, 2nd Sem, Summer) using the default PH calendar. Idempotent:
 * existing (academicYear, term) rows are never duplicated or altered.
 * Returns the number of terms created.
 */
export async function generateFullYear(academicYear: string): Promise<number> {
  let created = 0;
  for (const term of ORDER) {
    const exists = await prisma.academicTerm.findUnique({
      where: { academicYear_term: { academicYear, term } },
    });
    if (exists) continue;
    const { startDate, endDate } = computeTermDates(academicYear, term);
    await prisma.academicTerm.create({
      data: { academicYear, term, startDate, endDate },
    });
    created += 1;
  }
  return created;
}

interface AdvanceResult {
  advanced: boolean;
  previousTermId?: string;
  activeTermId?: string;
}

/**
 * If the active term's endDate is in the past and a successor exists, advances
 * the active term to the successor and provisions student requirements for it.
 * Does nothing when the active term is ongoing or has no successor.
 */
export async function autoAdvanceActiveTerm(): Promise<AdvanceResult> {
  const active = await prisma.academicTerm.findFirst({
    where: { isActive: true },
    orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
  });
  if (!active) return { advanced: false };

  const now = new Date();
  if (active.endDate.getTime() > now.getTime()) return { advanced: false };

  const next = deriveNextTerm(active.academicYear, active.term);
  const successor = await prisma.academicTerm.findUnique({
    where: { academicYear_term: { academicYear: next.academicYear, term: next.term } },
  });
  if (!successor) return { advanced: false };

  // Exclusive activation via array transaction (pooled-connection safe), then
  // provision student requirements for the new term as a separate step.
  await prisma.$transaction([
    prisma.academicTerm.updateMany({ data: { isActive: false } }),
    prisma.academicTerm.update({
      where: { id: successor.id },
      data: { isActive: true },
    }),
  ]);

  // Only officially enrolled students receive the new term's requirement
  // matrix. An active account is not the same as enrollment; students without
  // an enrollment decision must wait for an import or an admin late-enroll.
  const enrollments = await prisma.enrollmentRecord.findMany({
    where: {
      termId: successor.id,
      isEnrolled: true,
      approvalStatus: EnrollmentApprovalStatus.APPROVED,
      student: { isActive: true, role: UserRole.STUDENT },
    },
    select: { studentId: true, course: true },
  });
  const rows = enrollments
    .map((e) => ({ studentId: e.studentId, course: e.course || '' }))
    .filter((e) => e.course);
  if (rows.length > 0) {
    await RuleEngineService.syncStudentRequirementsBatch(rows, successor.id);
  }

  // Provision org custom requirements for enrolled students only.
  const enrolledStudentIds = rows.map((row) => row.studentId);
  const memberships = enrolledStudentIds.length === 0
    ? []
    : await prisma.orgMembership.findMany({
        where: { status: 'ACTIVE', userId: { in: enrolledStudentIds } },
        select: { userId: true, orgId: true },
      });
  if (memberships.length > 0) {
    const orgIds = Array.from(new Set(memberships.map((m) => m.orgId)));
    const orgCustomDefs = await prisma.requirementDefinition.findMany({
      where: { orgId: { in: orgIds } },
      select: { id: true, orgId: true },
    });
    if (orgCustomDefs.length > 0) {
      const defsByOrg = new Map<string, string[]>();
      for (const def of orgCustomDefs) {
        if (!def.orgId) continue;
        const list = defsByOrg.get(def.orgId) ?? [];
        list.push(def.id);
        defsByOrg.set(def.orgId, list);
      }
      const existingOrgReqs = await prisma.studentRequirement.findMany({
        where: {
          studentId: { in: memberships.map((m) => m.userId) },
          requirementId: { in: orgCustomDefs.map((d) => d.id) },
          termId: successor.id,
        },
        select: { studentId: true, requirementId: true },
      });
      const existingOrgKeys = new Set(existingOrgReqs.map((r) => `${r.studentId}:${r.requirementId}`));
      const missingOrg: Array<{
        studentId: string;
        requirementId: string;
        termId: string;
        status: 'PENDING';
      }> = [];
      for (const m of memberships) {
        const defs = defsByOrg.get(m.orgId);
        if (!defs) continue;
        for (const defId of defs) {
          const key = `${m.userId}:${defId}`;
          if (existingOrgKeys.has(key)) continue;
          missingOrg.push({
            studentId: m.userId,
            requirementId: defId,
            termId: successor.id,
            status: 'PENDING',
          });
        }
      }
      if (missingOrg.length > 0) {
        await prisma.studentRequirement.createMany({ data: missingOrg, skipDuplicates: true });
      }
    }
  }

  return { advanced: true, previousTermId: active.id, activeTermId: successor.id };
}

/**
 * Startup sync: if the active term has ended, advance to its successor.
 * Failures are logged and swallowed so the API still boots.
 */
export async function syncTermsOnStartup(): Promise<{ advanced: AdvanceResult }> {
  let advanced: AdvanceResult = { advanced: false };
  try {
    advanced = await autoAdvanceActiveTerm();
  } catch (err) {
    console.error('Term scheduler: autoAdvanceActiveTerm failed', err);
  }
  return { advanced };
}