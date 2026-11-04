# System Review and Future Implementation Roadmap

Date: 2026-10-27
System: OMSCSync (University Student Affairs Clearance & Requirements Management System)

---

## Part 1: Comprehensive System Review

This section reviews the current implementation of OMSCSync against the operational questions and requirements raised.

### 1. Account Creation and Organization Membership Association

- Current Behavior:
  - Organization Accounts: When an organization is created by an administrator, the backend generates an account (`loginId: "ORG-" + orgCode`) linked to the `Organization` record via `userId` (see `server/src/routes/organizations.routes.ts:107-125`).
  - Student Accounts: Created either by manual entry (`POST /api/v1/students` in `server/src/routes/students.routes.ts:598-634`) or by batch spreadsheet import (`server/src/routes/dataIntegration.routes.ts`). The student's academic profile (`Profile` model) stores `course`, `department`, `yearLevel`, and `section`.
  - Clearance Mapping: `RuleEngineService.syncStudentRequirements` (in `server/src/services/ruleEngine.service.ts:82-100`) automatically maps administrative and course-specific clearances (e.g., BSIT gets PADC and IT Club; BEEd gets YMO and Edu Club; all get SSG, Guidance, Medical, Library).
  - Explicit Org Membership Gap: General student accounts are not automatically added to the `OrgMembership` table (`prisma/schema.prisma:177-191`). Org membership is only linked when an org officer or admin manually executes `POST /api/v1/organizations/:id/members` (`server/src/routes/organizations.routes.ts:680-725`).
- Assessment: Course-based clearance operates deterministically, but club/org roster membership requires manual insertion or a default rule based on student course.

---

### 2. ACC: SAS Staff Accounts and Redundancy

- Current Behavior:
  - Role Hierarchy: `UserRole` enum (`prisma/schema.prisma:11-16`) supports `STUDENT`, `ORGANIZATION`, `ADMIN`, and `SUPERADMIN`.
  - Multiple Staff Support: The backend architecture supports multiple admin accounts. Every action (data import, requirement verification, manual enrollment, backup) logs the exact `actorId` in `AuditLog` (`prisma/schema.prisma:279-291`).
  - Gap: The current deployment seeds one default administrator account (`admin` / `ADM555SUPV`). There is currently no UI in `src/views/admin/Settings.tsx` to invite or provision individual SAS personnel credentials with distinct administrative privileges or deactivation toggles.
- Assessment: Multi-account capability exists at the schema and route levels, but requires an admin staff management sub-module to avoid credential sharing.

---

### 3. ORG: Organization Processes, Financials, and Templates

- Financial Reports:
  - Current state: Document uploads exist in `ArchiveDocument` (`prisma/schema.prisma:317-345`) and `server/src/routes/documents.routes.ts`. However, categories are free-form strings (`Student Government`, `Academic`, etc.).
  - Gap: No dedicated financial liquidation or quarterly report category with structured metadata (fiscal period, amount liquidating, receipts checklist, review status).
- Process Discovery (Interviews):
  - Current SAS workflow combines clearance verification and formal document archiving. An interview ritual with campus org heads is needed to standardize document types (Activity Proposals, Board Resolutions, Financial Statements, Attendance Sheets).
- Document Templates:
  - Current state: `StudentGuideline` was introduced (`server/src/routes/guidelines.routes.ts:1-206`) for institutional handbooks and policies.
  - Required addition: A downloadable standard template library where organizations can fetch official .xlsx/.docx forms before submitting.
- Calendar Visibility Scoping:
  - Current state: In `server/src/routes/calendar.routes.ts:236-246`, when an organization user queries events, `where.OR = [{ type: { in: CAMPUS_WIDE_TYPES } }, { orgId: org.id }]`. Other organizations' private events are already hidden from peer organizations.
  - Gap: Students only see campus-wide events (`MANDATORY`, `ADMINISTRATIVE`). They cannot see events hosted by organizations they belong to. Furthermore, event creation lacks an explicit "Target Audience / Visibility" selector.
- Purpose of the Report Center:
  - The Report Center (`src/views/admin/Report.tsx` and `server/src/routes/reports.routes.ts`) serves as SAS's central audit and accreditation ledger.
  - Primary functions:
    1. Grand Table Records: Complete ledgers of students, rosters, memberships, violations, documents, clearances, and imports.
    2. Accreditation Metrics: Clearance rates across departments for CHED/Institutional Quality Assurance.
    3. Document Verification: Validating submitted organization files and spreadsheets.
    4. Compliance Export: Generating signed PDF and Excel reports for administration.

---

### 4. ADMIN: Operations, Group Deletion, Calendar Validation, and Attendance

- Admin Operations:
  - Meaning: Located in `src/views/admin/Overview.tsx:229-285`, this dashboard tracks operational metrics (overall clearance rate, average review turnaround time, pending clearance bottlenecks).
  - Importance: Enables proactive monitoring to prevent enrollment and graduation delays caused by unverified requirements.
- Missing "Remove Group" Feature:
  - Current state: `src/views/admin/OrgManagement.tsx:115-121` has an `Add Group` modal, but no delete or deactivate option in the table actions (`src/views/admin/OrgManagement.tsx:193-199`).
  - Cause: Organizations have relational foreign key constraints (`OrgMembership`, `StudentViolation`, `CalendarEvent`, `ArchiveDocument`, `RequirementDefinition`). Hard deleting an organization breaks data integrity.
  - Solution: Provide a soft-deactivate toggle (`status = INACTIVE`) alongside a safe delete route with dependency checks.
- Calendar Past-Date Validation:
  - Defect: In `server/src/routes/calendar.routes.ts:260-280`, `POST /api/v1/calendar/events` parses the date via `parseDate(date)` but does not validate `if (parsedDate < startOfToday)`.
  - Frontend gap: `src/views/admin/Calendar.tsx` date inputs do not define a minimum date constraint (`min={today}`).
- Student Event Attendance Tracking:
  - Current state: The data model already contains `EventAttendance` (`prisma/schema.prisma:392-408`), and endpoints exist (`POST /api/v1/calendar/events/:id/attendance` and `POST /api/v1/calendar/events/:id/attendance/import` in `server/src/routes/calendar.routes.ts:587-750`).
  - Gap: Attendance records are not currently linked to automatic clearance requirement fulfillment (e.g., attending the General Assembly does not automatically mark `req_assembly` as CLEARED).

---

### 5. STUDENT: Account Provisioning Lifecycle

- Current Behavior:
  - Account Generation: There is no public student self-registration endpoint in `server/src/routes/auth.routes.ts`.
  - Master Provisioning: SAS Admin provisions student accounts in bulk via registrar/SIS spreadsheets in `server/src/routes/dataIntegration.routes.ts` or manual student registration in `server/src/routes/students.routes.ts:580-645`.
  - Credential Delivery: Students receive initial credentials (`loginId: schoolId`, default initial password), which they must update upon first authentication via `PUT /api/v1/auth/password`.
- Assessment: This architecture ensures that only officially enrolled students exist in the system, preventing unauthorized accounts.

---

## Part 2: Future Implementation Roadmap

| Priority | Feature / Work Item | Component / File | Specific Lines | Technical Requirements | Status |
|---|---|---|---|---|---|
| High | Calendar Past Date Validation | `server/src/routes/calendar.routes.ts` & `src/views/admin/Calendar.tsx` | Lines 177-185, 285-288, 431-434 | Add check rejecting event dates before start of current day (`parsedDate < todayStart`). Add `min` constraint on UI date picker. | COMPLETED |
| High | Organization Deactivation / Remove Group | `server/src/routes/organizations.routes.ts` & `src/views/admin/OrgManagement.tsx` | Lines 153-270 in routes, `OrgManagement.tsx` | Implement `DELETE /api/v1/organizations/:id` with dependency check (block if active requirements or members exist unless force is specified, or toggle `status: INACTIVE`). Add UI modal with Deactivate vs Delete options. | COMPLETED |
| High | Organization Directory Remove / Deactivate UI | `src/views/admin/OrgManagement.tsx` | Lines 193-200 | Add "Deactivate" / "Remove" button in table actions with confirmation modal. | COMPLETED |
| Medium | Automatic Default Org Membership on Account Creation | `server/src/services/ruleEngine.service.ts` | After Line 100 | When creating a student with course BSIT, automatically link active membership to PADC and SSG in `OrgMembership`. | COMPLETED |
| Medium | Multiple SAS Staff Account Management UI | `src/views/admin/Settings.tsx` & `server/src/routes/settings.routes.ts` | Settings View | Create SAS Staff directory tab: list staff users, invite new staff member, reset credentials, deactivate staff account. | COMPLETED |
| Medium | Financial Report Category & Document Metadata | `prisma/schema.prisma` & `server/src/routes/documents.routes.ts` | Lines 328-335 | Add structured metadata fields (`fiscalYear`, `reportType`, `totalAmount`, `status`) to `ArchiveDocument`. Add financial review filter in Report Center. |
| Medium | Downloadable Document Templates | `src/views/org/Uploads.tsx` & `server/src/routes/guidelines.routes.ts` | Uploads View | Extend `StudentGuideline` / document storage to support org document templates (.xlsx, .docx) available for download in Org portal. | COMPLETED |
| Medium | Event Attendance Automated Clearance Rule | `server/src/routes/calendar.routes.ts` & `ruleEngine.service.ts` | Lines 620-650 | If an event is marked as mandatory with an associated requirement definition, marking attendance as `PRESENT` auto-clears the requirement. | COMPLETED |
| Low | Student Event View Scoped by Membership | `server/src/routes/calendar.routes.ts` | Lines 244-246 | Allow students to view organization events for organizations where they hold active membership (`OrgMembership`). | COMPLETED |

---

## Part 3: Verification & Quality Assurance Strategy

1. Automated Tests:
   - Run integration test suite: `npm test` or `npx vitest run server/src/__tests__/core-api.test.ts`.
   - Add new tests in `server/src/__tests__/calendar.test.ts` verifying rejection of past event dates.
   - Add tests in `server/src/__tests__/organizations.test.ts` for soft-deletion and dependency checking.
2. Type Safety and Build:
   - Run `npm run build` (`prisma generate`, `tsc -b`, `vite build`).
   - Run `npm run lint`.
