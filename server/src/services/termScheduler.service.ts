import { prisma } from '../lib/prisma';
import { RuleEngineService } from './ruleEngine.service';
import { SemesterTerm } from '@prisma/client';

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
 * Ensures the N upcoming terms after the latest existing term exist in the DB.
 * Idempotent: existing (academicYear, term) rows are never duplicated or altered.
 */
export async function suggestTerms(count = 3): Promise<number> {
  const latest = await prisma.academicTerm.findFirst({
    orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
  });
  if (!latest) return 0;

  let cursor = { academicYear: latest.academicYear, term: latest.term };
  const missing = [];
  for (let i = 0; i < count; i++) {
    cursor = deriveNextTerm(cursor.academicYear, cursor.term);
    const exists = await prisma.academicTerm.findUnique({
      where: { academicYear_term: { academicYear: cursor.academicYear, term: cursor.term } },
    });
    if (exists) continue;
    const { startDate, endDate } = computeTermDates(cursor.academicYear, cursor.term);
    missing.push({ academicYear: cursor.academicYear, term: cursor.term, startDate, endDate });
  }

  if (missing.length === 0) return 0;
  await prisma.academicTerm.createMany({ data: missing });
  return missing.length;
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

  const activeStudents = await prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true, profile: { status: 'ACTIVE' } },
    select: { id: true, profile: { select: { course: true } } },
  });
  const rows = activeStudents
    .map((s) => ({
      studentId: s.id,
      course: s.profile?.course || '',
    }))
    .filter((s) => s.course);
  if (rows.length > 0) {
    await RuleEngineService.syncStudentRequirementsBatch(rows, successor.id);
  }

  return { advanced: true, previousTermId: active.id, activeTermId: successor.id };
}

/**
 * Startup sync: ensure upcoming terms exist, then advance if the active term
 * has ended. Failures are logged and swallowed so the API still boots.
 */
export async function syncTermsOnStartup(): Promise<{ suggested: number; advanced: AdvanceResult }> {
  let suggested = 0;
  let advanced: AdvanceResult = { advanced: false };
  try {
    suggested = await suggestTerms(3);
  } catch (err) {
    console.error('Term scheduler: suggestTerms failed', err);
  }
  try {
    advanced = await autoAdvanceActiveTerm();
  } catch (err) {
    console.error('Term scheduler: autoAdvanceActiveTerm failed', err);
  }
  return { suggested, advanced };
}