import type { User, UserProfile } from '../types/auth';
import { emitApiRequestError, emitSessionExpired } from './apiErrorBus';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const TOKEN_KEY = 'osas_token';
const DEVICE_ID_KEY = 'osas_device_id';

// One-time carry-over from the pre-rename keys so existing sessions survive.
if (typeof window !== 'undefined') {
  for (const [oldKey, newKey] of [
    ['omscsync_token', TOKEN_KEY],
    ['omscsync_device_id', DEVICE_ID_KEY],
    ['omscsync_session', 'osas_session'],
  ] as const) {
    const legacy = localStorage.getItem(oldKey);
    if (legacy && !localStorage.getItem(newKey)) localStorage.setItem(newKey, legacy);
    localStorage.removeItem(oldKey);
  }
}

export function getOrCreateDeviceId(): string {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1];
    if (!payload) return false;
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: unknown };
    return typeof json.exp === 'number' && json.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

// Shared error builder: emits a global toast notification for the failed request.
function buildRequestError(errorData: { error?: string }, status: number): Error {
  const err = new Error(errorData.error || `HTTP ${status}: ${statusTextFor(status)}`);
  emitApiRequestError(err.message);
  return err;
}

function statusTextFor(status: number): string {
  const fallback: Record<number, string> = {
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
    422: 'Unprocessable Entity',
    500: 'Internal Server Error',
  };
  return fallback[status] || String(status);
}

export interface ClearanceOfficeHoldBlocker {
  id: string;
  officeId: string;
  officeCode: string;
  officeName: string;
  reason: string;
}

export interface StudentOfficeHoldRecord {
  id: string;
  officeId: string;
  officeCode: string;
  officeName: string;
  status: OfficeHoldStatus;
  reason: string;
  notes: string | null;
  termId: string | null;
  termLabel: string | null;
  placedBy: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface StudentListItem {
   id: string;
   loginId: string;
   studentId: string;
   name: string;
   course: string;
   department: string;
   year: string;
   section: string;
   campus: string;
   status: string;
   isActive?: boolean;
   /** False when the record has no bound email (no online account yet). */
   hasBoundEmail?: boolean;
   /** True for encoded records still on the shared default password. */
   accountNeedsClaim?: boolean;
   /** True when the student claimed this record through self-registration. */
   accountClaimed?: boolean;
   progress: number;
   overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION';
   statusNote?: string;
   isFullyCleared?: boolean;
   recommendedForSigning?: boolean;
   /** Active violations that block clearance even when all requirements are cleared. */
   blockingViolationCount?: number;
   /** Active office holds that block clearance. */
   blockingOfficeHoldCount?: number;
   blockingOfficeHolds?: ClearanceOfficeHoldBlocker[];
   totalRequirements: number;
   clearedRequirements: number;
   updatedAt: string;
   goodMoralStatus?: string;
   disciplinaryStanding?: string;
   orgAffiliation?: string;
   enrollmentType?: string;
   isEnrolled?: boolean | null;
   enrollmentStatus?: 'ENROLLED' | 'PENDING_ID_VALIDATION' | 'NOT_ENROLLED' | 'NO_RECORD' | null;
   approvalStatus?: 'PENDING_ID_VALIDATION' | 'APPROVED' | 'NOT_ENROLLED' | null;
   idValidatedAt?: string | null;
   enrollmentReason?: string | null;
   memberships?: Array<{
     orgCode: string;
     orgName: string;
     role?: string;
     status?: string;
   }>;
   requirements?: Array<{
     id: string;
     code: string;
     name: string;
     category: string;
     status: string;
     remarks?: string | null;
     verifiedAt?: string | null;
   }>;
 }

export interface StudentDetailResponse {
  id: string;
  loginId: string;
  studentId?: string;
  createdAt?: string;
  firstName?: string;
  lastName?: string;
  email?: string | null;
  course?: string;
  department?: string;
  year?: string;
  section?: string;
  campus?: string;
  status?: string;
  isActive?: boolean;
  hasBoundEmail?: boolean;
  accountNeedsClaim?: boolean;
  accountClaimed?: boolean;
  enrollment?: {
    termId: string;
    isEnrolled: boolean;
    enrollmentType: string | null;
    approvalStatus: 'PENDING_ID_VALIDATION' | 'APPROVED' | 'NOT_ENROLLED' | null;
    statusReason: string | null;
    source: string | null;
    decidedAt: string | null;
    idValidatedAt: string | null;
  } | null;
  bio?: string;
  academicHistory?: Array<{
    academicYear: string;
    semester: string;
    yearLevel: string;
    section: string;
    department: string;
  }>;
  progress: number;
  overallStatus: 'CLEARED' | 'IN_PROGRESS' | 'NEEDS_ATTENTION';
  statusNote?: string;
  isFullyCleared?: boolean;
  recommendedForSigning?: boolean;
  /** Active violations that block clearance even when all requirements are cleared. */
  blockingViolationCount?: number;
  /** Active office holds that block clearance. */
  blockingOfficeHoldCount?: number;
  blockingOfficeHolds?: ClearanceOfficeHoldBlocker[];
  officeHolds?: StudentOfficeHoldRecord[];
  totalRequirements?: number;
  clearedRequirements?: number;
  requirements: Array<{
    id: string;
    code: string;
    name: string;
    description?: string | null;
    category: string;
    status: string;
    remarks?: string | null;
    verifiedBy?: string | null;
    verifiedAt?: string | null;
    fileName?: string | null;
    proofDocumentUrl?: string | null;
  }>;
  organizations: Array<{
    orgCode: string;
    orgName: string;
    role: string;
  }>;
  violations?: Array<ViolationRecord>;
  goodMoralEvaluation?: {
    status: 'ELIGIBLE' | 'REQUIRES_INTERVIEW' | 'DISQUALIFIED' | 'IN_SETTLEMENT';
    isEligible: boolean;
    activeViolationsCount: number;
    resolvedViolationsCount: number;
    flags: string[];
    recommendedAction: string;
    evaluatedAt: string;
  };
}

export interface StudentRegistrationData {
  schoolId: string;
  firstName: string;
  lastName: string;
  email: string;
  course: string;
  department?: string;
  yearLevel?: string;
  section?: string;
  campus?: string;
  birthdate?: string;
  password: string;
  /** Second pass: applicant confirms they are the person on the existing record. */
  confirmExistingRecord?: boolean;
  confirmSchoolId?: string;
}

export interface StudentRegistrationResponse {
  message: string;
  note: string;
  schoolId: string;
  status: string;
  /** Set when an existing record matches the submitted ID and name. */
  requiresConfirmation?: boolean;
  recordName?: string;
  /** Set when the account was linked to a pre-existing student record. */
  claimedExistingRecord?: boolean;
}

export interface OrganizationListItem {
  id: string;
  orgCode: string;
  orgName: string;
  category: string;
  targetCourse?: string | null;
  status: string;
  loginId?: string;
  email?: string | null;
  memberCount: number;
  createdAt: string;
  isArchived?: boolean;
  deletedAt?: string | null;
  purgeAfter?: string | null;
  purgeDaysRemaining?: number | null;
}

export interface OrganizationDetail {
  id: string;
  orgCode: string;
  orgName: string;
  category: string;
  targetCourse?: string | null;
  status: string;
  isArchived?: boolean;
  deletedAt?: string | null;
  purgeAfter?: string | null;
  members: OrgMemberListItem[];
}

export interface OfficeUnitRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  staffCount: number;
  activeHoldCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OfficeStaffRecord {
  id: string;
  userId: string;
  officeId: string;
  role: string;
  loginId: string;
  isActive: boolean;
  firstName: string | null;
  lastName: string | null;
  email?: string | null;
  department?: string | null;
  createdAt?: string;
}

export type OfficeHoldStatus = 'ACTIVE' | 'RESOLVED' | 'WAIVED';

export interface OfficeHoldRecord {
  id: string;
  officeId: string;
  officeCode: string;
  officeName: string;
  studentId: string;
  student: {
    id: string;
    loginId: string;
    schoolId: string;
    name: string;
    course: string | null;
    yearLevel: string | null;
    section: string | null;
  };
  termId: string | null;
  termLabel: string | null;
  status: OfficeHoldStatus;
  reason: string;
  notes: string | null;
  placedBy: { id: string; name: string } | null;
  resolvedBy: { id: string; name: string } | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfficeHoldSummary {
  offices: Array<{
    id: string;
    code: string;
    name: string;
    activeHolds: number;
    studentsAffected: number;
  }>;
  totalActiveHolds: number;
  totalStudentsAffected: number;
}

export interface OfficeStudentSearchResult {
  id: string;
  loginId: string;
  schoolId: string;
  name: string;
  course: string | null;
  yearLevel: string | null;
  section: string | null;
}

export type OrgMemberRole = 'MEMBER' | 'OFFICER' | 'PRESIDENT';
export type OrgMemberStatus = 'ACTIVE' | 'INACTIVE';

export interface OrgMemberListResponse {
  items: OrgMemberListItem[];
  total: number;
  page: number;
  pageSize: number;
  counts: { total: number; active: number; inactive: number };
}

export interface ClearanceChecklistResponse {
  organization: string;
  orgCode: string;
  activeTerm: string;
  requirementName: string;
  requirementDefinitionId: string | null;
  requirementCode: string | null;
  checklist: Array<{
    studentId: string;
    schoolId: string;
    name: string;
    course: string;
    year: string;
    section: string;
    status: string;
    requirementId: string | null;
    verifiedAt: string | null;
    remarks: string | null;
  }>;
}

export interface OrgMemberListItem {
  id: string;
  userId: string;
  studentId: string;
  name: string;
  course: string | null;
  year: string | null;
  section: string | null;
  role: string;
  status: string;
  joinedAt: string;
}

export interface RequirementDefinitionItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  category: 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION';
  targetCourse: string | null;
  targetStatus: 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE' | null;
  scope?: 'ORG_MEMBERS' | 'COURSE' | 'ALL_STUDENTS' | null;
  isMandatory: boolean;
  orderIndex: number;
  orgId: string | null;
  orgCode?: string | null;
  orgName?: string | null;
  createdAt: string;
  /** True only on the resolved clearance requirement returned by includePrimary. */
  isPrimary?: boolean;
}

export interface StaffAccountItem {
  id: string;
  loginId: string;
  role: 'Admin' | 'SuperAdmin';
  isActive: boolean;
  createdAt: string;
  firstName: string | null;
  lastName: string | null;
  email?: string | null;
  department: string | null;
  bio: string | null;
}

export interface CreateStaffAccountPayload {
  loginId: string;
  password: string;
  firstName: string;
  lastName: string;
  email?: string;
  role?: 'Admin' | 'SuperAdmin';
  department?: string;
  bio?: string;
}

export interface UpdateStaffAccountPayload {
  firstName?: string;
  lastName?: string;
  email?: string;
  department?: string;
  role?: 'Admin' | 'SuperAdmin';
  isActive?: boolean;
  bio?: string;
}

export interface CreateRequirementDefinitionPayload {
  name: string;
  description?: string | null;
  category?: 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION';
  targetCourse?: string | null;
  targetStatus?: 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE' | null;
  scope?: 'ORG_MEMBERS' | 'COURSE' | 'ALL_STUDENTS' | null;
  isMandatory?: boolean;
}

export interface UpdateRequirementDefinitionPayload {
  name?: string;
  description?: string | null;
  category?: 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION';
  targetCourse?: string | null;
  targetStatus?: 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE' | null;
  scope?: 'ORG_MEMBERS' | 'COURSE' | 'ALL_STUDENTS' | null;
  isMandatory?: boolean;
  orderIndex?: number;
}

export interface StudentAttendanceRecord {
  id: string;
  status: 'PRESENT' | 'LATE' | 'EXCUSED' | 'ABSENT';
  checkInTime: string;
  remarks?: string | null;
  event: {
    id: string;
    title: string;
    date: string;
    time: string;
    location: string;
    type: string;
    organization: string;
  };
}

export interface ViolationRecord {
  id: string;
  caseNumber: string;
  offenseTitle: string;
  description: string;
  severity: 'MINOR' | 'MODERATE' | 'MAJOR' | 'GRAVE';
  status: 'UNDER_INVESTIGATION' | 'ACTIVE_RECORD' | 'RESOLVED' | 'DISMISSED' | 'EXPUNGED';
  incidentDate: string;
  sanctionDetails?: string | null;
  resolutionNotes?: string | null;
  isResolved: boolean;
  resolvedAt?: string | null;
  orgId?: string | null;
  orgCode?: string | null;
  orgName?: string | null;
  // Present when fetching from GET /violations (list endpoint)
  student?: {
    id: string;
    loginId: string;
    schoolId: string;
    name: string;
    course?: string | null;
    yearLevel?: string | null;
    section?: string | null;
  };
  encodedBy?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateViolationPayload {
  studentId: string;
  offenseTitle: string;
  description: string;
  severity: 'MINOR' | 'MODERATE' | 'MAJOR' | 'GRAVE';
  incidentDate: string; // ISO string
  sanctionDetails?: string;
  caseNumber?: string; // auto-generated if omitted
}

export interface UpdateViolationPayload {
  offenseTitle?: string;
  description?: string;
  severity?: 'MINOR' | 'MODERATE' | 'MAJOR' | 'GRAVE';
  status?: 'UNDER_INVESTIGATION' | 'ACTIVE_RECORD' | 'RESOLVED' | 'DISMISSED' | 'EXPUNGED';
  sanctionDetails?: string;
  resolutionNotes?: string;
  isResolved?: boolean;
}

export type NotificationType =
  | 'REQUIREMENT'
  | 'VIOLATION'
  | 'ACCOUNT'
  | 'DOCUMENT'
  | 'CLEARANCE'
  | 'EVENT'
  | 'SYSTEM';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  items: AppNotification[];
  unreadCount: number;
}

export interface CspViolationReport {
  id: string;
  directive: string | null;
  blockedUri: string | null;
  documentUri: string | null;
  sourceFile: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface CspViolationListResponse {
  items: CspViolationReport[];
  total: number;
}

export interface ReportsSummaryResponse {
  totalStudents: number;
  completedCount: number;
  inProgressCount: number;
  needsAttentionCount: number;
  graduatedCount: number;
  pendingIdValidationCount: number;
  programStats: Record<string, { total: number; cleared: number }>;
  activeTerm: string;
  term: { id: string; academicYear: string; term: string; isActive: boolean } | null;
  termLabel: string;
  scope: 'TERM' | 'ALL_TERMS' | 'NO_TERM';
  rosterSource: 'ENROLLMENT' | 'REQUIREMENTS' | 'ALL_STUDENTS';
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
  totalStudents?: number;
  fullyClearedStudents?: number;
  inProgressStudents?: number;
  notClearedStudents?: number;
  studentClearanceRate?: string;
  rosterSource?: 'ENROLLMENT' | 'REQUIREMENTS';
  byProgram?: ProgramAnalyticsItem[];
  byYearLevel?: YearLevelAnalyticsItem[];
  byOrganization?: OrganizationAnalyticsItem[];
  simpleExplanation?: SimpleAnalyticsExplanation;
}

export interface ViolationDistributionRow {
  key: string;
  count: number;
}

export interface ViolationAnalytics {
  total: number;
  bySeverity: ViolationDistributionRow[];
  byProgram: ViolationDistributionRow[];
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

export interface RecentActivityItem {
  id: string;
  action: string;
  targetEntity: string;
  targetId: string | null;
  actorId: string | null;
  actorName: string;
  actorRole: string | null;
  createdAt: string;
  payloadDelta: Record<string, unknown> | null;
  ipAddress: string | null;
}

export interface ReportLedgersResponse {
  activeTerm: string;
  students: ReportLedgerStudent[];
  roster: ComplianceRosterRow[];
  memberships: ReportLedgerMembership[];
  violations: ReportLedgerViolation[];
  docSubmissions: ReportLedgerDocSubmission[];
  clearances: ReportLedgerClearance[];
  imports: ReportLedgerImport[];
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

export interface ImportBatchDetailResponse extends ReportLedgerImport {
  rows: ImportBatchRow[];
}

export interface BackupRecordItem {
  id: string;
  filename: string;
  checksum: string;
  fileSize: number;
  type: 'AUTO' | 'MANUAL';
  status: 'SUCCESS' | 'FAILED';
  createdAt: string;
}

export interface BackupScheduleResponse {
  id: string;
  enabled: boolean;
  frequency: string;
  cleanupRule: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  updatedAt: string;
}

export interface AcademicTermRecord {
  id: string;
  academicYear: string;
  term: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface BackupRestoreResponse {
  dryRun?: boolean;
  verified?: boolean;
  filename?: string;
  fileSize?: number;
  message?: string;
  stderr?: string;
  error?: string;
}

export interface ArchiveDocumentItem {
  id: string;
  originalName: string;
  mimeType: string | null;
  fileSize: number | null;
  category: string | null;
  description: string | null;
  status: 'PENDING' | 'VERIFIED';
  uploadedBy: string;
  uploadedAt: string;
  batchId: string | null;
  origin: {
    type: 'organization' | 'sas';
    orgCode?: string | null;
    orgName?: string | null;
  };
}

export interface StudentGuidelineItem {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  createdAt: string;
  uploadedBy: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  time: string;
  location: string;
  type: string;
  color: string;
  date: string;
  orgId?: string | null;
  targetCourse?: string | null;
  requirementId?: string | null;
  requirement?: {
    id: string;
    code: string;
    name: string;
  } | null;
  organization?: {
    id: string;
    orgCode: string;
    orgName: string;
    targetCourse?: string | null;
  } | null;
}

export interface AttendanceImportResult {
  message: string;
  processed: number;
  skipped: number;
  errors: Array<{ schoolId: string; reason: string }>;
}

export interface StudentAttendanceComplianceRow {
  studentId: string;
  schoolId: string;
  name: string;
  course: string | null;
  yearLevel: string | null;
  section: string | null;
  eventsHeld: number;
  attendedCount: number;
  excusedCount: number;
  absentCount: number;
  complianceRate: number;
}

export interface OrgAttendanceComplianceRow {
  orgId: string;
  orgCode: string;
  orgName: string;
  category: string;
  memberCount: number;
  eventsHeld: number;
  attendedSlots: number;
  possibleSlots: number;
  complianceRate: number;
}

export interface AttendanceComplianceResult {
  activeTerm: { id: string; label: string } | null;
  students: StudentAttendanceComplianceRow[];
  organizations: OrgAttendanceComplianceRow[];
}

export interface DataIntegrationPreviewResponse {
  fileName?: string | null;
  headers: string[];
  suggestedMapping: Record<string, string>;
  totalRows: number;
  sampleRows: Record<string, string>[];
}

export interface DataIntegrationValidationItem {
  rowNumber: number;
  schoolId: string;
  firstName: string;
  lastName: string;
  course: string;
  yearLevel: string;
  section: string;
  department: string;
  campus: string;
  isValid: boolean;
  errors: string[];
  isDuplicateInFile: boolean;
  isExistingInDb: boolean;
  hasNameDiscrepancy?: boolean;
  dbExistingName?: string;
  nameSimilarityScore?: number;
}

export interface DataIntegrationValidationResponse {
  fileName?: string | null;
  totalRecords: number;
  validCount: number;
  errorCount: number;
  duplicateCount: number;
  existingCount: number;
  records: DataIntegrationValidationItem[];
}

export type NameResolutionAction = 'UPDATE_PROFILE_NAME' | 'KEEP_BOTH_AS_ALIAS' | 'FLAG_FOR_SAS_REVIEW';

export interface NameResolution {
  schoolId: string;
  action: NameResolutionAction;
  dbExistingName?: string;
  incomingName?: string;
}

export interface ImportExecutionResult {
  importedCount: number;
  updatedCount: number;
  flaggedCount: number;
  message: string;
}

export interface DataIntegrationHistoryItem {
  id: string;
  fileName: string;
  importedCount: number;
  updatedCount?: number;
  term: string;
  date: string;
}

export interface DataImportIssue {
  /** 0-based position in the validRecords payload sent to execute-import */
  index: number;
  schoolId: string;
  errors: string[];
}

/** Thrown when execute-import rejects rows via server-side re-validation (HTTP 400). */
export class DataImportError extends Error {
  invalidCount: number;
  invalidRecords: DataImportIssue[];

  constructor(message: string, invalidCount: number, invalidRecords: DataImportIssue[]) {
    super(message);
    this.name = 'DataImportError';
    this.invalidCount = invalidCount;
    this.invalidRecords = invalidRecords;
  }
}

class ApiClient {
  private getHeaders(): HeadersInit {
    const token = localStorage.getItem(TOKEN_KEY);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Device-Id': getOrCreateDeviceId(),
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  // A 401/403 that can only happen when the stored token is missing, expired,
  // or invalid signals that the session must end regardless of what's on screen.
  private isAuthExpiredResponse(status: number, errorData: { error?: string }): boolean {
    if (!getStoredToken()) return false;
    if (status === 401) return true;
    if (status === 403) {
      const message = String(errorData.error || '').toLowerCase();
      return message.includes('token') || message.includes('expired');
    }
    return false;
  }

  private rejectIfAuthExpired(response: Response, errorData: { error?: string }): void {
    if (this.isAuthExpiredResponse(response.status, errorData)) {
      emitSessionExpired();
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const response = await fetch(url, {
      ...options,
      // Always read live server state instead of a browser-cached API response.
      cache: options.cache ?? 'no-store',
      headers: {
        ...this.getHeaders(),
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorData = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
      this.rejectIfAuthExpired(response, errorData);
      throw buildRequestError(errorData, response.status);
    }

    return response.json() as Promise<T>;
  }

  // Binary download helper - fetches a file-returning endpoint and triggers a
  // browser download using the Content-Disposition filename.
  private async downloadBinary(endpoint: string, fallbackName: string): Promise<void> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = localStorage.getItem(TOKEN_KEY);
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(url, { headers });
    if (!response.ok) {
      const errorData = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
      this.rejectIfAuthExpired(response, errorData);
      throw buildRequestError(errorData, response.status);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="?([^";]+)"?/.exec(disposition);
    const filename = match?.[1] || fallbackName;

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }

  // Multipart POST helper - sends FormData without overriding Content-Type,
  // letting the browser set the multipart boundary.
  private async requestMultipart<T>(endpoint: string, formData: FormData): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = localStorage.getItem(TOKEN_KEY);
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const errorData = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
      this.rejectIfAuthExpired(response, errorData);
      throw buildRequestError(errorData, response.status);
    }

    return response.json() as Promise<T>;
  }

  // Auth Endpoints
  auth = {
    login: async (loginId: string, password: string): Promise<{ token: string; user: User }> => {
      const deviceId = getOrCreateDeviceId();
      const res = await this.request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ loginId, password, deviceId }),
      });
      localStorage.setItem(TOKEN_KEY, res.token);
      return res;
    },

    getMe: async (): Promise<User> => {
      return this.request<User>('/auth/me');
    },

    changePassword: async (currentPassword: string, newPassword: string): Promise<{ message: string }> => {
      return this.request<{ message: string }>('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    },

    logout: () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        this.request('/auth/logout', { method: 'POST' }).catch(() => {});
      }
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('osas_session');
    },

    heartbeat: async (): Promise<void> => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return;
      await this.request('/auth/heartbeat', { method: 'POST' }).catch(() => {});
    },

    registerStudent: async (data: StudentRegistrationData): Promise<StudentRegistrationResponse> => {
      return this.request<StudentRegistrationResponse>('/auth/register-student', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    forgotPassword: async (email: string): Promise<{ message: string }> => {
      return this.request<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },

    resetPassword: async (data: { email: string; code: string; newPassword: string }): Promise<{ message: string }> => {
      return this.request<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateEmail: async (email: string): Promise<{ email: string }> => {
      return this.request<{ email: string }>('/auth/me/email', {
        method: 'PATCH',
        body: JSON.stringify({ email }),
      });
    },
  };

  // Students Endpoints
  students = {
    getAll: async (params?: Record<string, string>): Promise<StudentListItem[]> => {
      const query = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request<StudentListItem[]>(`/students${query}`);
    },

    getById: async (id: string, termId?: string): Promise<StudentDetailResponse> => {
      const query = termId ? `?termId=${termId}` : '';
      return this.request<StudentDetailResponse>(`/students/${id}${query}`);
    },

    create: async (data: Partial<UserProfile> & { password?: string; schoolId: string }): Promise<User> => {
      return this.request<User>('/students', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    update: async (id: string, data: Partial<UserProfile> & { password?: string }): Promise<UserProfile> => {
      return this.request<UserProfile>(`/students/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },

    delete: async (id: string): Promise<{ message: string }> => {
      return this.request<{ message: string }>(`/students/${id}`, {
        method: 'DELETE',
      });
    },

    toggleRequirement: async (studentId: string, reqId: string, status: string, remarks?: string): Promise<Record<string, unknown>> => {
      return this.request<Record<string, unknown>>(`/students/${studentId}/requirements/${reqId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, remarks }),
      });
    },

    bulkVerify: async (requirementIds: string[], status: string, remarks?: string): Promise<{ message: string; count: number; status: string }> => {
      return this.request<{ message: string; count: number; status: string }>('/students/requirements/bulk-verify', {
        method: 'POST',
        body: JSON.stringify({ requirementIds, status, remarks }),
      });
    },

    bulkSetStatus: async (
      studentIds: string[],
      status: 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE'
    ): Promise<{ updated: number; status: string }> => {
      return this.request<{ updated: number; status: string }>('/students/bulk-status', {
        method: 'POST',
        body: JSON.stringify({ studentIds, status }),
      });
    },

    downloadClearanceSlip: async (studentId: string): Promise<void> => {
      return this.downloadBinary(`/students/${studentId}/clearance-slip`, 'clearance-slip.pdf');
    },

    uploadRequirementDocument: async (reqId: string, file: File): Promise<{ id: string; status: string; fileName: string; url: string }> => {
      const formData = new FormData();
      formData.append('file', file);
      return this.requestMultipart<{ id: string; status: string; fileName: string; url: string }>(`/students/requirements/${reqId}/document`, formData);
    },

    downloadRequirementDocument: (reqId: string): Promise<void> => {
      return this.downloadBinary(`/students/requirements/${reqId}/document`, 'document');
    },

    getGoodMoralEvaluation: async (studentId: string): Promise<{
      status: 'ELIGIBLE' | 'REQUIRES_INTERVIEW' | 'DISQUALIFIED' | 'IN_SETTLEMENT';
      isEligible: boolean;
      activeViolationsCount: number;
      resolvedViolationsCount: number;
      flags: string[];
      recommendedAction: string;
      evaluatedAt: string;
    }> => {
      return this.request(`/students/${studentId}/good-moral`);
    },

    getAttendance: async (studentId: string): Promise<StudentAttendanceRecord[]> => {
      return this.request<StudentAttendanceRecord[]>(`/students/${studentId}/attendance`);
    },

    verifyAccount: async (id: string): Promise<{ success: boolean; message: string; status: string; isActive: boolean }> => {
      return this.request<{ success: boolean; message: string; status: string; isActive: boolean }>(`/students/${id}/verify-account`, {
        method: 'POST',
      });
    },
  };

  // Organizations Endpoints
  organizations = {
    getAll: async (includeArchived = false): Promise<OrganizationListItem[]> => {
      const query = includeArchived ? '?includeArchived=true' : '';
      return this.request<OrganizationListItem[]>(`/organizations${query}`);
    },

    getById: async (id: string): Promise<OrganizationDetail> => {
      return this.request<OrganizationDetail>(`/organizations/${id}`);
    },

    getMembers: async (
      id: string,
      params: { search?: string; role?: OrgMemberRole | ''; status?: OrgMemberStatus | ''; page?: number; pageSize?: number } = {}
    ): Promise<OrgMemberListResponse> => {
      const query = new URLSearchParams();
      if (params.search) query.set('search', params.search);
      if (params.role) query.set('role', params.role);
      if (params.status) query.set('status', params.status);
      if (params.page) query.set('page', String(params.page));
      if (params.pageSize) query.set('pageSize', String(params.pageSize));
      const suffix = query.toString() ? `?${query.toString()}` : '';
      return this.request<OrgMemberListResponse>(`/organizations/${id}/members${suffix}`);
    },

    create: async (data: { orgCode: string; orgName: string; category: string; targetCourse?: string; password?: string; email?: string; loginId?: string }): Promise<OrganizationListItem> => {
      return this.request<OrganizationListItem>('/organizations', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    update: async (id: string, data: { orgName?: string; category?: string; targetCourse?: string; status?: string; email?: string }): Promise<OrganizationListItem> => {
      return this.request<OrganizationListItem>(`/organizations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    // Archives the org for 30 days; it can be restored or, once the retention
    // window has elapsed, purged permanently.
    delete: async (id: string): Promise<{
      message: string;
      id: string;
      orgCode: string;
      archivedAt: string;
      purgeAfter: string;
      retentionDays: number;
    }> => {
      return this.request(`/organizations/${id}`, { method: 'DELETE' });
    },

    restore: async (id: string): Promise<{ message: string; id: string; orgCode: string }> => {
      return this.request(`/organizations/${id}/restore`, { method: 'POST' });
    },

    purge: async (id: string): Promise<{ message: string; id: string; orgCode: string }> => {
      return this.request(`/organizations/${id}/purge`, { method: 'POST' });
    },

    getClearanceChecklist: async (id: string, params?: Record<string, string>): Promise<ClearanceChecklistResponse> => {
      const query = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request<ClearanceChecklistResponse>(`/organizations/${id}/clearance-checklist${query}`);
    },

    bulkUpdateClearance: async (id: string, studentIds: string[], status: 'CLEARED' | 'PENDING', remarks?: string): Promise<{ message: string; updatedCount: number; skippedCount?: number; status: string }> => {
      return this.request<{ message: string; updatedCount: number; skippedCount?: number; status: string }>(`/organizations/${id}/clearance-checklist/bulk-update`, {
        method: 'POST',
        body: JSON.stringify({ studentIds, status, remarks }),
      });
    },

    addMember: async (id: string, userId: string): Promise<OrgMemberListItem> => {
      return this.request<OrgMemberListItem>(`/organizations/${id}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
    },

    deleteMember: async (id: string, userId: string): Promise<{ message: string; userId: string }> => {
      return this.request<{ message: string; userId: string }>(`/organizations/${id}/members/${userId}`, {
        method: 'DELETE',
      });
    },

    updateMember: async (id: string, userId: string, data: { role?: OrgMemberRole; status?: OrgMemberStatus }): Promise<OrgMemberListItem> => {
      return this.request<OrgMemberListItem>(`/organizations/${id}/members/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    getCustomRequirements: async (id: string, includePrimary?: boolean): Promise<RequirementDefinitionItem[]> => {
      const query = includePrimary ? '?includePrimary=true' : '';
      return this.request<RequirementDefinitionItem[]>(`/organizations/${id}/requirements${query}`);
    },

    createCustomRequirement: async (id: string, data: CreateRequirementDefinitionPayload): Promise<RequirementDefinitionItem> => {
      return this.request<RequirementDefinitionItem>(`/organizations/${id}/requirements`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateCustomRequirement: async (id: string, reqId: string, data: UpdateRequirementDefinitionPayload): Promise<RequirementDefinitionItem> => {
      return this.request<RequirementDefinitionItem>(`/organizations/${id}/requirements/${reqId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteCustomRequirement: async (id: string, reqId: string, force?: boolean): Promise<{ message: string; id: string }> => {
      const query = force ? '?force=true' : '';
      return this.request<{ message: string; id: string }>(`/organizations/${id}/requirements/${reqId}${query}`, {
        method: 'DELETE',
      });
    },

    reorderCustomRequirements: async (id: string, orderIds: string[]): Promise<{ message: string; orderIds: string[] }> => {
      return this.request<{ message: string; orderIds: string[] }>(`/organizations/${id}/requirements/reorder`, {
        method: 'POST',
        body: JSON.stringify({ orderIds }),
      });
    },

    exportClearanceChecklist: async (id: string, params?: Record<string, string>): Promise<void> => {
      const query = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.downloadBinary(`/organizations/${id}/clearance-checklist/export${query}`, 'osas-checklist.xlsx');
    },

    getOrgReportSummary: async (id: string, params?: Record<string, string>): Promise<{ organization: string; orgCode: string; activeTerm: string; totalStudents: number; clearedCount: number; pendingCount: number; complianceRate: number }> => {
      const query = params && Object.keys(params).length > 0 ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request(`/organizations/${id}/reports/summary${query}`);
    },

    getOrgReportAnalytics: async (id: string): Promise<{ organization: string; orgCode: string; activeTerm: string; totalViolations: number; majorViolations: number; minorViolations: number; activeViolations: number }> => {
      return this.request(`/organizations/${id}/reports/analytics`);
    },
  };

  // Office units and office focal accounts
  offices = {
    list: async (): Promise<OfficeUnitRecord[]> => {
      return this.request<OfficeUnitRecord[]>('/offices');
    },

    create: async (data: { code: string; name: string; description?: string }): Promise<OfficeUnitRecord> => {
      return this.request<OfficeUnitRecord>('/offices', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    update: async (id: string, data: { name?: string; description?: string | null; isActive?: boolean }): Promise<OfficeUnitRecord> => {
      return this.request<OfficeUnitRecord>(`/offices/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    staff: async (id: string): Promise<OfficeStaffRecord[]> => {
      return this.request<OfficeStaffRecord[]>(`/offices/${id}/staff`);
    },

    createStaff: async (
      id: string,
      data: { loginId: string; password: string; firstName: string; lastName: string; email?: string; role?: 'FOCAL' | 'HEAD' }
    ): Promise<OfficeStaffRecord> => {
      return this.request<OfficeStaffRecord>(`/offices/${id}/staff`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateStaff: async (id: string, userId: string, data: { role?: 'FOCAL' | 'HEAD'; isActive?: boolean }): Promise<OfficeStaffRecord> => {
      return this.request<OfficeStaffRecord>(`/offices/${id}/staff/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
  };

  // Cross-office student holds
  officeHolds = {
    list: async (params?: { status?: string; officeId?: string; termId?: string; studentId?: string; search?: string }): Promise<OfficeHoldRecord[]> => {
      const query = params && Object.keys(params).length > 0
        ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
        : '';
      return this.request<OfficeHoldRecord[]>(`/office-holds${query}`);
    },

    summary: async (): Promise<OfficeHoldSummary> => {
      return this.request<OfficeHoldSummary>('/office-holds/summary');
    },

    searchStudents: async (search: string): Promise<OfficeStudentSearchResult[]> => {
      return this.request<OfficeStudentSearchResult[]>(`/office-holds/students/search?search=${encodeURIComponent(search)}`);
    },

    create: async (data: { studentId: string; officeId?: string; termId?: string | null; reason: string; notes?: string }): Promise<OfficeHoldRecord> => {
      return this.request<OfficeHoldRecord>('/office-holds', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    update: async (id: string, data: { status?: OfficeHoldStatus; reason?: string; notes?: string | null }): Promise<OfficeHoldRecord> => {
      return this.request<OfficeHoldRecord>(`/office-holds/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
  };

  // Violations
  violations = {
    /**
     * List violations for a specific student.
     * Org users automatically receive only their own org's violations (backend-scoped).
     * Admins receive all violations for the student.
     * Omit studentId to fetch all violations scoped to the actor's org.
     */
    getByStudent: async (studentId?: string): Promise<ViolationRecord[]> => {
      const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : '';
      return this.request<ViolationRecord[]>(`/violations${query}`);
    },

    /** Create a new violation. Org users have orgId auto-attached by the backend. */
    create: async (data: CreateViolationPayload): Promise<{ violation: ViolationRecord; goodMoralEvaluation: unknown }> => {
      return this.request<{ violation: ViolationRecord; goodMoralEvaluation: unknown }>('/violations', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    /** Update an existing violation. Org users can only update their own org's violations. */
    update: async (id: string, data: UpdateViolationPayload): Promise<{ violation: ViolationRecord; goodMoralEvaluation: unknown }> => {
      return this.request<{ violation: ViolationRecord; goodMoralEvaluation: unknown }>(`/violations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    /** Permanently expunge a violation record (Admin only). */
    remove: async (id: string): Promise<{ message: string }> => {
      return this.request<{ message: string }>(`/violations/${id}`, { method: 'DELETE' });
    },
  };

  // Data Integration & Spreadsheet Pipeline
  dataIntegration = {
    preview: async (data: { fileContent?: string; rawRows?: Record<string, string>[] }): Promise<DataIntegrationPreviewResponse> => {
      return this.request<DataIntegrationPreviewResponse>('/data-integration/preview', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    previewFile: async (file: File, mapping?: Record<string, string>): Promise<DataIntegrationPreviewResponse> => {
      const formData = new FormData();
      formData.append('file', file);
      if (mapping) formData.append('mapping', JSON.stringify(mapping));
      return this.requestMultipart<DataIntegrationPreviewResponse>('/data-integration/preview', formData);
    },

    validate: async (data: { fileContent?: string; rawRows?: Record<string, string>[]; mapping?: Record<string, string> }): Promise<DataIntegrationValidationResponse> => {
      return this.request<DataIntegrationValidationResponse>('/data-integration/validate', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    validateFile: async (file: File, mapping?: Record<string, string>): Promise<DataIntegrationValidationResponse> => {
      const formData = new FormData();
      formData.append('file', file);
      if (mapping) formData.append('mapping', JSON.stringify(mapping));
      return this.requestMultipart<DataIntegrationValidationResponse>('/data-integration/validate', formData);
    },

    executeImport: async (data: { validRecords: Array<Record<string, string>>; fileName?: string; resolutions?: NameResolution[]; termId: string }): Promise<ImportExecutionResult> => {
      const response = await fetch(`${API_BASE_URL}/data-integration/execute-import`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string; invalidCount?: number; invalidRecords?: DataImportIssue[] };
        if (Array.isArray(body.invalidRecords)) {
          throw new DataImportError(
            body.error || `Import rejected by server-side validation`,
            Number(body.invalidCount ?? body.invalidRecords.length),
            body.invalidRecords
          );
        }
        this.rejectIfAuthExpired(response, body);
        throw buildRequestError(body, response.status);
      }

      return response.json() as Promise<ImportExecutionResult>;
    },

    getHistory: async (): Promise<DataIntegrationHistoryItem[]> => {
      return this.request<DataIntegrationHistoryItem[]>('/data-integration/history');
    },

    deleteHistory: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/data-integration/history/${id}`, {
        method: 'DELETE',
      });
    },

    downloadTemplate: async (): Promise<void> => {
      return this.downloadBinary('/data-integration/template', 'student-import-template.xlsx');
    },
  };

  // Academic Terms & Settings
  terms = {
    getAll: async (): Promise<AcademicTermRecord[]> => {
      return this.request<AcademicTermRecord[]>('/terms');
    },

    updateEnrollment: async (
      termId: string,
      studentId: string,
      data: { isEnrolled: boolean; reason: string }
    ): Promise<{ enrollmentId: string; isEnrolled: boolean; termId: string; termLabel: string }> => {
      return this.request(`/terms/${termId}/enrollments/${studentId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    carryOverPreviousSemester: async (termId: string): Promise<{
      termId: string;
      termLabel: string;
      previousTermId: string;
      previousTermLabel: string;
      createdCount: number;
      skippedExistingCount: number;
      skippedNoCourseCount: number;
    }> => {
      return this.request(`/terms/${termId}/enrollments/carry-over`, {
        method: 'POST',
      });
    },

    getPendingIdValidations: async (termId: string): Promise<{
      termId: string;
      termLabel: string;
      count: number;
      students: Array<{
        enrollmentId: string;
        studentId: string;
        schoolId: string;
        name: string;
        campus: string | null;
        course: string;
        yearLevel: string;
        section: string;
        reason: string | null;
        createdAt: string;
      }>;
    }> => {
      return this.request(`/terms/${termId}/enrollments/pending-id`);
    },

    bulkValidateSemesterIds: async (
      termId: string,
      studentIds: string[]
    ): Promise<{
      termId: string;
      termLabel: string;
      approvedCount: number;
      alreadyApprovedCount: number;
      missingCount: number;
      skippedCount: number;
      approvedStudentIds: string[];
      alreadyApprovedIds: string[];
      missingIds: string[];
      skippedIds: string[];
    }> => {
      return this.request(`/terms/${termId}/enrollments/validate-id`, {
        method: 'POST',
        body: JSON.stringify({ studentIds }),
      });
    },

    validateSemesterId: async (
      termId: string,
      studentId: string
    ): Promise<{
      enrollmentId: string;
      approvalStatus: 'APPROVED';
      isEnrolled: boolean;
      idValidatedAt: string | null;
      termId: string;
      termLabel: string;
      alreadyApproved?: boolean;
    }> => {
      return this.request(`/terms/${termId}/enrollments/${studentId}/validate-id`, {
        method: 'POST',
      });
    },

    activate: async (id: string): Promise<AcademicTermRecord> => {
      return this.request<AcademicTermRecord>(`/terms/${id}/activate`, {
        method: 'PATCH',
      });
    },

    create: async (
      input: Pick<AcademicTermRecord, 'academicYear' | 'term'> & { startDate?: Date; endDate?: Date }
    ): Promise<AcademicTermRecord> => {
      const body: Record<string, unknown> = { academicYear: input.academicYear, term: input.term };
      if (input.startDate) body.startDate = input.startDate.toISOString();
      if (input.endDate) body.endDate = input.endDate.toISOString();
      return this.request<AcademicTermRecord>('/terms', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },

    update: async (
      id: string,
      input: Partial<Pick<AcademicTermRecord, 'academicYear' | 'term' | 'isActive'>> & { startDate?: Date; endDate?: Date }
    ): Promise<AcademicTermRecord> => {
      const body: Record<string, unknown> = {};
      if (input.academicYear) body.academicYear = input.academicYear;
      if (input.term) body.term = input.term;
      if (input.isActive !== undefined) body.isActive = input.isActive;
      if (input.startDate) body.startDate = input.startDate.toISOString();
      if (input.endDate) body.endDate = input.endDate.toISOString();
      return this.request<AcademicTermRecord>(`/terms/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },

    delete: async (id: string): Promise<{ message: string }> => {
      return this.request<{ message: string }>(`/terms/${id}`, {
        method: 'DELETE',
      });
    },

    generateYear: async (academicYear: string): Promise<{ created: number; terms: AcademicTermRecord[] }> => {
      return this.request<{ created: number; terms: AcademicTermRecord[] }>('/terms/generate-year', {
        method: 'POST',
        body: JSON.stringify({ academicYear }),
      });
    },
  };

  // Settings (Admin requirement definitions)
  settings = {
    getRequirements: async (): Promise<RequirementDefinitionItem[]> => {
      return this.request<RequirementDefinitionItem[]>('/settings/requirements');
    },

    getGlobalRequirements: async (): Promise<RequirementDefinitionItem[]> => {
      return this.request<RequirementDefinitionItem[]>('/settings/requirements/global');
    },

    createRequirement: async (data: CreateRequirementDefinitionPayload): Promise<RequirementDefinitionItem> => {
      return this.request<RequirementDefinitionItem>('/settings/requirements', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateRequirement: async (id: string, data: UpdateRequirementDefinitionPayload): Promise<RequirementDefinitionItem> => {
      return this.request<RequirementDefinitionItem>(`/settings/requirements/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteRequirement: async (id: string, force?: boolean): Promise<{ message: string; id: string }> => {
      const query = force ? '?force=true' : '';
      return this.request<{ message: string; id: string }>(`/settings/requirements/${id}${query}`, {
        method: 'DELETE',
      });
    },

    getStaff: async (): Promise<StaffAccountItem[]> => {
      return this.request<StaffAccountItem[]>('/settings/staff');
    },

    createStaff: async (data: CreateStaffAccountPayload): Promise<StaffAccountItem> => {
      return this.request<StaffAccountItem>('/settings/staff', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateStaff: async (id: string, data: UpdateStaffAccountPayload): Promise<StaffAccountItem> => {
      return this.request<StaffAccountItem>(`/settings/staff/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    resetStaffPassword: async (id: string, newPassword: string): Promise<{ message: string; loginId: string }> => {
      return this.request<{ message: string; loginId: string }>(`/settings/staff/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
    },

    getPrograms: async (): Promise<Array<{ id: string; code: string; name: string; isActive: boolean }>> => {
      return this.request<Array<{ id: string; code: string; name: string; isActive: boolean }>>('/settings/programs');
    },

    createProgram: async (data: { code: string; name: string }): Promise<{ id: string; code: string; name: string; isActive: boolean }> => {
      return this.request<{ id: string; code: string; name: string; isActive: boolean }>('/settings/programs', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateProgram: async (id: string, data: { code?: string; name?: string; isActive?: boolean }): Promise<{ id: string; code: string; name: string; isActive: boolean }> => {
      return this.request<{ id: string; code: string; name: string; isActive: boolean }>(`/settings/programs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteProgram: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/settings/programs/${id}`, {
        method: 'DELETE',
      });
    },

    // Public: also used by the student self-registration form.
    getSections: async (): Promise<Array<{ id: string; name: string; isActive: boolean }>> => {
      return this.request<Array<{ id: string; name: string; isActive: boolean }>>('/settings/sections');
    },

    createSection: async (data: { name: string }): Promise<{ id: string; name: string; isActive: boolean }> => {
      return this.request<{ id: string; name: string; isActive: boolean }>('/settings/sections', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateSection: async (id: string, data: { name?: string; isActive?: boolean }): Promise<{ id: string; name: string; isActive: boolean }> => {
      return this.request<{ id: string; name: string; isActive: boolean }>(`/settings/sections/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteSection: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/settings/sections/${id}`, {
        method: 'DELETE',
      });
    },

    // Public: also used by the student self-registration form.
    getYearLevels: async (): Promise<Array<{ id: string; name: string; order: number; isActive: boolean }>> => {
      return this.request<Array<{ id: string; name: string; order: number; isActive: boolean }>>('/settings/year-levels');
    },

    createYearLevel: async (data: { name: string; order?: number }): Promise<{ id: string; name: string; order: number; isActive: boolean }> => {
      return this.request<{ id: string; name: string; order: number; isActive: boolean }>('/settings/year-levels', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateYearLevel: async (id: string, data: { name?: string; order?: number; isActive?: boolean }): Promise<{ id: string; name: string; order: number; isActive: boolean }> => {
      return this.request<{ id: string; name: string; order: number; isActive: boolean }>(`/settings/year-levels/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteYearLevel: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/settings/year-levels/${id}`, {
        method: 'DELETE',
      });
    },

    getAcademicYears: async (): Promise<Array<{ id: string; year: string; isActive: boolean }>> => {
      return this.request<Array<{ id: string; year: string; isActive: boolean }>>('/settings/academic-years');
    },

    createAcademicYear: async (data: { year: string }): Promise<{ id: string; year: string; isActive: boolean }> => {
      return this.request<{ id: string; year: string; isActive: boolean }>('/settings/academic-years', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateAcademicYear: async (id: string, data: { year?: string; isActive?: boolean }): Promise<{ id: string; year: string; isActive: boolean }> => {
      return this.request<{ id: string; year: string; isActive: boolean }>(`/settings/academic-years/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteAcademicYear: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/settings/academic-years/${id}`, {
        method: 'DELETE',
      });
    },
  };

  // Database Backups
  backups = {
    list: async (): Promise<BackupRecordItem[]> => {
      return this.request<BackupRecordItem[]>('/backups');
    },

    createManual: async (): Promise<BackupRecordItem> => {
      return this.request<BackupRecordItem>('/backups/manual', { method: 'POST' });
    },

    restore: async (id: string, dryRun: boolean): Promise<BackupRestoreResponse> => {
      return this.request<BackupRestoreResponse>(`/backups/${id}/restore?dryRun=${dryRun}`, { method: 'POST' });
    },

    getSchedule: async (): Promise<BackupScheduleResponse> => {
      return this.request<BackupScheduleResponse>('/backups/schedule');
    },

    updateSchedule: async (data: {
      enabled?: boolean;
      frequency?: string;
      cleanupRule?: string;
    }): Promise<BackupScheduleResponse> => {
      return this.request<BackupScheduleResponse>('/backups/schedule', {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },

    runScheduledBackup: async (): Promise<BackupRecordItem & { retentionPruned?: number; nextRunAt?: string }> => {
      return this.request<BackupRecordItem & { retentionPruned?: number; nextRunAt?: string }>('/backups/schedule/run', {
        method: 'POST',
      });
    },
  };

  // Organization Archive documents
  documents = {
    list: async (): Promise<ArchiveDocumentItem[]> => {
      return this.request<ArchiveDocumentItem[]>('/documents');
    },

    upload: async (file: File, extra?: { category?: string; description?: string }): Promise<ArchiveDocumentItem> => {
      const formData = new FormData();
      formData.append('file', file);
      if (extra?.category) formData.append('category', extra.category);
      if (extra?.description) formData.append('description', extra.description);
      return this.requestMultipart<ArchiveDocumentItem>('/documents', formData);
    },

    download: (id: string): Promise<void> => {
      return this.downloadBinary(`/documents/${id}/download`, 'document');
    },

    verify: async (id: string): Promise<ArchiveDocumentItem> => {
      return this.request<ArchiveDocumentItem>(`/documents/${id}/verify`, { method: 'PATCH' });
    },

    remove: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/documents/${id}`, { method: 'DELETE' });
    },

    publishImport: async (batchId: string): Promise<ArchiveDocumentItem> => {
      return this.request<ArchiveDocumentItem>('/documents/publish-import', {
        method: 'POST',
        body: JSON.stringify({ batchId }),
      });
    },
  };

  // Student Handbooks, Guidelines & Templates
  guidelines = {
    list: async (category?: string): Promise<StudentGuidelineItem[]> => {
      const query = category ? `?category=${encodeURIComponent(category)}` : '';
      return this.request<StudentGuidelineItem[]>(`/guidelines${query}`);
    },

    upload: async (
      file: File,
      extra?: { title?: string; category?: string; description?: string }
    ): Promise<StudentGuidelineItem> => {
      const formData = new FormData();
      formData.append('file', file);
      if (extra?.title) formData.append('title', extra.title);
      if (extra?.category) formData.append('category', extra.category);
      if (extra?.description) formData.append('description', extra.description);
      return this.requestMultipart<StudentGuidelineItem>('/guidelines', formData);
    },

    remove: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/guidelines/${id}`, { method: 'DELETE' });
    },

    download: (id: string, fallbackName = 'guideline.pdf'): Promise<void> => {
      return this.downloadBinary(`/guidelines/${id}/download`, fallbackName);
    },
  };

  // In-app notifications
  notifications = {
    list: async (limit = 50): Promise<NotificationListResponse> => {
      return this.request<NotificationListResponse>(`/notifications?limit=${limit}`);
    },

    markRead: async (id: string): Promise<AppNotification> => {
      return this.request<AppNotification>(`/notifications/${id}/read`, { method: 'PATCH' });
    },

    markAllRead: async (): Promise<{ message: string; updated: number }> => {
      return this.request<{ message: string; updated: number }>('/notifications/read-all', { method: 'POST' });
    },

    remove: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/notifications/${id}`, { method: 'DELETE' });
    },
  };

  // Security
  security = {
    getCspViolations: async (): Promise<CspViolationListResponse> => {
      return this.request<CspViolationListResponse>('/security/csp-violations');
    },
  };

  // Reports & Analytics
  reports = {
    getSummary: async (params?: { termId?: string; allTerms?: boolean }): Promise<ReportsSummaryResponse> => {
      const query = params?.allTerms
        ? '?allTerms=true'
        : params?.termId
          ? `?${new URLSearchParams({ termId: params.termId }).toString()}`
          : '';
      return this.request<ReportsSummaryResponse>(`/reports/summary${query}`);
    },

    getAnalytics: async (params?: { termId?: string; allTerms?: boolean }): Promise<ClearanceAnalytics> => {
      const query = params?.allTerms
        ? '?allTerms=true'
        : params?.termId
          ? `?${new URLSearchParams({ termId: params.termId }).toString()}`
          : '';
      return this.request<ClearanceAnalytics>(`/reports/analytics${query}`);
    },

    getDecisionSupport: async (): Promise<DecisionSupportData> => {
      return this.request<DecisionSupportData>('/reports/decision-support');
    },

    exportXlsx: async (params?: { termId?: string; allTerms?: boolean }): Promise<void> => {
      const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const query = params?.allTerms
        ? '?allTerms=true'
        : params?.termId
          ? `?${new URLSearchParams({ termId: params.termId }).toString()}`
          : '';
      return this.downloadBinary(`/reports/export${query}`, `osas-sas-report-${dateStamp}.xlsx`);
    },

    getLedgers: async (params?: { termId?: string; allTerms?: boolean }): Promise<ReportLedgersResponse> => {
      const query = params?.allTerms
        ? '?allTerms=true'
        : params?.termId
          ? `?${new URLSearchParams({ termId: params.termId }).toString()}`
          : '';
      return this.request<ReportLedgersResponse>(`/reports/ledgers${query}`);
    },

    getRecentActivity: async (limit?: number): Promise<RecentActivityItem[]> => {
      const query = limit ? `?limit=${limit}` : '';
      return this.request<RecentActivityItem[]>(`/reports/activity${query}`);
    },

    getImportBatches: async (): Promise<ReportLedgerImport[]> => {
      return this.request<ReportLedgerImport[]>('/reports/import-batches');
    },

    getImportBatch: async (id: string): Promise<ImportBatchDetailResponse> => {
      return this.request<ImportBatchDetailResponse>(`/reports/import-batches/${id}`);
    },

    deleteMembership: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/reports/ledgers/memberships/${id}`, { method: 'DELETE' });
    },

    deleteSubmission: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/reports/ledgers/submissions/${id}`, { method: 'DELETE' });
    },

    deleteClearance: async (id: string): Promise<{ message: string; id: string }> => {
      return this.request<{ message: string; id: string }>(`/reports/ledgers/clearances/${id}`, { method: 'DELETE' });
    },

    getAttendanceCompliance: async (studentId: string): Promise<Record<string, unknown>> => {
      return this.request<Record<string, unknown>>(`/reports/attendance-compliance/${studentId}`);
    },

    getBatchAttendanceCompliance: async (studentIds: string[]): Promise<Record<string, unknown>> => {
      return this.request<Record<string, unknown>>('/reports/attendance-compliance/batch', {
        method: 'POST',
        body: JSON.stringify({ studentIds }),
      });
    },
  };

  // Calendar
  calendar = {
    getEvents: async (params?: { year?: number; month?: number; type?: string }): Promise<CalendarEventItem[]> => {
      const query = params
        ? `?${new URLSearchParams(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))).toString()}`
        : '';
      return this.request<CalendarEventItem[]>(`/calendar${query}`);
    },

    createEvent: async (data: { title: string; time: string; location: string; date: string; type?: string; color?: string; orgId?: string; requirementId?: string | null; targetCourse?: string | null }): Promise<CalendarEventItem> => {
      return this.request<CalendarEventItem>('/calendar/events', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateEvent: async (id: string, data: Partial<{ title: string; time: string; location: string; date: string; type: string; color: string; orgId: string; requirementId: string | null; targetCourse: string | null }>): Promise<CalendarEventItem> => {
      return this.request<CalendarEventItem>(`/calendar/events/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteEvent: async (id: string): Promise<void> => {
      const url = `${API_BASE_URL}/calendar/events/${id}`;
      const response = await fetch(url, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });
      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
        this.rejectIfAuthExpired(response, errorData);
        throw buildRequestError(errorData, response.status);
      }
    },

    importAttendance: async (eventId: string, file: File): Promise<AttendanceImportResult> => {
      const formData = new FormData();
      formData.append('file', file);
      return this.requestMultipart<AttendanceImportResult>(
        `/calendar/events/${eventId}/attendance/import`,
        formData
      );
    },

    getAttendanceCompliance: async (termId?: string): Promise<AttendanceComplianceResult> => {
      const query = termId ? `?${new URLSearchParams({ termId }).toString()}` : '';
      return this.request<AttendanceComplianceResult>(`/calendar/attendance/compliance${query}`);
    },
  };
}

export const api = new ApiClient();
