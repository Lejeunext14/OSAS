# SAS Questionnaire — Code Alignment and Highest-Priority Conflict Check

**Date:** 2026-12-06  
**Source document:** `docs/2026-12-06-sas-client-consultation-questionnaire.md`  
**Original code baseline:** commit `86d11ce`  
**Current implementation baseline:** commit `021dbe5`  
**Review type:** Original static code-flow audit, followed by implementation and real-flow verification.  
**Truth boundary:** Sections 1–7 are the original audit. Section 8 records what was actually implemented and verified afterward; it does not retroactively prove every Q1–Q26 item is complete.

> **Implementation status as of 2026-12-07:** first-class office holds and office focal roles are implemented in `93a812d`; password hashing and the Playwright browser suite are implemented in `582307b`; the migration connection fix is `021dbe5`. See **Section 8** for evidence and remaining limits. Sections 1–7 below retain the original audit state.

---

## 1. Executive Summary

OMSCSync already aligns with the core SAS workflow: centralized student records, term-scoped clearance requirements, violation tracking, role-based access, audit logging, spreadsheet import, reports, and clearance analytics.

The latest clearance change closed the biggest earlier truth gap:

- Active `UNDER_INVESTIGATION` and `ACTIVE_RECORD` violations now block clearance.
- A student with all requirements `CLEARED` but an active violation is no longer `isFullyCleared` or `recommendedForSigning`.
- Clearance surfaces now report `NEEDS_ATTENTION` and a blocking violation count.
- Resolved, dismissed, and expunged violations do not block.
- Student list, detail, clearance slip, report summary, and analytics use the same rule.

The largest remaining gap is still **first-class office holds and office focal roles** for Clinic, Admission, Guidance, Marketing, and NSRP. This is not a small UI addition: implementing it naively would conflict with several existing design decisions.

---

## 2. Q1–Q26 Alignment

| # | SAS requirement | Current implementation | Original audit status |
|---|---|---|---|
| 1 | Centralized records instead of wide Google Sheets | PostgreSQL records for profiles, memberships, violations, requirements, terms, and clearances | **Mostly aligned** |
| 2 | Profiles, org officials, violations, cross-office requirements, multi-term clearances | Profiles, memberships, violations, requirements, and term records exist; no first-class office hold entity | **Partial** |
| 3 | Replace Excel/Sheets/physical files | Digital records and exports exist; physical source documents are not fully replaced | **Partial** |
| 4 | Reduce horizontal scrolling and manual cross-checking | Central student view, search, filters, and computed clearance | **Aligned** |
| 5 | Consolidate Google Sheets, Excel, org lists, physical slips | Spreadsheet import supports student roster fields only | **Partial** |
| 6 | Handle differing headers and formats | Student import mapping and header suggestion exist | **Partial** |
| 7 | Consolidate name, ID, course/year/section, AY, org, violations, holds, clearance | Most fields exist; office holds are approximated through requirement names | **Partial** |
| 8 | Prevent duplicates and mismatched IDs/names | Duplicate detection, name-discrepancy resolution, and upsert behavior exist for student imports | **Partial** |
| 9 | Verify ID, name, enrollment, violations, Clinic/Admission/Guidance/Marketing holds, NSRP | Violations and requirements are checked; Guidance, Admission, Medical, Library, and Class Admission slips exist; Marketing and NSRP are not modeled | **Partial** |
| 10 | Detect duplicate names, missing IDs, incomplete dates, inconsistent semesters | Import validation catches missing fields, duplicates, unknown courses, and name mismatches; no broad data-quality dashboard | **Partial** |
| 11 | Block clearance for unresolved violations and pending office holds/requirements | Active violations and pending requirements now block; no true office-hold model | **Substantially improved, still partial** |
| 12 | Flag the exact missing/inconsistent field before clearance | Import validation returns row-level issues; clearance reports a blocker count, not per-office hold detail | **Partial** |
| 13 | Require authorized manual verification | Admin/org roles gate verification; audit logs record changes | **Aligned** |
| 14 | Dashboard: total students, cleared/uncleared, violations, pending holds per office, active officers | Student and clearance counts exist; violation endpoint exists but is not on the dashboard; per-office holds and officer metrics are absent | **Partial** |
| 15 | Reports: semester summary, pending violations/holds, master directory, officer/member list | Summary, roster, violation ledger, clearance ledger, and membership ledger exist; dedicated pending-hold report is absent | **Partial** |
| 16 | Filters: AY/semester, course/year/section, clearance, violation level, office hold, org | Most academic and clearance filters exist; office-hold category does not | **Partial** |
| 17 | Show exactly which office hold or violation blocks clearance | Student detail shows violations and requirements; no consolidated office-hold blocker view | **Partial** |
| 18 | SAS coordinator, staff, optional Clinic/Admission/Guidance/Marketing focal persons | Only `STUDENT`, `ORGANIZATION`, `ADMIN`, `SUPERADMIN` roles exist | **Gap** |
| 19 | Role-based permissions for sensitive records | RBAC is enforced, but there is no office-specific permission scope | **Partial** |
| 20 | Audit imports, updates, deletions | Audit logging is used across imports, violations, requirements, enrollments, memberships, documents, and settings | **Aligned** |
| 21 | Overall alignment with SAS process | Core records, validation, clearance, and reporting exist; office holds and historical migration are incomplete | **Partial** |
| 22 | Consolidate Clinic/Admission/Guidance/Marketing and org rosters | Student roster consolidation works; multi-office hold and org roster consolidation do not exist as imports | **Partial** |
| 23 | Analytics useful for monitoring; add clearance bottleneck breakdown | Program/year/org analytics exist; bottleneck breakdown is absent; some dashboard values are hard-coded | **Partial** |
| 24 | Clear tabs/views instead of horizontal sheets | Student detail and report tabs exist; usability was not tested in this review | **Unverified** |
| 25 | Automatic “Not cleared” for active violations or office holds; standardized templates | Active violations now block; student-import template exists; office holds and historical templates do not | **Partial** |
| 26 | Historical clearance migration and fast student-ID search | Student-ID search exists; term records and semester carry-over exist; no legacy clearance importer | **Partial** |

---

## 3. Highest-Priority Gap

### Target requirement

Create first-class office holds and optional focal-person access for:

- Clinic
- Admission
- Guidance
- Marketing
- NSRP / graduation continuation
- Any future SAS-linked office

The office must be able to record, update, and resolve a hold, and the hold must block clearance until resolved. SAS must be able to see which office or offices are blocking a student.

### Verdict

**Yes, there are significant conflicts if this is implemented by reusing the current `Organization` model or by adding a new `UserRole` without systemic changes.**

The gap is implementable, but it requires an explicit office/hold design rather than treating an office as a normal student organization.

---

## 4. Conflict Check

### Conflict 1 — Reusing `Organization` as an office

Current behavior:

- `Organization` represents student organizations.
- It owns one login user through `Organization.userId`.
- It has `orgCode`, `category`, `targetCourse`, and archive fields.
- `ORG_MEMBERS` requirements are membership-scoped.
- Organization accounts are forced to `ORG_MEMBERS` for their own requirements.
- Organization accounts cannot set `targetCourse`.
- Organization accounts see only violations they filed.
- Organization analytics, archive documents, memberships, and clearance checklists all assume a student organization.

Why this conflicts:

- A Clinic or Guidance hold is campus-wide or student-specific, not membership-scoped.
- An office needs multiple authorized staff/focal persons; `Organization.userId` is one login.
- Office holds are not student-org memberships.
- Reusing `Organization` would leak office records into organization lists, org analytics, org documents, and org member management.
- The P0 organization restrictions would prevent an office from managing campus-wide holds.
- The `ORG-*` login convention and organization account model do not match SAS staff accounts.

**Risk:** High. Do not reuse `Organization` as the office unit without a separate type or a dedicated model.

### Conflict 2 — Adding a new `UserRole` without updating role formatting

Current behavior:

- Prisma roles are `STUDENT`, `ORGANIZATION`, `ADMIN`, `SUPERADMIN`.
- Auth responses format roles with a ternary:
  - `STUDENT` -> `Student`
  - `ORGANIZATION` -> `Organization`
  - `ADMIN` -> `Admin`
  - everything else -> `SuperAdmin`
- Frontend types only allow `Student | Organization | Admin | SuperAdmin`.
- Protected routes and login redirects only know those four roles.
- Sidebar only renders admin, student, or organization navigation.

Why this conflicts:

- A new `OFFICE` role would currently be formatted as `SuperAdmin` in auth responses.
- The frontend would treat that user as SuperAdmin and may expose admin routes.
- The API token still carries the real role, so API calls may be rejected while the UI presents admin access.
- Login redirects and protected-route fallbacks have no office destination.

**Risk:** High, including a least-privilege/security problem. Adding a role requires updating auth formatting, frontend role unions, route guards, redirects, sidebar, and staff management together.

### Conflict 3 — Modeling holds as ordinary requirements

Current behavior:

- `RequirementDefinition` has `isMandatory`, but clearance ignores it.
- Every `StudentRequirement` row counts in clearance progress.
- Requirement statuses are `PENDING`, `SUBMITTED`, `CLEARED`, `FLAGGED`, `DEFICIENT`.
- Requirements are term-scoped through `StudentRequirement.termId`.
- Organization-owned definitions are membership-scoped by default.
- Reports treat requirement rows as clearance records.

Why this conflicts:

- A non-mandatory requirement still blocks clearance because `isMandatory` is metadata only.
- An office hold has different semantics from a document requirement: active/resolved/waived, placed by, resolved by, reason, dates.
- A hold may be evergreen or term-specific; requirements are always term-scoped.
- Using requirement status as hold status loses audit detail.
- If holds become requirements, `summarizeClearance` will count them, but the system cannot distinguish an office hold from a normal clearance document.

**Risk:** Medium to high. It can work as a short-term workaround, but it will blur reporting and semantics.

### Conflict 4 — Clearance engine signature and call sites

Current behavior:

- `summarizeClearance(requirements, blockingViolationCount)` is the canonical clearance calculation.
- It is called by student list, student detail, clearance slip, report summary, and analytics.
- It currently has no concept of a hold.

Why this conflicts:

- If holds are separate from requirements, every clearance surface must add hold data or the system will disagree with itself.
- If holds are requirements, no signature change is needed, but `isMandatory` and hold semantics must be fixed.
- Adding a second blocker type without centralizing it risks repeating the earlier drift problem.

**Risk:** Medium. The existing centralized function is the right place to extend, but all callers must be updated together.

### Conflict 5 — Reports and analytics semantics

Current behavior:

- `computeComplianceSummary` counts requirement completion plus active violations.
- `computeClearanceAnalytics` does the same for student status.
- Report ledgers treat requirement rows as clearance records.
- Report student/membership/violation ledgers are not term-filtered even when a term is selected.
- Ledgers are capped at 500 rows; import history at 10.
- The dashboard still displays hard-coded `2.4 hrs` and `98.6%`.
- `/reports/decision-support` exists but the dashboard does not call it.

Why this conflicts:

- A separate hold model would not appear in existing clearance reports until explicitly joined.
- Per-office pending-hold counts cannot be derived cleanly from requirement names alone.
- Office-hold filters and exports do not exist.
- Term scoping must be decided before historical holds/reporting is added.

**Risk:** Medium. Reporting must be updated with the hold model, not after it.

### Conflict 6 — Import and historical migration

Current behavior:

- Data Integration imports student roster fields only: ID, name, course, year, section, department, campus.
- `/validate` does not accept `termId`; `/execute-import` does.
- Historical semester records exist, and semester carry-over exists.
- There is no legacy clearance/hold import pipeline.

Why this conflicts:

- SAS explicitly wants historical semester clearance migration and cross-office consolidation.
- Office holds and historical clearances need a term/source mapping that the current importer does not support.
- Importing holds as requirements would create per-term requirement rows and may not preserve historical evidence cleanly.

**Risk:** Medium. The schema can store term records, but the ingestion path is missing.

---

## 5. Recommended Design Direction

These are design options, not implemented changes.

### Preferred: dedicated office model

- `OfficeUnit` for Clinic, Admission, Guidance, Marketing, NSRP, etc.
- `OfficeHold` for student-specific holds with status, reason, term, placed/resolved actor, and dates.
- `OfficeStaff` or a scoped role assignment for authorized focal persons.
- Clearance adds office holds as a blocker alongside requirements and active violations.
- Reports add per-office hold counts and a hold-category filter.

This avoids overloading student organizations and keeps hold semantics explicit.

### Acceptable short-term workaround

- Keep offices as `Organization` records with a dedicated category/type.
- Keep holds as requirements.
- Explicitly fix `isMandatory` semantics.
- Add office-specific reporting labels.
- Accept the limits: one login per office, membership-scoping conflicts, and no hold-specific lifecycle.

This is faster but creates long-term modeling debt.

### Not recommended

- Add a new `UserRole` and stop there.
- Reuse ordinary `Organization` records without separating office behavior.
- Add holds as requirements without deciding mandatory/term/status semantics.
- Add office holds only to the UI without updating clearance, reports, and analytics.

---

## 6. Decisions Needed Before Implementation

1. Is an office a separate entity, or an `Organization` subtype?
2. Can one office have multiple focal-person accounts?
3. Are holds term-specific, evergreen, or both?
4. Does a hold have its own status lifecycle, or does it reuse `ReqStatus`?
5. Should non-mandatory requirements block clearance?
6. Which office holds are campus-wide versus student-specific?
7. Should historical holds be imported, or only newly recorded holds?
8. Should office focal persons access only their office's holds, or all student records?
9. How should office holds appear in exports and audit logs?
10. Should an office hold block the clearance slip immediately, or only the final SAS sign-off?

---

## 7. Truth Boundaries (Original Audit)

- No application code was modified for the original audit.
- No new tests were run for the original audit.
- The analysis is based on current source files and the saved SAS questionnaire.
- The questionnaire is a transcription with its own uncertainty notes; it is not independent proof that every stated process is already implemented.
- Production was not authenticated or functionally smoke-tested in the original audit pass.

---

## 8. Implementation Update — 2026-12-07

This section supersedes the original “not implemented” conclusions where noted. It records code changes, commands, and observed results only.

### 8.1 Commits

| Commit | Change |
|---|---|
| `86d11ce` | Original baseline: organization scoping and active-violation clearance blockers |
| `93a812d` | First-class office units, office focal roles, office holds, admin/office UI, student blocker visibility |
| `582307b` | Salted scrypt password hashing across all write paths; Playwright browser regression suite |
| `021dbe5` | Password migration uses the direct unpooled database connection for reliability |

### 8.2 Office holds and focal roles — implemented

- Added `OfficeUnit`, `OfficeStaff`, `OfficeHold`, `OfficeHoldStatus`, and `UserRole.OFFICE`.
- Seeded Clinic, Admission, Guidance, Marketing, and NSRP office units.
- Added admin workspace at `/admin/offices`:
  - Create office units.
  - Create, disable, and enable focal accounts per office.
  - Place holds for any office.
  - View all holds and per-office active counts.
- Added office portal at `/office`:
  - Scoped to the signed-in focal account’s office only.
  - Search students, place holds, resolve holds, waive holds.
  - Cannot read or mutate another office’s holds.
- Office holds now participate in the canonical clearance calculation alongside active violations and pending requirements.
- Holds may apply to all terms or one term.
- Student detail/dashboard displays office holds and blocking counts.
- Report summary and clearance analytics treat active holds as `Not Cleared`.
- Hold placement and resolution create notifications and audit logs.

This closes the main architectural gap identified in Sections 3–5: offices are not overloaded onto `Organization`, and holds are not disguised as requirements.

### 8.3 Password hardening — implemented

- Replaced plaintext password storage with salted scrypt hashes.
- Updated every password write path: login migration, password change, password reset, student self-registration, existing-record claim, admin/staff creation, office focal creation, organization creation, imports, and seed scripts.
- Added transparent migration for legacy plaintext rows after successful login.
- Added `mustChangePassword` for imported default-password records that still need to be claimed.
- Added `server/src/scripts/migrate-passwords.ts` and `npm run db:migrate-passwords`.
- Migration uses `DATABASE_URL_UNPOOLED` because pooled serverless connections closed during long runs.

### 8.4 Verification evidence

| Check | Result |
|---|---|
| `server/src/__tests__/office-holds.test.ts` | **6/6 passed** |
| `server/src/__tests__/password-hashing.test.ts` | **4/4 passed** |
| Full `core-api` + `security` run | **187/189 passed**; two older order-dependent failures remain (requirement-delete 409, report-export response) |
| Playwright browser suite | **15/15 passed** |
| Server TypeScript check | Passed |
| Frontend TypeScript check | Passed |
| Production build | Passed |
| Real Chrome office-hold flow | Passed: admin created focal → office logged in → hold placed → student blocked → office resolved → student cleared → admin ledger showed resolved hold |
| Production password migration | **851 accounts hashed; 0 plaintext rows remaining** |
| Production admin login before/after migration | Both passed; verification sessions logged out |

Playwright coverage (`npm run test:e2e`):

- Admin, student, and organization login redirects
- Student dashboard and calendar
- Organization workspace and requirements
- Admin student directory and student detail
- Office holds workspace and place-hold modal
- Reports, requirement definitions, and campus calendar

### 8.5 Production state

- Schema pushed to production, including office tables and `mustChangePassword`.
- Five office units exist in production.
- Production deployment is Ready and aliased:
  - `https://omsc-osas.vercel.app`
  - `https://omsc-sync.vercel.app`
- Production migration left **0 plaintext password rows**.
- **835** imported/default-password accounts are flagged `mustChangePassword`; this is expected until those students claim their accounts.

### 8.6 Remaining work and limits

1. **Production office focal accounts still require real staff identities.** No named or shared generic accounts were invented. Needed per office: full name, email, preferred login ID, and FOCAL/HEAD role.
2. Two older `core-api` tests remain order-dependent: requirement deletion and SAS roster export. They are not password or office-hold regressions, but they need test-isolation cleanup.
3. Office-hold reporting is integrated into clearance summaries and analytics, but dedicated hold filters, exports, expiry/review dates, and bulk operations are not implemented.
4. This update does not claim all Q1–Q26 questionnaire items are complete. It records the office-hold, password-security, and browser-verification work specifically.

### 8.7 Updated truth boundary

- All results in §8.4 were observed from commands or production checks run during implementation.
- The Playwright suite exercises real browser flows against the isolated `.env.test` branch, not production.
- Production password migration was executed against the production database; counts and login checks were verified afterward.
- No production office focal account was created because staff identities were not supplied.
