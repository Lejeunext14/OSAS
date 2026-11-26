# Semester Enrollment Workflow — Roadmap and Implementation Plan

**Created:** 2026-11-24
**Status:** In progress — first correctness slice implemented on 2026-11-24
**Scope:** Separate semester enrollment from account activation, make enrollment the gate for clearance requirements, add an admin enrollment review flow, and replace user-facing “roster” wording with plain language.

---

## Problem

The current system primarily treats “active student” as “enrolled this semester.”

When an admin activates an academic term, `PATCH /terms/:id/activate` generates clearance requirements and organization memberships for every user with:

- `role = STUDENT`
- `isActive = true`
- `profile.status = ACTIVE`

It does not check whether the student has an `EnrollmentRecord` for that term.

This means a student who:

- did not enroll on time,
- is not eligible for the semester, or
- should not be counted for that term,

can still receive clearance requirements and appear in term reports, as long as their profile remains `ACTIVE`.

The database already has `EnrollmentRecord.isEnrolled`, and the student list service honors `isEnrolled = false`, but the application has no normal workflow for setting it to `false`. The data importer always writes `true`.

### Current fallback behavior

`server/src/services/termRoster.service.ts` resolves the student list for a term as:

1. Enrollment records, when the term has any.
2. Unioned with students who have requirement rows for that term.
3. Requirement rows alone, when the term has no enrollment records.

This fallback prevents partial imports from dropping students, but it also lets requirement generation make a non-enrolled student look enrolled.

---

## Goals

1. Treat semester enrollment and account activation as separate states.
2. Generate clearance requirements only for officially enrolled students.
3. Exclude students who are not enrolled from official counts, clearance lists, and the student portal.
4. Give SAS/Admin explicit control over late enrollment, ineligibility, and enrollment exceptions.
5. Keep an audit trail for every enrollment decision.
6. Replace developer-facing terminology in the user interface with plain language.

## Non-goals

- Replacing the existing account verification process.
- Building a full registrar or student information system.
- Automatically deciding complex academic eligibility rules without SAS confirmation.
- Deleting historical student or requirement records.
- Renaming internal API fields or database models solely for terminology changes.

---

## Terminology

The word “roster” should not appear in user-facing screens. Use plain labels:

| Avoid | Use |
|---|---|
| Enrollment roster | Official enrollment list |
| Requirement-based roster | Based on clearance records |
| Student roster | Student list |
| Staff roster | Staff list |
| Term roster | Students for this semester |

Internal identifiers such as `rosterSource`, `ComplianceRosterRow`, and `resolveTermRoster` may keep their current names to avoid an unrelated refactor.

---

## Target Flow

### 1. Account creation and verification

This remains separate from semester enrollment.

- Online self-registration creates an inactive, pending account.
- SAS verifies the physical student ID and activates the account.
- Manually created and imported accounts are created active.

An active account means the student can sign in. It does **not** mean the student is enrolled in the current semester.

### 2. Term setup

1. Admin creates the academic term or generates a full academic year.
2. Admin prepares or imports the official enrollment list for that specific term.
3. The system validates and classifies each student:
   - Newly enrolled
   - Already enrolled
   - Not enrolled
   - Ineligible
   - Requires review
4. Admin reviews exceptions and finalizes the enrollment batch.
5. The system creates or updates `EnrollmentRecord` rows.
6. Clearance requirements are generated only for students marked as enrolled.

Term activation must not generate requirements for every active student.

### 2a. Semester ID validation (added 2026-11-26)

Semester ID validation is separate from one-time account activation. For every new term:

1. The official enrollment import creates an `EnrollmentRecord` with `approvalStatus = PENDING_ID_VALIDATION` and `isEnrolled = false`.
2. The student visits the SAS office and presents their physical student ID.
3. SAS validates the ID for that specific term. Only then does the record become `APPROVED`, `isEnrolled = true`, and receive clearance requirements and default organization memberships.
4. Pending and not-enrolled students are excluded from official counts, clearance lists, and requirement submissions.

This is implemented as `POST /api/v1/terms/:id/enrollments/:studentId/validate-id`. Manually added students also start pending; SAS can validate them from the same Student Detail banner.

### 3. Student portal

The student dashboard should show an explicit state for the selected term:

- **Enrolled / approved** — show clearance requirements and allow submissions.
- **Pending semester ID validation** — instruct the student to present their physical ID at the SAS office.
- **Not enrolled** — explain why and instruct the student to contact SAS.
- **Pending review** — show that enrollment is being processed.
- **On leave / dropped / graduated** — show the status and read-only information.

A student without an enrolled record must not receive a blank or misleading clearance checklist.

### 4. Late enrollment

SAS/Admin can enroll a student after the normal enrollment period.

This action must:

- Require a reason.
- Create or reactivate the term enrollment record.
- Generate the applicable course and organization requirements.
- Write an audit log.
- Notify the student.

### 5. Enrollment removal or withdrawal

Do not delete the enrollment record by default.

- Set `isEnrolled = false`.
- Record the reason, decision maker, and decision date.
- Exclude the student from active counts and current clearance lists.
- Preserve submitted documents and requirement history.

Define separately whether PENDING requirements should be removed or retained as historical records.

---

## Proposed Data Model

Add nullable fields to `EnrollmentRecord` so existing rows remain valid:

```prisma
enum EnrollmentApprovalStatus {
  PENDING_ID_VALIDATION
  APPROVED
  NOT_ENROLLED
}

model EnrollmentRecord {
  // existing fields
  isEnrolled      Boolean   @default(true)
  approvalStatus  EnrollmentApprovalStatus @default(APPROVED)
  idValidatedAt   DateTime?
  idValidatedById String?
  statusReason    String?   // "Pending physical ID validation", "Did not enroll on time", "On leave", ...
  eligibilityNote String?
  decidedById     String?
  decidedAt       DateTime?
  source          String?   // "IMPORT", "MANUAL", "LATE_ENROLLMENT", "ID_VALIDATION", "BACKFILL"
}
```

Optional later improvement: replace the boolean-plus-reason combination with a dedicated enrollment status enum. Do not combine this with the first implementation unless the migration is fully mapped.

### Academic term additions

Consider adding operational fields to `AcademicTerm`:

```prisma
enrollmentOpenedAt  DateTime?
enrollmentClosedAt  DateTime?
requirementsReadyAt DateTime?
```

These support the admin interface and reporting but are not required for the first correctness fix.

---

## Proposed API Changes

### Terms and enrollment

- `GET /api/v1/terms/:id/enrollments` — list enrolled, not enrolled, and pending review.
- `POST /api/v1/terms/:id/enrollments` — late enrollment for one student.
- `PATCH /api/v1/enrollments/:id` — mark enrolled / not enrolled, with reason.
- `POST /api/v1/terms/:id/enrollments/finalize` — finalize an imported batch.
- `POST /api/v1/terms/:id/generate-requirements` — idempotently generate requirements only for enrolled students.

### Data import

Require an explicit `termId` in import validation and execution.

Do not silently attach imports to whichever term happens to be active.

Reject an import request when the target term is missing or invalid.

Support these row outcomes:

- Enroll
- Keep enrolled
- Mark not enrolled
- Ineligible
- Requires review

Re-importing a file must not silently flip a previously excluded student back to enrolled.

### Student clearance

- Reject requirement submissions when no enrolled record exists for the selected term.
- Return an explicit enrollment state with the student’s requirements.
- Keep admin and organization access separate from student self-service restrictions.

### Reports

- Official counts use enrolled students only.
- Label any fallback data clearly as provisional or legacy.
- Do not union requirement rows into official enrollment counts.

---

## Proposed UI Changes

### Settings → Academic Terms

Show an enrollment readiness state for each term:

- No enrollment list yet
- Enrollment in progress
- Enrollment finalized

### Student Management

Add a term-specific enrollment view:

- Total students
- Enrolled
- Not enrolled
- Pending review
- Ineligible
- Import enrollment list
- Late enroll
- Mark as not enrolled
- Override eligibility with reason

### Data Integration

- Require the admin to choose the target term.
- Show a preview of new, updated, excluded, and ineligible students.
- Require confirmation before finalizing.
- Show which import batch created or changed each enrollment record.

### Manual Enrollment

The existing wizard should also require a term and create an `EnrollmentRecord`, not only a user and profile.

### Student Dashboard

Add the explicit enrollment states listed in the target flow.

### Reports and Analytics

- Rename “roster” labels to plain-language terms.
- Separate official enrolled counts from provisional or legacy counts.
- Make it clear when a term has no official enrollment data.

---

## Implementation Phases

### Phase 1 — Correctness and terminology

**Priority:** Critical

1. Save and approve this roadmap.
2. Replace user-facing “roster” wording.
3. Add explicit term selection and `termId` validation to data import.
4. Stop blanket requirement generation during term activation.
5. Generate requirements only for students with an enrolled record.
6. Add `isEnrolled = false` handling through an admin action.
7. Exclude not-enrolled students from:
   - Student portal clearance
   - Organization clearance lists
   - Official summary counts
   - Official analytics counts
8. Preserve legacy fallback behavior only where clearly labeled.

**Acceptance**

- Activating a term creates no requirements for students without an enrolled record.
- A student marked not enrolled does not appear in official term counts.
- A not-enrolled student cannot submit clearance requirements.
- Existing enrolled students keep their requirements and history.
- No user-facing screen uses the word “roster.”

### Phase 2 — Enrollment review workflow

**Priority:** High

1. Add the term enrollment admin screen.
2. Add import preview and finalization.
3. Add late enrollment.
4. Add eligibility evaluation and exception handling.
5. Add reasons, audit logs, and notifications.
6. Make manual enrollment create term enrollment records.
7. Show enrollment state to students.

**Acceptance**

- SAS can review and finalize an enrollment batch.
- SAS can late-enroll a student and immediately generate the correct requirements.
- SAS can mark a student not enrolled with a recorded reason.
- Every decision has an audit entry.

### Phase 3 — Reporting and operations

**Priority:** Medium

1. Split official and provisional reporting.
2. Add enrollment trend and exception metrics.
3. Add notifications for students with incomplete or rejected enrollment.
5. Reconcile historical terms and remove misleading fallback counts.

---

## Migration Plan

1. Add nullable enrollment decision fields.
2. Backfill existing enrollment rows as enrolled with source `BACKFILL`.
3. Audit the current active term for active students with no enrollment record.
4. Do not delete existing requirement rows automatically.
5. Add explicit term selection to imports and reject missing term IDs.
6. Switch term reports to enrolled-only counts after the current term is reconciled.
7. Keep a read-only legacy fallback until historical terms are reviewed.

---

## Open Decisions for SAS

1. Who is allowed to finalize an enrollment batch: SAS Admin only, or SuperAdmin too?
2. Should late enrollment require a reason code or free-text explanation?
3. Which conditions make a student ineligible?
4. Should ineligible students be blocked automatically or only flagged for review?
5. Should withdrawal remove PENDING requirements or preserve them as history?
6. Are transferees, returnees, and shifters handled by the same enrollment import?
7. Should a student be allowed to see a previous term after becoming not enrolled in the current term?
8. What is the official source of truth for enrollment: the registrar file, SAS manual entry, or both?

---

## Testing Plan

### Backend

- Term activation does not create requirements for un-enrolled students.
- Import requires a valid `termId`.
- Import generates requirements only for enrolled rows.
- Re-import preserves a previous not-enrolled decision.
- Late enrollment creates the correct requirements.
- Marking not enrolled excludes the student from official counts.
- Not-enrolled students cannot submit clearance documents.
- Enrollment decisions write audit logs.
- Existing enrolled students are not duplicated or reset.

### Frontend

- Student dashboard shows the correct enrollment state.
- Admin can select a term and see enrolled vs not enrolled counts.
- Import preview shows exceptions before finalizing.
- Labels use plain language and contain no user-facing “roster” text.
- Reports distinguish official enrollment counts from legacy fallback data.

---

## Risks

| Risk | Mitigation |
|---|---|
| Existing active students lose requirements if activation stops generating them | Run a reconciliation audit before rollout; generate only for enrolled students and provide a one-time backfill for existing terms |
| Wrong term selected during import | Require explicit `termId`, show the term prominently, and confirm before execution |
| Historical reports change unexpectedly | Keep legacy fallback clearly labeled and migrate historical terms separately |
| Admins cannot handle late enrollment | Implement the late-enrollment action in the same phase as the gate |
| Ineligible-student rules are disputed | Start with explicit reasons and manual review, not hardcoded policy |
| Duplicate requirements after late enrollment | Use existing idempotent sync helpers with `skipDuplicates` |

---

## First Implementation Slice

The smallest safe first change is:

1. Add `termId` to import validation and execution.
2. Remove blanket requirement generation from term activation.
3. Add a server-side enrollment gate for requirement generation.
4. Add a not-enrolled admin action using `isEnrolled = false` and a reason.
5. Exclude not-enrolled students from official lists.
6. Rename user-facing “roster” labels.

This slice fixes the correctness problem without requiring the full eligibility and approval UI.

## Implementation progress (2026-11-24)

### Done in the first slice

- Data import now requires a selected `termId` and rejects missing or unknown terms.
- The Data Integration screen requires an academic term before a file can be imported.
- Term activation generates requirements only for `EnrollmentRecord` rows with `isEnrolled = true`.
- Startup auto-advance uses the same enrollment gate: it provisions the new term's requirements only for students with an `EnrollmentRecord` for that term. Active accounts without an enrollment decision are skipped.
- Organization custom requirements during activation and auto-advance are limited to enrolled students.
- Data imports no longer silently re-enroll a student previously marked not enrolled.
- Data imports create `PENDING_ID_VALIDATION` enrollment records and no requirements. A re-import preserves the existing pending, approved, or not-enrolled decision.
- `POST /terms/:id/enrollments/:studentId/validate-id` records the semester ID validation, approves the student, creates requirements and default organization memberships, writes an audit entry, and notifies the student.
- `GET /terms/:id/enrollments/pending-id` lists students waiting for semester ID validation.
- `POST /terms/:id/enrollments/validate-id` bulk-validates up to 100 selected students, with per-student notifications and one audit entry.
- Admin Overview shows a pending semester ID validation queue with the current count and direct links to each student.
- Reports summary includes a separate `Pending ID Validation` count; pending students remain excluded from official totals.
- Student Management has a `Validate Semester IDs` bulk action for the selected students and term.
- Student Management has a `Carry Over Last Semester` action. It copies the previous term's approved students into the selected term as `PENDING_ID_VALIDATION`, leaving approval and requirement creation to the SAS ID-validation step.
- Manual enrollment (`POST /students`) creates a `PENDING_ID_VALIDATION` record for the active term inside the same transaction as the account and audit entry. Its academic-history snapshot uses the active term instead of a hardcoded 2025–2026 1st Semester.
- The admin Student Detail banner distinguishes approved, pending ID validation, not enrolled, and no record. It can validate the ID or late-enroll/approve directly.
- The student dashboard shows a distinct “ID validation required for this semester” state and keeps clearance unavailable until approval.
- Student Management can filter by `Pending ID Validation`.
- `PATCH /terms/:id/enrollments/:studentId` supports late enrollment and not-enrolled decisions with a required reason and audit log.
- `EnrollmentRecord` now stores `statusReason`, `source`, `decidedById`, and `decidedAt`.
- The student profile has an enrollment banner, decision reason/date, and admin actions to enroll or mark not enrolled.
- Student Management can include not-enrolled and no-enrollment-record students and filter by enrollment status without changing official report counts.
- The student dashboard shows a clear “Not enrolled for this semester” state.
- Students without enrollment cannot view clearance requirements or upload proof documents.
- The official student list uses enrolled students only when enrollment rows exist; requirement-row fallback remains for unbackfilled legacy terms.
- Seeded students now receive an enrollment record for the active term.
- User-facing “roster” wording was replaced with plain language.

### Remaining

- Apply the `EnrollmentRecord` schema additions to every deployed database (the repo uses `prisma db push`, not migrations).
- Add the dedicated term enrollment screen with import preview and batch finalization.
- Add eligibility evaluation and SAS exception overrides.
- Reconcile existing production terms and backfill missing enrollment decisions before removing the legacy fallback.
- Add summary counts for enrolled, not enrolled, and no record at the term level.
