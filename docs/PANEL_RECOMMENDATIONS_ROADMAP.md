# OMSCSync: SAS Pre-Processing & Records Support System
## Panel Recommendations Checklist & Implementation Roadmap

> **Document Type:** System Scope Expansion & Research Action Plan  
> **Target Audience:** Development Team, Thesis Panel, SAS Office, MIS Office  
> **Date:** September 2026  

---

## 1. Executive Summary & Problem Realignment

Based on the research panel recommendations, **OMSCSync** is transitioning from a clearance-focused tool into an **Integrated Student Affairs and Services (SAS) Pre-Processing and Records Validation Support System**.

### Primary Paradigm Shift
- **Not an Appointment System:** The system is explicitly designed as a **pre-processing support system** that assists SAS staff in organizing, checking, and validating student-related records *prior* to official in-office transactions and service issuance.
- **Centralized SAS Data Hub:** Integrates student profiles, enrollment verifications, organization affiliations, disciplinary records, and institutional event attendance.
- **Decision-Support Engine:** Automates rule-based validation (e.g., Good Moral Certificate eligibility checks) and provides administrative analytics for proactive SAS monitoring.

---

## 2. Research Panel Recommendations vs. Codebase Audit

| # | Panel Recommendation Item | Current OMSCSync Status | Planned Action & Architecture Touchpoint |
|---|---|---|---|
| 1 | **Broaden Scope Beyond Clearance** | Focused on clearance checklists | Expand schema and UI to encompass full SAS records and transactions |
| 2 | **Violation Records & Disciplinary Tracking** | Not present | Create `StudentViolation` model, service, and admin interface |
| 3 | **Good Moral Rule-Based Eligibility Indicator** | Not present | Implement deterministic rule engine: `evaluateGoodMoralEligibility()` |
| 4 | **SAS Office Verification & Rule Approval** | Hardcoded course rules | Configurable rule sets requiring formal SAS Director sign-off |
| 5 | **System Scope Clarification (Subordinate Units)** | Unclarified in docs | Document coverage of SAS units (Guidance, Disciplinary, Student Org, Sports) |
| 6 | **Rule Engine Architecture Definition** | Embedded in service layer | Formalize client/server rule execution boundaries and criteria |
| 7 | **Review Real SAS Data Sources & Forms** | Generic sample fields | Align database schema with actual SAS intake sheets and registry forms |
| 8 | **Analytics & Visual Decision Support** | Single weekly sign-off chart | Add multi-dimensional analytics: violations, attendance rates, bottlenecks |
| 9 | **Reframe Background: Pre-Processing System** | Framed as clearance automation | Update thesis background, methodology, and functional descriptions |
| 10 | **MIS Office Coordination & Deployment Plan** | Standalone dev deployment | Technical integration protocol, authentication standard, deployment architecture |
| 11 | **Student Organization Indicator** | Schema has `OrgMembership`, hidden in UI | Add visible badges and filters across student lists and profile views |
| 12 | **Student Name Inconsistencies & Aliases** | Exact string matching | Implement sanitization, alias resolution, and fuzzy discrepancy matching |
| 13 | **Enrollment-Related Data Ingestion** | Generic status field | Dedicated `EnrollmentRecord` tracking regular/irregular/term status |
| 14 | **Event Attendance Tracking** | Event calendar without logs | Add `EventAttendance` model, kiosk/scan check-in, and student history |

---

## 3. Comprehensive Feature Checklist

### Phase A: Data Modeling & Schema Expansion (Prisma / Database)
> **Status (2026-09-17):** A1–A5 complete. A5 confirmed done — `normalizedName` + `aliasList` exist on `Profile` (`prisma/schema.prisma:145-146`) and the import flow populates both (create, rename, alias add).

- [x] **A1. Disciplinary & Violation Module**
  - [x] Define enum `ViolationSeverity` (`MINOR`, `MODERATE`, `MAJOR`, `GRAVE`).
  - [x] Define enum `ViolationStatus` (`PENDING_REVIEW`, `RESOLVED`, `ACTIVE_RECORD`, `DISMISSED`, `EXPUNGED`).
  - [x] Create table `student_violations`:
    - `id` (UUID, Primary Key)
    - `studentId` (Foreign Key to `User`)
    - `caseNumber` (String, Unique)
    - `incidentDate` (DateTime)
    - `offenseTitle` (String)
    - `description` (Text)
    - `severity` (ViolationSeverity)
    - `status` (ViolationStatus)
    - `sanctionDetails` (Text, Nullable)
    - `appealStatus` (String, Nullable)
    - `encodedById` (Foreign Key to `User`)
    - `createdAt`, `updatedAt`
- [x] **A2. Good Moral Eligibility Schema & Flags**
  - [x] Define enum `GoodMoralStatus` (`ELIGIBLE`, `REQUIRES_INTERVIEW`, `DISQUALIFIED`, `IN_SETTLEMENT`).
  - [x] Add optional `goodMoralCachedStatus` or real-time computed structure in API. — real-time computed via `evaluateGoodMoralEligibility` + `goodMoralStatus` field on `Profile`
- [x] **A3. Event Attendance Record Model**
  - [x] Define enum `AttendanceStatus` (`PRESENT`, `LATE`, `EXCUSED`, `ABSENT`).
  - [x] Create table `event_attendance`:
    - `id` (UUID, Primary Key)
    - `eventId` (Foreign Key to `CalendarEvent`)
    - `studentId` (Foreign Key to `User`)
    - `checkInTime` (DateTime)
    - `checkInMethod` (`MANUAL`, `BARCODE_SCAN`, `CSV_IMPORT`)
    - `status` (AttendanceStatus)
    - Unique constraint on `[eventId, studentId]`
- [x] **A4. Formalized Enrollment History Model**
  - [x] Define enum `EnrollmentType` (`REGULAR`, `IRREGULAR`, `TRANSFEREE`, `RETURNEE`, `SHIFTER`).
  - [x] Create table `enrollment_records`: — `verifiedAt` not yet present; add when the SAS verification step lands
    - `id` (UUID, Primary Key)
    - `studentId` (Foreign Key to `User`)
    - `termId` (Foreign Key to `AcademicTerm`)
    - `course` (String)
    - `yearLevel` (String)
    - `section` (String)
    - `unitsEnrolled` (Int)
    - `enrollmentType` (EnrollmentType)
    - `isEnrolled` (Boolean)
    - `verifiedAt` (DateTime, Nullable)
- [x] **A5. Student Name Variations & Normalization**
  - [x] Add `normalizedName` (lowercased, stripped punctuation) to `Profile`. — `Profile.normalizedName`; computed via `computeNormalizedName` on import create, name update, and layer update
  - [x] Support `aliasList` / previous names in `Profile` for matching cross-departmental records. — `Profile.aliasList` (Json); populated by `Update Profile Name` (old name preserved) and `Keep Both as Alias` (file name appended)

---

### Phase B: Backend Services & Rule Validation Engine (Express)
> **Status (2026-09-17):** B1–B4 complete. B3 discrepancy *detection* (Dice similarity) + interactive resolution UI (`485a80b`). B4 compliance-rate calculations live — `computeAttendanceCompliance` (`attendance.service.ts`) returns per-student + per-org rates at `GET /api/v1/calendar/attendance/compliance` (admin + org, org-scoped).

- [x] **B1. Disciplinary Management Service (`violations.service.ts` & `violations.routes.ts`)** — implemented in `violations.routes.ts` (no separate service file)
  - [x] Create, update, resolve, and expunge student violation entries.
  - [x] Role-based security check: strictly SAS Admin / Officer authorized. — `ADMIN` + `ORGANIZATION` (org auto-scoped; orgs may not delete)
  - [x] Comprehensive audit logging on every disciplinary record modification.
- [x] **B2. Good Moral Validation Engine (`ruleEngine.service.ts`)** — implemented, `RuleEngineService.evaluateGoodMoralEligibility` (with unit tests)
  - [x] Function `evaluateGoodMoralEligibility(studentId: string, termId?: string)`:
    - Checks for unresolved violations.
    - Evaluates severity thresholds agreed upon by the SAS Director (e.g., any `MAJOR`/`GRAVE` offense blocks issuance; resolved `MINOR` offenses require community service proof).
    - Checks for pending clearance hold tags.
    - Generates a structured response:
      ```json
      {
        "isEligible": false,
        "status": "REQUIRES_INTERVIEW",
        "flags": ["Pending disciplinary action for Case #2026-012"],
        "activeViolationsCount": 1,
        "recommendedAction": "Refer to SAS Guidance/Discipline Office for clearance interview."
      }
      ```
- [ ] **B3. Advanced Name Normalization & Deduplication (`dataIntegration.service.ts`)**
  - [x] Implement string similarity algorithm (e.g., Levenshtein distance / Jaro-Winkler) for imported records. — bigram Dice similarity on import validation
  - [x] Detect discrepancies like:
    - `"DE LA CRUZ, JUAN"` vs `"DELA CRUZ, JUAN JR."`
    - Inconsistent middle initials or typos in student ID numbers.
  - [x] Provide an interactive "Discrepancy Resolution" preview during batch import. — done (C4)
- [ ] **B4. Event Attendance Service (`attendance.service.ts` & `calendar.routes.ts`)**
  - [x] Endpoints for bulk attendance upload via CSV. — `POST /calendar/events/:id/attendance` accepts a batch `attendees` array
  - [x] Single student check-in endpoint for SAS desk/event scanners. — same route, `studentId` single record
  - [x] Attendance compliance rate calculations per student and per recognized organization. — `computeAttendanceCompliance` (`attendance.service.ts:49`): per-student (campus-wide events, PRESENT/LATE) + per-org (own events ÷ members×events) rows at `GET /api/v1/calendar/attendance/compliance`; consumed by the Analytics Organization Engagement matrix; tests in `core-api.test.ts`

---

### Phase C: Staff Interface & Decision Support (React SPA)
> **Status (2026-09-17):** C1–C4 complete and pushed to prod (`17c55e8`, `a09fe40`, `485a80b`). C2 was already done. C3 added real decision-support charts (violations heatmap, good-moral metrics, org engagement, bottleneck turnaround). C4 added per-row name-mismatch quick actions (Update Profile Name / Keep Both as Alias / Flag for SAS Review) to the import pre-flight modal, plus server-side resolution + audit entries.
- [x] **C1. Student Detail View Enhancements (`StudentDetail.tsx`)**
  - [x] **Good Moral Eligibility Banner:** Dynamic status card at top of profile with instant visual indicator (Green/Yellow/Red) and one-click "Generate Evaluation Summary".
  - [x] **Disciplinary & Case History Tab:** Dedicated timeline of violations, sanction status, and hearing notes.
  - [x] **Organization Indicator Chips:** Visual badges showing registered student organizations, leadership roles (President, Officer, Member), and active standing.
  - [x] **Event Attendance Log:** History of student attendance in mandatory school events and SAS assemblies.
- [x] **C2. Student Management Table Filters (`StudentManagement.tsx`)**
  - [x] Add filter by:
    - Good Moral Status (`Eligible`, `Requires Interview`, `In Settlement`, `Disqualified`).
    - Disciplinary Standing (`Clean Record`, `With Past Record`, `Active Sanction`).
    - Organization Affiliation (Dynamic registered organizations list + None).
    - Enrollment Type (`Regular`, `Irregular`, `Transferee`, `Shifter`, `Returnee`, `Not Enrolled`).
- [x] **C3. SAS Decision Support Analytics Dashboard (`Analytics.tsx` & `Report.tsx`)**
  - [x] **Violation Heatmap / Distribution:** Breakdown of offenses across departments and year levels. — `GET /reports/decision-support` → `computeDecisionSupport` (`decisionSupport.service.ts`)
  - [x] **Good Moral Pre-Screening Metrics:** Total applicants, automatic passes vs. manual interview referrals. — real-time via rule engine + auto-pass rate
  - [x] **Organization Engagement Matrix:** Attendance percentages across mandatory campus assemblies. — from attendance compliance (item 1)
  - [x] **Operational Bottleneck Report:** Average turnaround time for requirement validation and transaction clearance. — avg hours/days by category + fastest/slowest category
- [x] **C4. Data Import Discrepancy Modal (`DataIntegration.tsx`)**
  - [x] Visual alert highlighting students with name differences between imported registrar sheets and system profiles. — rendered per row in the import pre-flight modal
  - [x] Quick-action buttons: `Update Profile Name`, `Keep Both as Alias`, or `Flag for SAS Review`. — per-row selector; UPDATE/ALIAS applied in-transaction (`executeBatchImport`), FLAG excluded + audited (`NAME_DISCREPANCY_FLAGGED`), old name kept in `aliasList`; unresolved mismatches still block with 400

---

### Phase D: Institutional Coordination & Research Documentation
> **Status (2026-09-17):** D3 drafted (`docs/MIS_INTEGRATION_BLUEPRINT.md`). D1/D2 remain external — they require the actual thesis manuscript and SAS Director coordination. 6-week runway to late-Oct defense.
- [ ] **D1. Thesis Manuscript Realignment**
  - [ ] Revise Chapter 1 (Background and Objectives) to focus on the pre-processing and validation problem within the SAS office.
  - [ ] Define the distinct operational boundaries of the SAS office versus Registrar and Accounting.
- [ ] **D2. SAS Office Policy Validation Form**
  - [x] Draft the structured validation form with current parameters for Director confirmation (`docs/SAS_POLICY_VALIDATION_FORM.md`).
  - [ ] Conduct a structured validation interview with the SAS Director (use the draft form; sign-off freezes the rules).
  - [ ] Document and freeze the formal rule parameters for Good Moral eligibility (→ translate to configurable rule set).
- [ ] **D3. MIS Office Technical Integration Blueprint**
  - [x] Prepare technical brief detailing API payloads, security mechanisms (JWT, Neon Postgres RBAC, audit logging), and server deployment specs. — `docs/MIS_INTEGRATION_BLUEPRINT.md`

---

## 4. Implementation Roadmap & Timeline

```mermaid
gantt
    title OMSCSync SAS System Expansion Schedule
    dateFormat  YYYY-MM-DD
    section Phase 1: Core Schema & Rules
    Database Schema Extensions (Violations, Attendance, Enrollment) :done, 2026-09-09, 5d
    Good Moral Rule Engine Implementation :active, 2026-09-14, 5d
    section Phase 2: Backend APIs & Data Hygiene
    Disciplinary & Attendance API Routes :2026-09-19, 6d
    Fuzzy Name Matching & Data Normalization :done, 2026-09-25, 5d
    section Phase 3: Frontend & Analytics
    Student Profile Indicators & Good Moral Banner :2026-09-30, 6d
    Decision Support Analytics Dashboard :2026-10-06, 6d
    Import Discrepancy Resolution UI :2026-10-12, 4d
    section Phase 4: Institutional Review & Defense
    SAS Office Rule Calibration & Sign-off :2026-10-16, 5d
    MIS Technical Coordination Review :2026-10-21, 4d
    Manuscript Revisions & Defense Preparation :2026-10-25, 7d
```

### Detailed Milestone Breakdown

#### Milestone 1: Data Architecture & Disciplinary Engine (Weeks 1 – 2)
- **Deliverables:**
  - Updated `schema.prisma` with `StudentViolation`, `EventAttendance`, and `EnrollmentRecord`.
  - Database pushed to Neon Postgres test branch.
  - `ruleEngine.service.ts` updated with `evaluateGoodMoralEligibility()` logic.
- **Verification:**
  - Automated tests verifying that students with open violations return `isEligible: false`.

#### Milestone 2: Backend Handlers & Discrepancy Resolution (Weeks 3 – 4)
- **Deliverables:**
  - REST endpoints for violations (`/api/v1/violations`) and attendance (`/api/v1/attendance`).
  - Fuzzy string matching function inside `dataIntegration.service.ts` to detect student name mismatches.
- **Verification:**
  - Successful import of mock CSV containing misspelled names with discrepancy warnings generated.

#### Milestone 3: Staff UI, Indicators & Analytics (Weeks 5 – 6)
- **Deliverables:**
  - Profile UI with organization chips and Good Moral verification badge.
  - Disciplinary case manager tab in `StudentDetail.tsx`.
  - Upgraded `Analytics.tsx` featuring violation breakdowns and attendance rates.
- **Verification:**
  - Manual review walkthrough testing all SAS staff views.

#### Milestone 4: Institutional Alignment & Documentation (Weeks 7 – 8)
- **Deliverables:**
  - Signed SAS policy validation sheet.
  - Technical integration specification submitted to MIS.
  - Finalized thesis manuscript Chapters 1–5 reflecting the expanded scope.
- **Verification:**
  - Mock presentation and system demonstration for defense panel.
