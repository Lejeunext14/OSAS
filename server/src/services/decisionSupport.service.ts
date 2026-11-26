import { prisma } from '../lib/prisma.js';
import { GoodMoralStatus, ReqStatus, UserRole, ViolationSeverity } from '@prisma/client';
import { RuleEngineService } from './ruleEngine.service.js';

export interface ViolationDistributionRow {
  key: string;
  count: number;
}

export interface ViolationAnalytics {
  total: number;
  bySeverity: ViolationDistributionRow[];
  byDepartment: ViolationDistributionRow[];
  byYearLevel: ViolationDistributionRow[];
}

export interface GoodMoralAnalytics {
  totalStudents: number;
  eligible: number;
  requiresInterview: number;
  inSettlement: number;
  disqualified: number;
  autoPassRate: number;
}

export interface TurnaroundDetailRow {
  category: string;
  count: number;
  avgHours: number;
  avgDays: number;
}

export interface TurnaroundAnalytics {
  totalVerified: number;
  avgHours: number;
  avgDays: number;
  fastestCategory: string | null;
  slowestCategory: string | null;
  byCategory: TurnaroundDetailRow[];
}

export interface DecisionSupportData {
  activeTerm: { id: string; label: string } | null;
  violations: ViolationAnalytics;
  goodMoral: GoodMoralAnalytics;
  turnaround: TurnaroundAnalytics;
}

function hoursBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / (1000 * 60 * 60);
}

function pct(numerator: number, denominator: number): number {
  return denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : 0;
}

export async function computeDecisionSupport(): Promise<DecisionSupportData> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

  // ---------------------------------------------------------------------------
  // Violations: severity distribution + departmental/year-level heatmap
  // ---------------------------------------------------------------------------
  const severities = Object.values(ViolationSeverity);

  const severityRows = await prisma.studentViolation.groupBy({
    by: ['severity'],
    _count: { _all: true },
    orderBy: { severity: 'asc' },
  });

  const bySeverity: ViolationDistributionRow[] = severities.map((s) => {
    const row = severityRows.find((r) => r.severity === s);
    return { key: s, count: row?._count._all ?? 0 };
  });

  const totalViolations = bySeverity.reduce((acc, r) => acc + r.count, 0);

  const violationsWithProfiles = await prisma.studentViolation.findMany({
    select: { student: { select: { profile: { select: { department: true, course: true, yearLevel: true } } } } },
  });

  const byDepartmentMap = new Map<string, number>();
  const byYearLevelMap = new Map<string, number>();
  for (const v of violationsWithProfiles) {
    const p = v.student.profile;
    const dept = p?.department ?? p?.course ?? 'Unknown';
    const year = p?.yearLevel ?? 'Unknown';
    byDepartmentMap.set(dept, (byDepartmentMap.get(dept) ?? 0) + 1);
    byYearLevelMap.set(year, (byYearLevelMap.get(year) ?? 0) + 1);
  }

  const byDepartment = [...byDepartmentMap.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
  const byYearLevel = [...byYearLevelMap.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);

  // ---------------------------------------------------------------------------
  // Good Moral: re-run the rule engine across every student
  // ---------------------------------------------------------------------------
  const students = await prisma.user.findMany({
    where: { role: UserRole.STUDENT, isActive: true },
    select: { id: true },
  });

  let eligible = 0;
  let requiresInterview = 0;
  let inSettlement = 0;
  let disqualified = 0;
  for (const st of students) {
    const evalRes = await RuleEngineService.evaluateGoodMoralEligibility(st.id);
    switch (evalRes.status) {
      case GoodMoralStatus.ELIGIBLE:
        eligible += 1;
        break;
      case GoodMoralStatus.REQUIRES_INTERVIEW:
        requiresInterview += 1;
        break;
      case GoodMoralStatus.IN_SETTLEMENT:
        inSettlement += 1;
        break;
      case GoodMoralStatus.DISQUALIFIED:
        disqualified += 1;
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Turnaround: how long cleared requirements took to be verified
  // ---------------------------------------------------------------------------
  const clearedRequirements = await prisma.studentRequirement.findMany({
    where: { status: ReqStatus.CLEARED, verifiedAt: { not: null } },
    select: {
      createdAt: true,
      verifiedAt: true,
      requirement: { select: { category: true } },
    },
  });

  const validRows = clearedRequirements.filter(
    (r) => r.verifiedAt && hoursBetween(r.createdAt, r.verifiedAt) >= 0
  );

  const avgHours =
    validRows.length > 0
      ? Math.round((validRows.reduce((acc, r) => acc + hoursBetween(r.createdAt, r.verifiedAt!), 0) / validRows.length) * 10) / 10
      : 0;
  const avgDays = avgHours > 0 ? Math.round(avgHours / 24 * 10) / 10 : 0;

  const byCategoryMap = new Map<string, { count: number; totalHours: number }>();
  for (const r of validRows) {
    const cat = r.requirement.category || 'Uncategorized';
    const cur = byCategoryMap.get(cat) ?? { count: 0, totalHours: 0 };
    cur.count += 1;
    cur.totalHours += hoursBetween(r.createdAt, r.verifiedAt!);
    byCategoryMap.set(cat, cur);
  }
  const byCategory: TurnaroundDetailRow[] = [...byCategoryMap.entries()]
    .map(([category, v]) => ({
      category,
      count: v.count,
      avgHours: Math.round((v.totalHours / v.count) * 10) / 10,
      avgDays: Math.round((v.totalHours / v.count / 24) * 10) / 10,
    }))
    .sort((a, b) => b.avgHours - a.avgHours);

  const fastestCategory = byCategory.length > 0 ? byCategory[byCategory.length - 1].category : null;
  const slowestCategory = byCategory.length > 0 ? byCategory[0].category : null;

  return {
    activeTerm: activeTerm
      ? { id: activeTerm.id, label: `${activeTerm.academicYear} ${activeTerm.term.replace(/_/g, ' ')}` }
      : null,
    violations: {
      total: totalViolations,
      bySeverity,
      byDepartment,
      byYearLevel,
    },
    goodMoral: {
      totalStudents: students.length,
      eligible,
      requiresInterview,
      inSettlement,
      disqualified,
      autoPassRate: pct(eligible, students.length),
    },
    turnaround: {
      totalVerified: validRows.length,
      avgHours,
      avgDays,
      fastestCategory,
      slowestCategory,
      byCategory,
    },
  };
}