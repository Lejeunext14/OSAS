import { prisma } from '../lib/prisma';
import { UserRole, ReqStatus } from '@prisma/client';
import ExcelJS from 'exceljs';

export interface ComplianceRosterRow {
  schoolId: string;
  name: string;
  course: string | null;
  department: string;
  year: string | null;
  section: string | null;
  progressedReqs: number;
  totalReqs: number;
  overallStatus: 'Cleared' | 'In Progress' | 'Needs Attention';
}

export interface ComplianceSummary {
  totalStudents: number;
  completedCount: number;
  inProgressCount: number;
  needsAttentionCount: number;
  departmentStats: Record<string, { total: number; cleared: number }>;
  activeTerm: string;
  roster: ComplianceRosterRow[];
}

export type OverallStatus = ComplianceRosterRow['overallStatus'];

function toOverallStatus(totalReqs: number, clearedReqs: number): OverallStatus {
  if (totalReqs > 0 && clearedReqs === totalReqs) return 'Cleared';
  if (clearedReqs > 0) return 'In Progress';
  return 'Needs Attention';
}

export async function computeComplianceSummary(): Promise<ComplianceSummary> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

  const totalStudents = await prisma.user.count({ where: { role: UserRole.STUDENT } });
  const students = await prisma.user.findMany({
    where: { role: UserRole.STUDENT },
    include: {
      requirements: {
        where: activeTerm ? { termId: activeTerm.id } : undefined,
      },
      profile: true,
    },
    orderBy: [{ profile: { lastName: 'asc' } }, { loginId: 'asc' }],
  });

  let completedCount = 0;
  let inProgressCount = 0;
  let needsAttentionCount = 0;

  const departmentStats: Record<string, { total: number; cleared: number }> = {};
  const roster: ComplianceRosterRow[] = [];

  for (const st of students) {
    const dept = st.profile?.department || 'Unassigned';
    if (!departmentStats[dept]) {
      departmentStats[dept] = { total: 0, cleared: 0 };
    }
    departmentStats[dept].total += 1;

    const totalReqs = st.requirements.length;
    const clearedReqs = st.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;

    const overallStatus = toOverallStatus(totalReqs, clearedReqs);
    if (overallStatus === 'Cleared') {
      completedCount += 1;
      departmentStats[dept].cleared += 1;
    } else if (overallStatus === 'In Progress') {
      inProgressCount += 1;
    } else {
      needsAttentionCount += 1;
    }

    roster.push({
      schoolId: st.profile?.schoolId || st.loginId,
      name: `${st.profile?.firstName || ''} ${st.profile?.lastName || ''}`.trim(),
      course: st.profile?.course ?? null,
      department: dept,
      year: st.profile?.yearLevel ?? null,
      section: st.profile?.section ?? null,
      progressedReqs: clearedReqs,
      totalReqs,
      overallStatus,
    });
  }

  return {
    totalStudents,
    completedCount,
    inProgressCount,
    needsAttentionCount,
    departmentStats,
    activeTerm: activeTerm ? `${activeTerm.academicYear} ${activeTerm.term}` : 'No Active Term',
    roster,
  };
}

function toDateString(value: Date | null | undefined): string {
  return value ? new Date(value).toISOString() : '';
}

function styleHeader(ws: ExcelJS.Worksheet, columns: number): void {
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0A2351' },
  };
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  for (let col = 1; col <= columns; col += 1) {
    ws.getColumn(col).width = 24;
  }
}

export async function buildSasWorkbook(summary: ComplianceSummary): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  const summarySheet = wb.addWorksheet('Summary');
  summarySheet.addRow(['OMSC Student Clearance Report']);
  summarySheet.addRow(['Active Term', summary.activeTerm]);
  summarySheet.addRow(['Generated At', new Date().toISOString()]);
  summarySheet.addRow([]);
  summarySheet.addRow(['Metric', 'Value']);
  summarySheet.addRow(['Total Students', summary.totalStudents]);
  summarySheet.addRow(['Cleared', summary.completedCount]);
  summarySheet.addRow(['In Progress', summary.inProgressCount]);
  summarySheet.addRow(['Needs Attention', summary.needsAttentionCount]);
  summarySheet.addRow([
    'Clearance Rate',
    summary.totalStudents > 0 ? `${Math.round((summary.completedCount / summary.totalStudents) * 100)}%` : 'N/A',
  ]);
  styleHeader(summarySheet, 2);

  const deptSheet = wb.addWorksheet('Department Clearance Status');
  deptSheet.addRow(['Department', 'Total', 'Cleared', 'Clearance Rate']);
  for (const [dept, stats] of Object.entries(summary.departmentStats)) {
    deptSheet.addRow([
      dept,
      stats.total,
      stats.cleared,
      stats.total > 0 ? `${Math.round((stats.cleared / stats.total) * 100)}%` : 'N/A',
    ]);
  }
  styleHeader(deptSheet, 4);

  const rosterSheet = wb.addWorksheet('Student List');
  rosterSheet.addRow(['Student Number', 'Name', 'Academic Program', 'Department', 'Year Level', 'Section', 'Progress', 'Clearance Status']);
  for (const row of summary.roster) {
    rosterSheet.addRow([
      row.schoolId,
      row.name,
      row.course || '',
      row.department,
      row.year || '',
      row.section || '',
      row.totalReqs > 0 ? `${row.progressedReqs}/${row.totalReqs}` : '—',
      row.overallStatus,
    ]);
  }
  styleHeader(rosterSheet, 8);

  return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
}

export interface OrgChecklistWorkbookMeta {
  orgName: string;
  orgCode: string;
  activeTerm: string;
  requirementName: string;
}

export interface OrgChecklistWorkbookRow {
  schoolId: string;
  name: string;
  course: string | null;
  year: string | null;
  section: string | null;
  status: string;
  verifiedAt: Date | null;
  remarks: string | null;
}

export async function buildOrgChecklistWorkbook(
  meta: OrgChecklistWorkbookMeta,
  rows: OrgChecklistWorkbookRow[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  const sheet = wb.addWorksheet('Clearance Checklist');
  sheet.addRow([`${meta.orgName} (${meta.orgCode})`]);
  sheet.addRow(['Requirement', meta.requirementName]);
  sheet.addRow(['Active Term', meta.activeTerm]);
  sheet.addRow(['Generated At', new Date().toISOString()]);
  sheet.addRow([]);
  sheet.addRow(['Student Number', 'Name', 'Academic Program', 'Year Level', 'Section', 'Status', 'Verified At', 'Remarks']);
  for (const row of rows) {
    sheet.addRow([
      row.schoolId,
      row.name,
      row.course || '',
      row.year || '',
      row.section || '',
      row.status,
      toDateString(row.verifiedAt),
      row.remarks || '',
    ]);
  }
  styleHeader(sheet, 8);

  return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
}

export interface AnalyticsWeekPoint {
  weekStart: string;
  clearedCount: number;
  cumulative: number;
}

export interface ClearanceAnalytics {
  activeTerm: string;
  totalCleared: number;
  totalPending: number;
  clearanceRate: string;
  weekly: AnalyticsWeekPoint[];
}

function startOfWeekUtc(d: Date): string {
  const date = new Date(d);
  const day = (date.getUTCDay() + 6) % 7; // Monday = 0
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - day);
  return date.toISOString().slice(0, 10);
}

export async function computeClearanceAnalytics(): Promise<ClearanceAnalytics | null> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  if (!activeTerm) return null;

  const cleared = await prisma.studentRequirement.findMany({
    where: { termId: activeTerm.id, status: ReqStatus.CLEARED, verifiedAt: { not: null } },
    select: { verifiedAt: true },
  });
  const totalCleared = cleared.length;
  const totalPending = await prisma.studentRequirement.count({
    where: { termId: activeTerm.id, status: ReqStatus.PENDING },
  });

  const buckets = new Map<string, number>();
  for (const row of cleared) {
    if (!row.verifiedAt) continue;
    const weekStart = startOfWeekUtc(row.verifiedAt);
    buckets.set(weekStart, (buckets.get(weekStart) || 0) + 1);
  }

  const weekly: AnalyticsWeekPoint[] = [...buckets.entries()]
    .map(([weekStart, clearedCount]) => ({ weekStart, clearedCount, cumulative: 0 }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));

  let cumulative = 0;
  for (const point of weekly) {
    cumulative += point.clearedCount;
    point.cumulative = cumulative;
  }

  const total = totalCleared + totalPending;
  return {
    activeTerm: `${activeTerm.academicYear} ${activeTerm.term}`,
    totalCleared,
    totalPending,
    clearanceRate: total > 0 ? `${Math.round((totalCleared / total) * 100)}%` : 'N/A',
    weekly,
  };
}
