import { prisma } from '../lib/prisma.js';
import { UserRole, ReqStatus, EnrollmentApprovalStatus } from '@prisma/client';
import ExcelJS from 'exceljs';
import { resolveTermRoster, type TermRosterSource } from './termRoster.service.js';
import { RuleEngineService } from './ruleEngine.service.js';

export interface ComplianceRosterRow {
  id: string;
  schoolId: string;
  name: string;
  course: string | null;
  department: string;
  year: string | null;
  section: string | null;
  progressedReqs: number;
  totalReqs: number;
  overallStatus: 'Cleared' | 'Partially Cleared' | 'Not Cleared';
}

export type ComplianceSummaryScope = 'TERM' | 'ALL_TERMS' | 'NO_TERM';

export interface ComplianceSummaryTerm {
  id: string;
  academicYear: string;
  term: string;
  isActive: boolean;
}

export interface ComplianceSummary {
  totalStudents: number;
  completedCount: number;
  inProgressCount: number;
  needsAttentionCount: number;
  graduatedCount: number;
  pendingIdValidationCount: number;
  programStats: Record<string, { total: number; cleared: number }>;
  activeTerm: string;
  /** The term the counts are scoped to; null for all-terms or no active term. */
  term: ComplianceSummaryTerm | null;
  termLabel: string;
  scope: ComplianceSummaryScope;
  rosterSource: TermRosterSource | 'ALL_STUDENTS';
  roster: ComplianceRosterRow[];
}

export interface ComplianceSummaryOptions {
  /** Defaults to the active term when omitted. */
  termId?: string;
  /** Count every term's requirement rows instead of one term. */
  allTerms?: boolean;
}

export type OverallStatus = ComplianceRosterRow['overallStatus'];

function toOverallStatus(
  totalReqs: number,
  clearedReqs: number,
  blockingViolations: number,
  blockingOfficeHolds: number
): OverallStatus {
  if (blockingViolations > 0 || blockingOfficeHolds > 0) return 'Not Cleared';
  if (totalReqs > 0 && clearedReqs === totalReqs) return 'Cleared';
  if (clearedReqs > 0) return 'Partially Cleared';
  return 'Not Cleared';
}

export async function computeComplianceSummary(options: ComplianceSummaryOptions = {}): Promise<ComplianceSummary> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

  let term = options.allTerms ? null : activeTerm;
  if (!options.allTerms && options.termId) {
    term = await prisma.academicTerm.findUnique({ where: { id: options.termId } });
    if (!term) throw new Error('TERM_NOT_FOUND');
  }

  // Population is the term roster (EnrollmentRecord first, requirement rows as
  // the labeled legacy fallback). Without a term, every student is included.
  const termRoster = term ? await resolveTermRoster(term.id) : null;
  const students = await prisma.user.findMany({
    where: {
      role: UserRole.STUDENT,
      // Newly self-registered accounts stay inactive until SAS verifies their
      // physical ID, so they must not appear in official student totals.
      isActive: true,
      ...(termRoster ? { id: { in: termRoster.studentIds } } : {}),
    },
    include: {
      requirements: {
        where: term ? { termId: term.id } : undefined,
      },
      profile: true,
    },
    orderBy: [{ profile: { lastName: 'asc' } }, { loginId: 'asc' }],
  });
  const studentIds = students.map((st) => st.id);
  const [activeViolationCounts, activeOfficeHolds] = await Promise.all([
    RuleEngineService.countActiveViolations(studentIds),
    RuleEngineService.getActiveOfficeHolds(studentIds, term?.id),
  ]);
  const totalStudents = students.length;
  const pendingIdValidationCount = term
    ? await prisma.enrollmentRecord.count({
        where: { termId: term.id, approvalStatus: EnrollmentApprovalStatus.PENDING_ID_VALIDATION },
      })
    : options.allTerms
      ? await prisma.enrollmentRecord.count({
          where: { approvalStatus: EnrollmentApprovalStatus.PENDING_ID_VALIDATION },
        })
      : 0;

  let completedCount = 0;
  let inProgressCount = 0;
  let needsAttentionCount = 0;
  let graduatedCount = 0;

  const programStats: Record<string, { total: number; cleared: number }> = {};
  const roster: ComplianceRosterRow[] = [];

  for (const st of students) {
    if (st.profile?.status === 'GRADUATED') graduatedCount += 1;
    const program = st.profile?.course || 'Unassigned';
    if (!programStats[program]) {
      programStats[program] = { total: 0, cleared: 0 };
    }
    programStats[program].total += 1;

    const holds = activeOfficeHolds.get(st.id) ?? [];
    const clearance = RuleEngineService.summarizeClearance(
      st.requirements,
      activeViolationCounts.get(st.id) ?? 0,
      holds.length,
      holds
    );
    const totalReqs = clearance.totalRequirements;
    const clearedReqs = clearance.clearedRequirements;

    const overallStatus = toOverallStatus(
      totalReqs,
      clearedReqs,
      clearance.blockingViolationCount,
      clearance.blockingOfficeHoldCount
    );
    if (overallStatus === 'Cleared') {
      completedCount += 1;
      programStats[program].cleared += 1;
    } else if (overallStatus === 'Partially Cleared') {
      inProgressCount += 1;
    } else {
      needsAttentionCount += 1;
    }

    roster.push({
      id: st.id,
      schoolId: st.profile?.schoolId || st.loginId,
      name: `${st.profile?.firstName || ''} ${st.profile?.lastName || ''}`.trim(),
      course: st.profile?.course ?? null,
      department: st.profile?.department ?? '',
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
    graduatedCount,
    pendingIdValidationCount,
    programStats,
    activeTerm: activeTerm ? `${activeTerm.academicYear} ${activeTerm.term}` : 'No Active Term',
    term: term
      ? {
          id: term.id,
          academicYear: term.academicYear,
          term: term.term,
          isActive: term.isActive,
        }
      : null,
    termLabel: term
      ? `${term.academicYear} ${term.term}`
      : options.allTerms
        ? 'All semesters'
        : 'No active term',
    scope: term ? 'TERM' : options.allTerms ? 'ALL_TERMS' : 'NO_TERM',
    rosterSource: termRoster ? termRoster.source : 'ALL_STUDENTS',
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
  summarySheet.addRow(['OMSU Student Clearance Report']);
  summarySheet.addRow(['Active Term', summary.activeTerm]);
  summarySheet.addRow(['Generated At', new Date().toISOString()]);
  summarySheet.addRow([]);
  summarySheet.addRow(['Metric', 'Value']);
  summarySheet.addRow(['Total Students', summary.totalStudents]);
  summarySheet.addRow(['Cleared', summary.completedCount]);
  summarySheet.addRow(['Partially Cleared', summary.inProgressCount]);
  summarySheet.addRow(['Not Cleared', summary.needsAttentionCount]);
  summarySheet.addRow(['Pending Semester ID Validation', summary.pendingIdValidationCount]);
  summarySheet.addRow([
    'Clearance Rate',
    summary.totalStudents > 0 ? `${Math.round((summary.completedCount / summary.totalStudents) * 100)}%` : 'N/A',
  ]);
  styleHeader(summarySheet, 2);

  const programSheet = wb.addWorksheet('Program Clearance Status');
  programSheet.addRow(['Program', 'Total', 'Cleared', 'Clearance Rate']);
  for (const [program, stats] of Object.entries(summary.programStats)) {
    programSheet.addRow([
      program,
      stats.total,
      stats.cleared,
      stats.total > 0 ? `${Math.round((stats.cleared / stats.total) * 100)}%` : 'N/A',
    ]);
  }
  styleHeader(programSheet, 4);

  const rosterSheet = wb.addWorksheet('Student List');
  rosterSheet.addRow(['Student Number', 'Name', 'Academic Program', 'College', 'Year Level', 'Section', 'Progress', 'Clearance Status']);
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

/**
 * Builds the full report workbook: the original SAS clearance workbook
 * (Summary, Program Clearance Status, Student List) plus every grand-table
 * ledger (Type B) and each imported file's row contents (Type A).
 */
export async function buildFullReportWorkbook(
  ledgers: ReportLedgers,
  importBatches: ImportBatchDetail[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  const summarySheet = wb.addWorksheet('Summary');
  summarySheet.addRow(['OMSU Student Clearance Report']);
  summarySheet.addRow(['Active Term', ledgers.activeTerm]);
  summarySheet.addRow(['Generated At', new Date().toISOString()]);
  summarySheet.addRow([]);
  summarySheet.addRow(['Metric', 'Value']);
  summarySheet.addRow(['Total Students', ledgers.students.length]);
  summarySheet.addRow(['Cleared', ledgers.roster.filter((r) => r.overallStatus === 'Cleared').length]);
  summarySheet.addRow(['Partially Cleared', ledgers.roster.filter((r) => r.overallStatus === 'Partially Cleared').length]);
  summarySheet.addRow(['Not Cleared', ledgers.roster.filter((r) => r.overallStatus === 'Not Cleared').length]);
  summarySheet.addRow([
    'Clearance Rate',
    ledgers.students.length > 0
      ? `${Math.round((ledgers.roster.filter((r) => r.overallStatus === 'Cleared').length / ledgers.students.length) * 100)}%`
      : 'N/A',
  ]);
  styleHeader(summarySheet, 2);

  const programStats = new Map<string, { total: number; cleared: number }>();
  for (const r of ledgers.roster) {
    const program = r.course || 'Unassigned';
    const cur = programStats.get(program) || { total: 0, cleared: 0 };
    cur.total += 1;
    if (r.overallStatus === 'Cleared') cur.cleared += 1;
    programStats.set(program, cur);
  }

  const programSheet = wb.addWorksheet('Program Clearance Status');
  programSheet.addRow(['Program', 'Total', 'Cleared', 'Clearance Rate']);
  for (const [program, stats] of programStats) {
    programSheet.addRow([
      program,
      stats.total,
      stats.cleared,
      stats.total > 0 ? `${Math.round((stats.cleared / stats.total) * 100)}%` : 'N/A',
    ]);
  }
  styleHeader(programSheet, 4);

  const rosterSheet = wb.addWorksheet('Student List');
  rosterSheet.addRow(['Student Number', 'Name', 'Academic Program', 'College', 'Year Level', 'Section', 'Progress', 'Clearance Status']);
  for (const row of ledgers.roster) {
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

  const usedSheetNames = new Set(wb.worksheets.map((sheet) => sheet.name.toLowerCase()));
  const addSheet = (
    name: string,
    headers: string[],
    rows: (string | number)[][]
  ): void => {
    // Excel sheet names are unique and capped at 31 characters. Import batches
    // can share a filename (re-uploads are common), so suffix duplicates.
    const baseName = name.slice(0, 31);
    let sheetName = baseName;
    let suffix = 2;
    while (usedSheetNames.has(sheetName.toLowerCase())) {
      const suffixText = ` (${suffix++})`;
      sheetName = `${baseName.slice(0, 31 - suffixText.length)}${suffixText}`;
    }
    usedSheetNames.add(sheetName.toLowerCase());

    const sheet = wb.addWorksheet(sheetName);
    sheet.addRow(headers);
    for (const row of rows) sheet.addRow(row);
    styleHeader(sheet, headers.length);
  };

  addSheet(
    'Student Records',
    ['Student Number', 'Name', 'Course', 'Year Level', 'Section', 'Department', 'Campus', 'Status'],
    ledgers.students.map((s) => [
      s.schoolId, s.name, s.course || '', s.yearLevel || '', s.section || '',
      s.department || '', s.campus || '', s.status,
    ])
  );

  addSheet(
    'Organization Members',
    ['Student Number', 'Student Name', 'Organization', 'Position', 'Joined At', 'Status'],
    ledgers.memberships.map((m) => [
      m.schoolId, m.studentName, m.org, m.position, toDateString(m.joinedAt ? new Date(m.joinedAt) : null), m.status,
    ])
  );

  addSheet(
    'Violation Records',
    ['Case Number', 'Student Number', 'Student Name', 'Offense', 'Severity', 'Status', 'Incident Date', 'Description'],
    ledgers.violations.map((v) => [
      v.caseNumber, v.schoolId, v.studentName, v.offenseTitle, v.severity, v.status,
      toDateString(v.incidentDate ? new Date(v.incidentDate) : null), v.description,
    ])
  );

  addSheet(
    'Submitted Documents',
    ['Student Number', 'Student Name', 'Requirement', 'Filename', 'Submitted At', 'Status'],
    ledgers.docSubmissions.map((d) => [
      d.schoolId, d.studentName, d.type, d.filename, toDateString(d.date ? new Date(d.date) : null), d.status,
    ])
  );

  addSheet(
    'Clearance Status',
    ['Student Number', 'Student Name', 'Requirement', 'Status', 'Verified By', 'Verified At'],
    ledgers.clearances.map((c) => [
      c.schoolId, c.studentName, c.requirement, c.status, c.verifiedBy || '',
      toDateString(c.verifiedAt ? new Date(c.verifiedAt) : null),
    ])
  );

  if (importBatches.length > 0) {
    for (const batch of importBatches) {
      const sheetName = batch.fileName.replace(/[\\/?*[\]]/g, '_').slice(0, 20) || 'Import';
      addSheet(
        sheetName,
        ['Row', 'Student Number', 'First Name', 'Last Name', 'Course', 'Year Level', 'Section', 'Department', 'Campus', 'Action'],
        batch.rows.map((r) => [
          r.rowNumber, r.schoolId, r.firstName, r.lastName, r.course, r.yearLevel,
          r.section, r.department, r.campus, r.action,
        ])
      );
    }
  }

  return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
}

/**
 * Builds a standalone XLSX workbook for a single import batch — a snapshot of
 * the batch's rows so it can be archived/downloaded as a document.
 */
export async function buildImportBatchWorkbook(batch: {
  fileName: string;
  term: string;
  rows: ImportBatchRow[];
  createdCount: number;
  updatedCount: number;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  const metaSheet = wb.addWorksheet('Import Summary');
  metaSheet.addRow(['OMSU Data Import']);
  metaSheet.addRow(['File Name', batch.fileName]);
  metaSheet.addRow(['Term', batch.term]);
  metaSheet.addRow(['Imported At', new Date().toISOString()]);
  metaSheet.addRow([]);
  metaSheet.addRow(['Rows Created', batch.createdCount]);
  metaSheet.addRow(['Rows Updated', batch.updatedCount]);
  styleHeader(metaSheet, 2);

  const dataSheet = wb.addWorksheet('Imported Rows');
  dataSheet.addRow(['Row', 'Student Number', 'First Name', 'Last Name', 'Course', 'Year Level', 'Section', 'Department', 'Campus', 'Action']);
  for (const r of batch.rows) {
    dataSheet.addRow([
      r.rowNumber, r.schoolId, r.firstName, r.lastName, r.course, r.yearLevel,
      r.section, r.department, r.campus, r.action,
    ]);
  }
  styleHeader(dataSheet, 10);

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

export interface ProgramAnalyticsItem {
  program: string;
  totalStudents: number;
  clearedStudents: number;
  inProgressStudents: number;
  notClearedStudents: number;
  clearanceRate: string;
  percentage: number;
  totalRequirements: number;
  clearedRequirements: number;
}

export interface YearLevelAnalyticsItem {
  yearLevel: string;
  totalStudents: number;
  clearedStudents: number;
  inProgressStudents: number;
  notClearedStudents: number;
  clearanceRate: string;
  percentage: number;
  totalRequirements: number;
  clearedRequirements: number;
}

export interface OrganizationAnalyticsItem {
  orgId: string;
  orgCode: string;
  orgName: string;
  totalStudents: number;
  clearedStudents: number;
  inProgressStudents: number;
  notClearedStudents: number;
  clearanceRate: string;
  percentage: number;
  /** 1-based position when ranked by clearance rate. */
  rank: number;
}

export interface SimpleAnalyticsExplanation {
  headline: string;
  statusDescription: string;
  topProgram: string;
  lowestProgram: string;
  topYearLevel: string;
  needsAttentionYearLevel: string;
  actionRecommendations: string[];
}

export interface ClearanceAnalytics {
  activeTerm: string;
  totalCleared: number;
  totalPending: number;
  clearanceRate: string;
  weekly: AnalyticsWeekPoint[];
  totalStudents: number;
  fullyClearedStudents: number;
  inProgressStudents: number;
  notClearedStudents: number;
  studentClearanceRate: string;
  rosterSource: TermRosterSource | 'ALL_STUDENTS';
  byProgram: ProgramAnalyticsItem[];
  byYearLevel: YearLevelAnalyticsItem[];
  byOrganization: OrganizationAnalyticsItem[];
  simpleExplanation: SimpleAnalyticsExplanation;
}

export interface SimpleExplanationInput {
  totalStudents: number;
  fullyClearedStudents: number;
  inProgressStudents: number;
  notClearedStudents: number;
  overallStudentPct: number;
  topProgram: ProgramAnalyticsItem | null;
  lowestProgram: ProgramAnalyticsItem | null;
  topYear: YearLevelAnalyticsItem | null;
  lowestYear: YearLevelAnalyticsItem | null;
}

/**
 * Writes the executive briefing in plain language. Kept pure so the wording for
 * the empty / partial / fully-cleared cases can be unit tested without a DB.
 */
export function buildSimpleExplanation({
  totalStudents,
  fullyClearedStudents,
  inProgressStudents,
  notClearedStudents,
  overallStudentPct,
  topProgram,
  lowestProgram,
  topYear,
  lowestYear,
}: SimpleExplanationInput): SimpleAnalyticsExplanation {
  // Readable counts: "1 student" / "18 students" without hand-written ternaries.
  const countStudents = (count: number) => `${count} ${count === 1 ? 'student' : 'students'}`;

  const headline = totalStudents === 0
    ? 'No students are enrolled for this term yet.'
    : fullyClearedStudents === 0
      ? `Clearance is just starting: ${countStudents(totalStudents)} ${totalStudents === 1 ? 'has' : 'have'} not finished any requirement yet.`
      : fullyClearedStudents === totalStudents
        ? `Clearance is complete: all ${countStudents(totalStudents)} have finished every requirement this semester.`
        : `${fullyClearedStudents} of ${countStudents(totalStudents)} (${overallStudentPct}%) ${fullyClearedStudents === 1 ? 'has' : 'have'} finished every clearance requirement.`;

  const statusDescription = totalStudents === 0
    ? 'Once students are enrolled, this briefing will summarize how far along their clearance is.'
    : notClearedStudents === 0 && inProgressStudents === 0
      ? 'Nothing is pending — every student on this roster is fully cleared.'
      : notClearedStudents === 0
        ? `${countStudents(inProgressStudents)} ${inProgressStudents === 1 ? 'is' : 'are'} partway through: some requirements are verified and the rest are awaiting review. No one is starting from zero.`
        : inProgressStudents === 0
          ? fullyClearedStudents === 0
            ? `Nothing has been submitted yet — all ${countStudents(notClearedStudents)} still ${notClearedStudents === 1 ? 'has' : 'have'} every requirement to complete.`
            : `No one is partway through — the remaining ${countStudents(notClearedStudents)} ${notClearedStudents === 1 ? 'has' : 'have'} not submitted anything yet.`
          : `${countStudents(inProgressStudents)} ${inProgressStudents === 1 ? 'is' : 'are'} partway through with some requirements verified, and ${countStudents(notClearedStudents)} ${notClearedStudents === 1 ? 'has' : 'have'} not submitted anything yet.`;

  const topProgramText = !topProgram
    ? 'No program data available.'
    : topProgram.percentage === 0
      ? `No program has cleared a student yet; ${topProgram.program} has the largest group to work through (${countStudents(topProgram.totalStudents)}).`
      : `${topProgram.program} leads with ${topProgram.clearanceRate} of its students fully cleared (${topProgram.clearedStudents} of ${topProgram.totalStudents}).`;

  const lowestProgramPending = lowestProgram ? lowestProgram.notClearedStudents + lowestProgram.inProgressStudents : 0;
  const lowestProgramText = lowestProgram && lowestProgram.percentage < 100
    ? `${lowestProgram.program} has the most work left: ${lowestProgram.clearanceRate} cleared, with ${countStudents(lowestProgramPending)} still to finish.`
    : 'All programs have completed clearances.';

  const topYearText = !topYear
    ? 'No year level data available.'
    : topYear.percentage === 0
      ? `No year level has a cleared student yet; ${topYear.yearLevel} has the largest group to work through (${countStudents(topYear.totalStudents)}).`
      : `${topYear.yearLevel} is furthest along at ${topYear.clearanceRate} cleared (${topYear.clearedStudents} of ${topYear.totalStudents} students).`;

  const lowestYearPending = lowestYear ? lowestYear.notClearedStudents + lowestYear.inProgressStudents : 0;
  const needsAttentionYearText = lowestYear && lowestYear.percentage < 100
    ? `${lowestYear.yearLevel} needs the most follow-up — ${countStudents(lowestYearPending)} still ${lowestYearPending === 1 ? 'has' : 'have'} requirements to complete.`
    : 'All year levels are fully cleared.';

  const actionRecommendations: string[] = [];
  if (notClearedStudents > 0) {
    actionRecommendations.push(`Send a reminder to the ${countStudents(notClearedStudents)} who ${notClearedStudents === 1 ? 'has' : 'have'} not submitted any clearance document yet.`);
  }
  if (lowestProgram && lowestProgram.percentage < 80) {
    actionRecommendations.push(`Work with ${lowestProgram.program} leadership to clear the remaining sign-offs.`);
  }
  if (lowestYear && lowestYearPending > 0) {
    actionRecommendations.push(`Hold a clearance help desk for ${lowestYear.yearLevel} students.`);
  }
  if (actionRecommendations.length === 0) {
    actionRecommendations.push('Everyone is on track — keep the regular monitoring schedule.');
  }

  return {
    headline,
    statusDescription,
    topProgram: topProgramText,
    lowestProgram: lowestProgramText,
    topYearLevel: topYearText,
    needsAttentionYearLevel: needsAttentionYearText,
    actionRecommendations,
  };
}

const TERM_DISPLAY_NAMES: Record<string, string> = {
  FIRST_SEMESTER: '1st Semester',
  SECOND_SEMESTER: '2nd Semester',
  SUMMER: 'Summer',
};

/** Turns the stored enum value (e.g. SECOND_SEMESTER) into briefing-friendly text. */
function formatTermName(term: string): string {
  return TERM_DISPLAY_NAMES[term] ?? term;
}

function startOfWeekUtc(d: Date): string {
  const date = new Date(d);
  const day = (date.getUTCDay() + 6) % 7; // Monday = 0
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - day);
  return date.toISOString().slice(0, 10);
}

export interface ClearanceAnalyticsOptions {
  /** Defaults to the active term when omitted. */
  termId?: string;
  /** Aggregate every term instead of one term. */
  allTerms?: boolean;
}

export async function computeClearanceAnalytics(options: ClearanceAnalyticsOptions = {}): Promise<ClearanceAnalytics | null> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  let term = options.allTerms ? null : activeTerm;
  if (!options.allTerms && options.termId) {
    term = await prisma.academicTerm.findUnique({ where: { id: options.termId } });
    if (!term) throw new Error('TERM_NOT_FOUND');
  }
  if (!term && !options.allTerms) return null;

  const termFilter = term ? { termId: term.id } : {};

  const cleared = await prisma.studentRequirement.findMany({
    where: { ...termFilter, status: ReqStatus.CLEARED, verifiedAt: { not: null } },
    select: { verifiedAt: true },
  });
  const totalCleared = cleared.length;
  const totalPending = await prisma.studentRequirement.count({
    where: { ...termFilter, status: ReqStatus.PENDING },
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

  // Student-level breakdown by Department and Year Level.
  const termRoster = term ? await resolveTermRoster(term.id) : null;
  const students = await prisma.user.findMany({
    where: {
      role: UserRole.STUDENT,
      isActive: true,
      ...(termRoster ? { id: { in: termRoster.studentIds } } : {}),
    },
    include: {
      profile: true,
      requirements: {
        where: term ? { termId: term.id } : undefined,
      },
    },
  });

  const studentIds = students.map((st) => st.id);
  const [activeViolationCounts, activeOfficeHolds] = await Promise.all([
    RuleEngineService.countActiveViolations(studentIds),
    RuleEngineService.getActiveOfficeHolds(studentIds, term?.id),
  ]);

  let fullyClearedStudents = 0;
  let inProgressStudents = 0;
  let notClearedStudents = 0;

  interface ProgramBucket {
    program: string;
    totalStudents: number;
    clearedStudents: number;
    inProgressStudents: number;
    notClearedStudents: number;
    totalRequirements: number;
    clearedRequirements: number;
  }
  const programMap = new Map<string, ProgramBucket>();

  interface YearBucket {
    yearLevel: string;
    totalStudents: number;
    clearedStudents: number;
    inProgressStudents: number;
    notClearedStudents: number;
    totalRequirements: number;
    clearedRequirements: number;
  }
  const yearMap = new Map<string, YearBucket>();
  const studentStatus = new Map<string, { cleared: boolean; inProgress: boolean }>();

  for (const st of students) {
    const program = (st.profile?.course || '').trim() || 'Unassigned';
    const year = st.profile?.yearLevel || 'Unspecified';
    const holds = activeOfficeHolds.get(st.id) ?? [];
    const clearance = RuleEngineService.summarizeClearance(
      st.requirements,
      activeViolationCounts.get(st.id) ?? 0,
      holds.length,
      holds
    );
    const totalReqs = clearance.totalRequirements;
    const clearedReqs = clearance.clearedRequirements;

    let isCleared = false;
    let isInProgress = false;
    if (clearance.isFullyCleared) {
      fullyClearedStudents++;
      isCleared = true;
    } else if (clearance.blockingViolationCount === 0 && clearance.blockingOfficeHoldCount === 0 && clearedReqs > 0) {
      inProgressStudents++;
      isInProgress = true;
    } else {
      notClearedStudents++;
    }
    studentStatus.set(st.id, { cleared: isCleared, inProgress: isInProgress });

    // Program bucket
    if (!programMap.has(program)) {
      programMap.set(program, {
        program,
        totalStudents: 0,
        clearedStudents: 0,
        inProgressStudents: 0,
        notClearedStudents: 0,
        totalRequirements: 0,
        clearedRequirements: 0,
      });
    }
    const pBucket = programMap.get(program)!;
    pBucket.totalStudents++;
    pBucket.totalRequirements += totalReqs;
    pBucket.clearedRequirements += clearedReqs;
    if (isCleared) pBucket.clearedStudents++;
    else if (isInProgress) pBucket.inProgressStudents++;
    else pBucket.notClearedStudents++;

    // Year bucket
    if (!yearMap.has(year)) {
      yearMap.set(year, {
        yearLevel: year,
        totalStudents: 0,
        clearedStudents: 0,
        inProgressStudents: 0,
        notClearedStudents: 0,
        totalRequirements: 0,
        clearedRequirements: 0,
      });
    }
    const yBucket = yearMap.get(year)!;
    yBucket.totalStudents++;
    yBucket.totalRequirements += totalReqs;
    yBucket.clearedRequirements += clearedReqs;
    if (isCleared) yBucket.clearedStudents++;
    else if (isInProgress) yBucket.inProgressStudents++;
    else yBucket.notClearedStudents++;
  }

  const byProgram: ProgramAnalyticsItem[] = [...programMap.values()]
    .map((d) => {
      const pct = d.totalStudents > 0 ? Math.round((d.clearedStudents / d.totalStudents) * 100) : 0;
      return {
        ...d,
        clearanceRate: `${pct}%`,
        percentage: pct,
      };
    })
    .sort((a, b) => b.percentage - a.percentage || b.totalStudents - a.totalStudents);

  const YEAR_ORDER: Record<string, number> = {
    '1st Year': 1,
    '2nd Year': 2,
    '3rd Year': 3,
    '4th Year': 4,
  };

  const byYearLevel: YearLevelAnalyticsItem[] = [...yearMap.values()]
    .map((y) => {
      const pct = y.totalStudents > 0 ? Math.round((y.clearedStudents / y.totalStudents) * 100) : 0;
      return {
        ...y,
        clearanceRate: `${pct}%`,
        percentage: pct,
      };
    })
    .sort((a, b) => {
      const orderA = YEAR_ORDER[a.yearLevel] ?? 99;
      const orderB = YEAR_ORDER[b.yearLevel] ?? 99;
      return orderA - orderB;
    });

  // Per-organization comparison for the same term roster. An organization's
  // scope mirrors the org dashboard: students in its target course plus active
  // members outside that course. Orgs with no students in scope are omitted.
  const [organizations, memberships] = await Promise.all([
    prisma.organization.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, orgCode: true, orgName: true, targetCourse: true },
      orderBy: { orgCode: 'asc' },
    }),
    students.length === 0
      ? Promise.resolve([])
      : prisma.orgMembership.findMany({
          where: { status: 'ACTIVE', userId: { in: students.map((st) => st.id) } },
          select: { orgId: true, userId: true },
        }),
  ]);

  const membersByOrg = new Map<string, Set<string>>();
  for (const membership of memberships) {
    const set = membersByOrg.get(membership.orgId) ?? new Set<string>();
    set.add(membership.userId);
    membersByOrg.set(membership.orgId, set);
  }

  const byOrganization: OrganizationAnalyticsItem[] = organizations
    .map((org) => {
      const memberIds = membersByOrg.get(org.id) ?? new Set<string>();
      let totalStudents = 0;
      let clearedStudents = 0;
      let inProgressStudents = 0;
      let notClearedStudents = 0;

      for (const st of students) {
        const inScope = memberIds.has(st.id) || (org.targetCourse ? st.profile?.course === org.targetCourse : true);
        if (!inScope) continue;
        const status = studentStatus.get(st.id);
        if (!status) continue;

        totalStudents += 1;
        if (status.cleared) clearedStudents += 1;
        else if (status.inProgress) inProgressStudents += 1;
        else notClearedStudents += 1;
      }

      const pct = totalStudents > 0 ? Math.round((clearedStudents / totalStudents) * 100) : 0;
      return {
        orgId: org.id,
        orgCode: org.orgCode,
        orgName: org.orgName,
        totalStudents,
        clearedStudents,
        inProgressStudents,
        notClearedStudents,
        clearanceRate: `${pct}%`,
        percentage: pct,
        rank: 0,
      };
    })
    .filter((org) => org.totalStudents > 0)
    .sort((a, b) =>
      b.percentage - a.percentage ||
      b.clearedStudents - a.clearedStudents ||
      b.totalStudents - a.totalStudents ||
      a.orgCode.localeCompare(b.orgCode)
    )
    .map((org, index) => ({ ...org, rank: index + 1 }));

  const totalStudents = students.length;
  const overallStudentPct = totalStudents > 0 ? Math.round((fullyClearedStudents / totalStudents) * 100) : 0;

  // Simple, human-friendly explanation generator
  const topProgram = byProgram.length > 0 ? byProgram[0] : null;
  const lowestProgram = byProgram.length > 1 ? byProgram[byProgram.length - 1] : null;

  const sortedYearsByCompletion = [...byYearLevel].sort((a, b) => b.percentage - a.percentage);
  const topYear = sortedYearsByCompletion.length > 0 ? sortedYearsByCompletion[0] : null;
  const lowestYear = sortedYearsByCompletion.length > 1 ? sortedYearsByCompletion[sortedYearsByCompletion.length - 1] : null;

  const simpleExplanation = buildSimpleExplanation({
    totalStudents,
    fullyClearedStudents,
    inProgressStudents,
    notClearedStudents,
    overallStudentPct,
    topProgram,
    lowestProgram,
    topYear,
    lowestYear,
  });

  return {
    activeTerm: term ? `${term.academicYear} ${formatTermName(term.term)}` : 'All semesters',
    totalCleared,
    totalPending,
    clearanceRate: total > 0 ? `${Math.round((totalCleared / total) * 100)}%` : 'N/A',
    weekly,
    totalStudents,
    fullyClearedStudents,
    inProgressStudents,
    notClearedStudents,
    studentClearanceRate: `${overallStudentPct}%`,
    rosterSource: termRoster ? termRoster.source : 'ALL_STUDENTS',
    byProgram,
    byYearLevel,
    byOrganization,
    simpleExplanation,
  };
}

export interface ReportLedgerStudent {
  id: string;
  schoolId: string;
  name: string;
  course: string | null;
  yearLevel: string | null;
  section: string | null;
  department: string | null;
  campus: string | null;
  status: string;
}

export interface ReportLedgerMembership {
  id: string;
  schoolId: string;
  studentName: string;
  org: string;
  position: string;
  joinedAt: string;
  status: string;
}

export interface ReportLedgerViolation {
  id: string;
  caseNumber: string;
  offenseTitle: string;
  description: string;
  severity: string;
  status: string;
  incidentDate: string;
  schoolId: string;
  studentName: string;
}

export interface ReportLedgerDocSubmission {
  id: string;
  schoolId: string;
  studentName: string;
  type: string;
  filename: string;
  date: string;
  status: string;
}

export interface ReportLedgerClearance {
  id: string;
  schoolId: string;
  studentName: string;
  requirement: string;
  status: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
}

export interface ReportLedgerImport {
  id: string;
  fileName: string;
  term: string;
  createdCount: number;
  updatedCount: number;
  importedAt: string;
  documentId: string | null;
}

export interface ReportLedgers {
  activeTerm: string;
  students: ReportLedgerStudent[];
  roster: ComplianceRosterRow[];
  memberships: ReportLedgerMembership[];
  violations: ReportLedgerViolation[];
  docSubmissions: ReportLedgerDocSubmission[];
  clearances: ReportLedgerClearance[];
  imports: ReportLedgerImport[];
}

function fullName(p: { firstName: string | null; lastName: string | null } | null): string {
  return p ? `${p.firstName || ''} ${p.lastName || ''}`.trim() : '';
}

function schoolIdOf(p: { schoolId: string | null } | null, loginId: string): string {
  return p?.schoolId || loginId;
}

function toIso(value: Date | null | undefined): string {
  return value ? value.toISOString() : '';
}

/**
 * Aggregate master records for the Report page grand table (Type B). Reuses the
 * roster from computeComplianceSummary so the Student Clearance List tab always
 * agrees with the dashboard.
 */
export async function computeReportLedgers(options: ComplianceSummaryOptions = {}): Promise<ReportLedgers> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

  // Clearance tables are per-term records; default to the active term so the
  // label shown by the admin Report page matches the rows underneath it.
  let term = options.allTerms ? null : activeTerm;
  if (!options.allTerms && options.termId) {
    term = await prisma.academicTerm.findUnique({ where: { id: options.termId } });
    if (!term) throw new Error('TERM_NOT_FOUND');
  }
  const termLabel = term ? `${term.academicYear} ${term.term}` : 'All Semesters';
  const termFilter = term ? { termId: term.id } : {};

  const [summary, students, memberships, violations, docSubmissions, clearances, imports] = await Promise.all([
    computeComplianceSummary({ termId: options.termId, allTerms: options.allTerms }),
    prisma.user.findMany({
      where: { role: UserRole.STUDENT },
      include: { profile: true },
      orderBy: [{ profile: { lastName: 'asc' } }, { loginId: 'asc' }],
    }),
    prisma.orgMembership.findMany({
      include: {
        organization: true,
        user: { include: { profile: true } },
      },
      orderBy: { joinedAt: 'desc' },
    }),
    prisma.studentViolation.findMany({
      include: {
        student: { include: { profile: true } },
      },
      orderBy: { incidentDate: 'desc' },
      take: 500,
    }),
    prisma.studentRequirement.findMany({
      where: {
        proofDocumentUrl: { not: null },
        ...termFilter,
      },
      include: {
        requirement: true,
        student: { include: { profile: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    }),
    prisma.studentRequirement.findMany({
      where: termFilter,
      include: {
        requirement: true,
        student: { include: { profile: true } },
        verifiedBy: { include: { profile: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    }),
    prisma.importBatch.findMany({
      include: { document: { select: { id: true } } },
      orderBy: { importedAt: 'desc' },
      take: 10,
    }),
  ]);

  const studentsLedger: ReportLedgerStudent[] = students.map((st) => ({
    id: st.id,
    schoolId: schoolIdOf(st.profile, st.loginId),
    name: fullName(st.profile),
    course: st.profile?.course ?? null,
    yearLevel: st.profile?.yearLevel ?? null,
    section: st.profile?.section ?? null,
    department: st.profile?.department ?? 'Unassigned',
    campus: st.profile?.campus ?? null,
    status: st.profile?.status ?? '',
  }));

  const membershipsLedger: ReportLedgerMembership[] = memberships.map((m) => ({
    id: m.id,
    schoolId: schoolIdOf(m.user.profile, m.user.loginId),
    studentName: fullName(m.user.profile),
    org: m.organization.orgCode,
    position: m.role,
    joinedAt: toIso(m.joinedAt),
    status: m.status,
  }));

  const violationsLedger: ReportLedgerViolation[] = violations.map((v) => ({
    id: v.id,
    caseNumber: v.caseNumber,
    offenseTitle: v.offenseTitle,
    description: v.description,
    severity: v.severity,
    status: v.status,
    incidentDate: toIso(v.incidentDate),
    schoolId: schoolIdOf(v.student.profile, v.student.loginId),
    studentName: fullName(v.student.profile),
  }));

  const docSubmissionsLedger: ReportLedgerDocSubmission[] = docSubmissions.map((sr) => ({
    id: sr.id,
    schoolId: schoolIdOf(sr.student.profile, sr.student.loginId),
    studentName: fullName(sr.student.profile),
    type: sr.requirement.name,
    filename: sr.fileName || (sr.proofDocumentUrl ? basenameFromUrl(sr.proofDocumentUrl) : ''),
    date: toIso(sr.updatedAt),
    status: sr.status,
  }));

  const clearancesLedger: ReportLedgerClearance[] = clearances.map((sr) => ({
    id: sr.id,
    schoolId: schoolIdOf(sr.student.profile, sr.student.loginId),
    studentName: fullName(sr.student.profile),
    requirement: sr.requirement.name,
    status: sr.status,
    verifiedBy: sr.verifiedBy ? fullName(sr.verifiedBy.profile) : null,
    verifiedAt: toIso(sr.verifiedAt) || null,
  }));

  const importsLedger: ReportLedgerImport[] = imports.map((b) => ({
    id: b.id,
    fileName: b.fileName,
    term: b.term,
    createdCount: b.createdCount,
    updatedCount: b.updatedCount,
    importedAt: toIso(b.importedAt),
    documentId: b.document?.id ?? null,
  }));

  return {
    activeTerm: termLabel,
    students: studentsLedger,
    roster: summary.roster,
    memberships: membershipsLedger,
    violations: violationsLedger,
    docSubmissions: docSubmissionsLedger,
    clearances: clearancesLedger,
    imports: importsLedger,
  };
}

export interface ImportBatchRow {
  rowNumber: number;
  schoolId: string;
  firstName: string;
  lastName: string;
  course: string;
  yearLevel: string;
  section: string;
  department: string;
  campus: string;
  action: 'CREATED' | 'UPDATED';
}

export interface ImportBatchDetail {
  id: string;
  fileName: string;
  term: string;
  createdCount: number;
  updatedCount: number;
  importedAt: string;
  rows: ImportBatchRow[];
}

function basenameFromUrl(url: string): string {
  try {
    const pathname = new URL(url, 'https://local.invalid').pathname;
    const name = decodeURIComponent(pathname.split('/').pop() || '');
    return name || url;
  } catch {
    return url;
  }
}

export async function listImportBatches(): Promise<ReportLedgerImport[]> {
  const batches = await prisma.importBatch.findMany({
    include: { document: { select: { id: true } } },
    orderBy: { importedAt: 'desc' },
    take: 20,
  });
  return batches.map((b) => ({
    id: b.id,
    fileName: b.fileName,
    term: b.term,
    createdCount: b.createdCount,
    updatedCount: b.updatedCount,
    importedAt: toIso(b.importedAt),
    documentId: b.document?.id ?? null,
  }));
}

export async function getImportBatchDetail(id: string): Promise<ImportBatchDetail | null> {
  const batch = await prisma.importBatch.findUnique({ where: { id } });
  if (!batch) return null;

  const rows = Array.isArray(batch.rows) ? (batch.rows as unknown as ImportBatchRow[]) : [];
  return {
    id: batch.id,
    fileName: batch.fileName,
    term: batch.term,
    createdCount: batch.createdCount,
    updatedCount: batch.updatedCount,
    importedAt: toIso(batch.importedAt),
    rows,
  };
}
