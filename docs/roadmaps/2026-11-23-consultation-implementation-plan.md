# Consultation Implementation Plan — November 19, 2026 Checklist

Status: In progress — instructor directives implemented; SAS validation still pending
Date: 2026-11-23
Source: INSTRUCTOR consultation recording with the student developer (not SAS). Section 8 of the recording explicitly says SAS consultation still has to happen before IT evaluation.

## Decision log

These are **instructor directives**, not SAS-approved decisions. Treat the membership-scope and enrollment-record choices as engineering assumptions until SAS confirms them.

| # | Question | Decision | Date |
|---|---|---|---|
| 1 | Is a final clearance signature recorded? | **No.** Clearance is derived automatically from requirement statuses. When every applicable requirement is `CLEARED`, the system marks the student "Recommended for Signing of Clearance"; there is no final clearance checkbox to toggle. No `ClearanceSignature` table. | 2026-11-23 |
| 2 | Who verifies requirements? | **Requirement-level verification stays manual; final clearance does not.** Organizations may verify their own requirements (payments, proofs) in the master checklist. Only `ADMIN` may transition `SUBMITTED → FLAGGED/DEFICIENT` for SAS-owned requirements. The org bulk clearance sign-off endpoint is removed/ADMIN-only; no one manually toggles the overall clearance state. | 2026-11-23 |
| 3 | Which requirements does a student see? | **Hide what the student does not need; SAS/admin controls definitions.** The recording does not specify membership vs course scope. The implemented `ORG_MEMBERS | COURSE | ALL_STUDENTS` model is an **assumption pending SAS confirmation**; SSG-as-campus-wide is likewise an assumption. | 2026-11-23 |
| 4 | Should orgs see violation data? | **No, not by default.** The instructor said to hide violation counts that have no bearing on the org's clearance. Violations are hidden from org accounts unless SAS opts that org in (`showViolations`), and then only its own filed violations are shown. Campus-wide violation counts stay hidden. | 2026-11-23 |
| 5 | Authoritative enrollment source? | **Engineering choice, not from the recording.** Option B: populate `EnrollmentRecord` per term and use it for term dashboards. The recording only requires dashboards to reflect the selected semester. | 2026-11-23 |
| 6 | Import template columns? | **Pending.** Sample spreadsheet to be provided. | — |

## Implementation status (2026-11-23)

| Item | Status | Notes |
|---|---|---|
| Phase 0 audit | Done | Read-only script `server/src/scripts/audit-requirement-applicability.ts`; findings below |
| `RequirementScope` column | Done | Added to `prisma/schema.prisma`, pushed to DB; null = legacy derivation (orgId → ORG_MEMBERS, targetCourse → COURSE, else ALL_STUDENTS) |
| Shared applicability helper | Done | `server/src/services/requirementApplicability.service.ts`; SSG org code is always ALL_STUDENTS |
| Canonical clearance math | Done | `RuleEngineService.summarizeClearance` used by student list/detail/slip; student dashboard and admin detail render the API-provided counts/progress. Org detail keeps its own-requirement badge because the API does not expose an org-scoped subtotal |
| Requirement verification vs clearance | Done | Orgs verify their own requirement-level compliance in the master checklist; overall clearance is always derived automatically. Org bulk clearance sign-off is ADMIN-only; audit logs preserved |
| Membership scope assignment | Done | `assignOrgRequirementToStudents`, `syncOrgCustomRequirements`, org checklist, bulk sign-off eligibility; case-insensitive org-code matching fixes BEEd |
| Scope in CRUD | Done | `scope` accepted by admin settings; requirement definition create/update/delete/reorder are ADMIN-only. SSG defaults to ALL_STUDENTS, other org requirements to ORG_MEMBERS (assumption pending SAS) |
| Violation visibility | Done | `Organization.showViolations` defaults to `false`; org student list/detail and `/violations` hide violations unless SAS opts the org in, then show only its own filed records. Admin can toggle this in Org Management |
| Single active session | Existing | Login stores `activeSessionId`/`activeDeviceId` and rejects a second device while the first is active; `/auth/me` and `/auth/heartbeat` invalidate superseded sessions. Token-level enforcement on every request was evaluated and deliberately not added because it broke same-device re-authentication — see the recording's device-level wording |
| Cleanup script | Done and applied | `server/src/scripts/cleanup-inapplicable-requirements.ts`; applied on 2026-11-23 for `2025-2026 SECOND_SEMESTER`, deleted 12 inapplicable PENDING rows; re-run reports 0 remaining |
| Seeded defs → org IDs | **Not done** | `req_padc`/`req_joes`/`req_jfms`/`req_ymo`/`req_oeas` still `orgId: null`; cleanup uses the seeded code map until SAS confirms |
| Dashboard term scope | Done | `/reports/summary` accepts `?termId=` and `?allTerms=true`; Admin Overview has a semester selector and every card/panel shows the selected scope. Admin Analytics also accepts `?termId=`/`?allTerms=true` (current term, past terms, or all semesters) and shows trends/breakdowns instead of duplicating Overview's count cards. Org and Student dashboards display the selected term |
| Dashboard placeholder metrics | Done | Removed hardcoded `91%`, `2.4h`, `+4 active`, and pending `3`; completion/in-progress/needs-attention and graduated counts now come from the selected term. Program distribution still uses the fixed course list |
| EnrollmentRecord backfill | Done and applied | `server/src/scripts/backfill-enrollment-records.ts` (dry-run default, `--apply`, `--term`, `--json`); applied 2026-11-24: created 30 rows across `2026-2027 FIRST_SEMESTER` (10) and `2025-2026 SECOND_SEMESTER` (20). Re-runs are create-only/idempotent |
| Enrollment-backed rosters | Done | `server/src/services/termRoster.service.ts` resolves the term roster from `EnrollmentRecord`, unioned with requirement activity so a partial import cannot drop existing students; explicit `isEnrolled=false` still excludes. Summary/Analytics return `rosterSource`, surfaced in the Overview roster label. Data imports write enrollment rows for the active term |
| Organization ranking | Done | `/reports/analytics` returns `byOrganization` (students in each org's scope, cleared/in-progress/pending, rate, rank); Admin Analytics has a **By Organization** tab. Scope mirrors the org dashboard: target course plus active members outside it. Overview's distribution chart now renders `departmentStats` instead of a hardcoded BSIT/BSBA list |
| Tests | Added | `server/src/__tests__/requirement-scope.test.ts` (13 tests: applicability, SSG campus-wide, clearance summary, scoped assignment, SAS-only guards); passes against local Postgres |

Audit output at the time of writing: 20 students, 6 orgs, 21 definitions, 375 rows; PENDING scope drift on the active term totals 12 rows after treating SSG as campus-wide (`req_padc` 7 across terms, `req_padc_custom` 4, `req_ymo` 3, `req_oeas` 1, `req_joes` 1). BEEd had 0 active members because the seed used `BEED` while the org row is `BEEd`; lookups are now case-insensitive.

## What already exists (don't rebuild)

| Area | Current state |
|---|---|
| Requirement CRUD | Admin CRUD in `server/src/routes/settings.routes.ts`; organization requirement definitions are also ADMIN-only in `organizations.routes.ts`. Org UI is read-only |
| Clearance computation | `RuleEngineService.evaluateClearance()` derives status from requirement rows; there is no stored overall "cleared" flag to bypass |
| Org checklist | Organizations verify individual requirements (their own) in the master checklist; bulk final-clearance sign-off is ADMIN-only |
| Term scoping | `StudentRequirement` is per `termId`; sync helpers already accept terms |
| Reports | SAS summary + ledgers in `server/src/services/reports.service.ts`; ExcelJS exports |
| Import validation | Header detection + column mapping + validation in `server/src/services/dataIntegration.service.ts` |
| Enrollment model | `EnrollmentRecord` exists (student, term, course, yearLevel, section, type, isEnrolled, units); data imports upsert rows for the active term and `backfill-enrollment-records.ts` synthesized historical rows. Term dashboards/analytics now use it as the roster source |
| Clearance slip | PDF builder in `server/src/services/clearanceSlip.service.ts` |

Real gaps: hardcoded course/org→requirement maps, org requirements assigned to non-members, duplicated clearance logic across four views, and no strict import template. Enrollment history is now captured for imports and backfilled for existing terms; dashboards are term-scoped and label whether the roster came from enrollments or the requirement-row fallback.

## Phase 0 — Audit & remaining decisions (blocking, ~1–2 days)

D1 and D2 are decided (see log). Remaining:

- **D3. Audit production data (read-only):** requirement definitions, org memberships vs course defaults, `StudentRequirement` rows per term, students with zero rows, requirement rows for non-members, report inputs.
- **Q3 matrix:** complete the appendix table with SAS.
- **Q6 sample:** obtain the real registrar/org spreadsheets.

## Phase 1 — Single source of truth for clearance (M, ~1 week)

1. Extend `RuleEngineService.evaluateClearance()` into the canonical evaluator (add per-category breakdown, term label, blocked-by counts).
2. Replace duplicated computation in `src/views/StudentDashboard.tsx`, `src/views/admin/StudentDetail.tsx`, `src/views/org/StudentDetail.tsx`, and `reports.service.ts:toOverallStatus()` with the API-provided evaluation.
3. Make status transitions requirement-scoped:
   - `students.routes.ts` PATCH: students may submit proofs (`PENDING → SUBMITTED`); an organization may verify **its own** requirements for students the requirement applies to; `ADMIN` may verify any requirement.
   - `organizations.routes.ts` bulk sign-off: **ADMIN-only**. Do not let an org toggle a final clearance state.
   - Attendance auto-clear stays as an approved system transition with its own audit entry.
   Write an audit log for every transition with actor and prior status.
4. Add a server-side "applicable requirements" query so a student's checklist is filtered by course, status, and membership (membership is an assumption pending SAS).
5. Display: "Recommended for Signing of Clearance" automatically when all applicable requirements are `CLEARED`. There is no final clearance checkbox or manual override.
6. Keep the existing device-level single-session control (a second device is rejected while the first is active; `/auth/me` and `/auth/heartbeat` invalidate superseded tokens). The recording asks for device-level control, not token revocation on every request.

**Acceptance:** one endpoint returns clearance for a student; all four views render identical status; an org token cannot approve a requirement; no code path sets an overall status directly.

## Phase 2 — Requirement applicability + dynamic CRUD hardening (M/L, ~1.5 weeks)

1. **Membership-scoped org requirements (decision 3).** `orgClearance.service.ts:assignOrgRequirementToStudents()` currently includes every student in the course, so non-members see club fees. New rule: **if a definition has `orgId`, the student must have an `ACTIVE` `OrgMembership` for that org.** `targetCourse` is ignored for org-owned definitions unless `scope` says otherwise.
   - Add `scope: ALL_STUDENTS | COURSE | ORG_MEMBERS` to `RequirementDefinition`; default `ORG_MEMBERS` when `orgId` is set, `COURSE`/`ALL_STUDENTS` otherwise. The column makes the rule explicit instead of inferring it from `orgId`.
   - Assignment: `memberships: { some: { orgId, status: 'ACTIVE' } }` only — no `OR profile.course`. Remove the union.
   - `syncOrgCustomRequirements()` must also check membership; today it binds every org definition to any student being synced.
   - Student checklist, progress calculations, org checklist, and reports all use one shared applicability helper.
2. **Remove hardcoded rule maps.** Set `orgId` on the seeded clearance definitions (`req_ssg`→SSG, `req_padc`→PADC, `req_joes`→OM, `req_jfms`→FM, `req_ymo`→BEEd, `req_oeas`→BSOA) so membership scope applies to them, then delete `ORG_CLEARANCE_CODE`, `COURSE_REQUIREMENT_CODES`, and `DEFAULT_ORG_MEMBERSHIPS` in favor of DB configuration and real membership rows. Keep the seed script as the only hardcoded source.
   - The three club receipts with no org today (`req_it_club`, `req_edu_club`, `req_biz_club`) stay course-scoped until SAS names their owning org.
3. **CRUD completeness (SAS/admin only).** Soft-delete (`isActive`) instead of hard delete when `StudentRequirement` rows exist; honor `orderIndex`; expose `targetCourse`, `targetStatus`, `scope`, `isMandatory` in the admin editor; prevent deleting a definition with `CLEARED` history. The instructor explicitly said admin should add/edit/remove requirements, so org accounts get a read-only page.
4. **Backfill.**
   - Delete only `PENDING` `StudentRequirement` rows that are no longer applicable (never touch `CLEARED`/proof-bearing rows).
   - Assign missing member requirements idempotently.
   - One-off script + audit log, runnable per term.
5. Tests: applicability matrix (member/non-member, course target, graduated requirement), CRUD permission tests.

**Acceptance:** a non-member of ORG-X never receives ORG-X's member-only requirement; adding a new org/course requirement needs no code change.

## Phase 3 — Dashboard & analytics (M/L, ~1.5 weeks; term filtering done)

1. **Enrollment history (decision 5).** Populate `EnrollmentRecord` per term:
   - Import writes one row per student per imported term (course, year level, section, enrollment type, isEnrolled).
   - Backfill: ~~for existing terms, synthesize enrollment rows from current profiles where `StudentRequirement` rows exist~~ **Done:** `backfill-enrollment-records.ts`, applied 2026-11-24 (30 rows).
   - Term roster = `EnrollmentRecord` where `isEnrolled = true`, unioned with requirement activity for partial imports; fall back to requirement rows when a term has no enrollment records, and label the source in the UI.
2. **Term-scope the backend.** ~~`GET /reports/summary?termId=`~~ **Done:** summary accepts `termId` (default active) or `allTerms=true`; `/reports/analytics?termId=` is term-scoped too, with `allTerms=true` for lifetime analytics. Both now resolve population through the enrollment-backed term roster. Still to do: org comparisons.
3. **Comparison endpoints.**
   - SAS: ~~per-org completion rate, cleared/in-progress/not-cleared counts, org ranking~~ **Done:** `/reports/analytics` `byOrganization` + Analytics **By Organization** tab.
   - Org: cleared vs not-cleared members, members vs non-members, growth vs previous term (`OrgMembership.joinedAt`). Not done.
4. **Overview UI.** ~~Wire the AY/semester selector to every card; remove the hardcoded "2.4h Review speed"~~ **Done:** selector supports current term, any past term, and all semesters; all cards and panels use the selected scope, and the placeholder operations metrics were replaced with live term-scoped counts. ~~Derive course stats from `departmentStats` instead of the hardcoded BSIT/BSBA list.~~ **Done:** the enrollment chart is generated from every `departmentStats` entry.
5. **Clarify labels.** ~~Tooltip/definition per metric and the term it covers.~~ **Done for term scope:** the page header names the scope and each card's trend line repeats it.

**Acceptance:** switching term changes every count and uses that term's roster; a two-term fixture yields different numbers; no placeholder metrics.

## Phase 4 — Master lists, review queue, report correctness (M/L, ~2 weeks)

1. **Review queue for SAS-owned requirements.** Admin queue of `SUBMITTED` requirements, oldest first, with proof preview, student/requirement context, and actions `CLEARED` / `FLAGGED` / `DEFICIENT` with mandatory remarks for the latter two. Notifications on every decision. Organizations verify their **own** requirements directly in the master checklist; they never get a final-clearance approve button.
2. **Cleared vs Not Cleared lists.** Explicit server-side filter on the admin master list and org Students view (`Cleared`, `In Progress`, `For Review`, `Not Started`), with student ID + name visible for walk-in signing. Server-side pagination/virtualized rows for 2,000+.
3. **Fix filter outputs.** Stage/labels derived from the same evaluator (Phase 1) instead of client heuristics in `src/views/org/Students.tsx:105`.
4. **Deficiency Ledger / Clearance Requirements Summary empty outputs.** Reproduce with a term fixture. Check: no active term, requirement rows never synced for the term, profile/course mismatches, and active-term-only queries. Add an explicit "No active term" state instead of an empty report.
5. **Violations for orgs (decision 4).** Hide violations from org accounts by default. SAS can opt an org in only when that org's clearance process actually uses violations; when enabled, show own-filed records only. Campus-wide counts remain admin-only.
6. Report export tests for non-empty ledgers and sheet names.

**Acceptance:** requirement-level verification works for admins and owning orgs; no final-clearance override exists; the queue drains oldest-first; each tab/filter returns exactly its rows; reports render real data or an explicit "no term/data" state; orgs without opt-in never receive violation data.

## Phase 5 — Data integration standardization (M, ~1 week; template details pending Q6)

1. **Canonical template.** Versioned columns from the real SAS sample (expected baseline: `schoolId, firstName, middleName, lastName, course, yearLevel, section, department, status, email`), published as `/data-integration/template` (xlsx + csv) and downloadable from the import UI.
2. **Strict validation.** Required headers, unknown-column warning, per-row errors with row numbers, reject-all vs partial modes (recommend all-or-nothing for a clean batch). Google Sheets exports handled as CSV/XLSX upload (no URL import today).
3. **Post-import sync.** Students/profiles, **EnrollmentRecord rows for the imported term**, term requirements, org memberships (Phase 2 rules), archive publish (exists), notification (exists). Analytics reflect the batch with no manual cache step.
4. Import test with the published template and a deliberately broken file.

**Acceptance:** importing the published template creates both profiles and enrollment rows; wrong headers fail with a file-level message; no hardcoded header assumptions remain.

## Phase 6 — Compact UI (M, ~1 week, parallel after Phase 1)

- Shared table primitives: tighter row padding/heights, `text-xs`/`text-sm` for data, sticky headers, denser filters.
- Apply to Master Checklist, student lists, reports, dashboards.
- Target: ~50 rows visible at 1080p; no horizontal scroll at common widths.
- Keep accessibility: ≥12px body text, 40px touch targets on mobile.

## SAS consultation prerequisite (from recording section 8)

Before the IT evaluation, the team must:

1. Ask SAS for a consultation schedule and show the current system.
2. Ask whether a formal letter is needed and whether it can follow after the schedule is agreed.
3. Walk SAS through the decisions above, especially membership/course applicability, SSG scope, violation visibility, and who verifies requirements.
4. Capture SAS corrections before treating any item in this plan as final.

Nothing in the decision log should be presented to SAS as already approved.

## Suggested order

```
Phase 0 (audit + Q3 matrix + Q6 sample)
   └─ Phase 1 (clearance engine, admin-only approval)
        ├─ Phase 2 (applicability/CRUD)  ← needs Q3
        │    └─ Phase 4 (queue/lists/reports)
        ├─ Phase 3 (enrollment + term dashboards)
        └─ Phase 6 (compact UI, parallel)
   └─ Phase 5 (import template + enrollment write)  ← needs Q6
```

## Test & rollout strategy

- Unit: evaluator (term, membership, status targets), applicability filtering, transition guard (org cannot approve).
- Integration: every status-changing route with RBAC; review queue; report endpoints per term; import template.
- Regression: existing `core-api` report export test may need updating if sheet contents change — run `--maxWorkers=1` per AGENTS.md.
- Migration: additive columns first, backfill scripts (applicability clean-up, enrollment synthesis), verify counts, then remove hardcoded maps. Back up before `db push` on Neon.
- UAT: scripted walkthrough with SAS matching the decision log.

## Risks / watch-outs

- Removing org **final-clearance** rights is a behavior change; orgs retain requirement-level verification. Confirm with SAS before shipping and notify org users.
- Membership scope and SSG-as-campus-wide are engineering assumptions from outside the recording; validate them with SAS.
- Switching seeded clearance defs to org ownership changes who is required: students in the course but not members would lose those requirements. Dry-run the affected counts per org before the backfill.
- Deleting inapplicable requirement rows can erase manual overrides — restrict to `PENDING`, audit every deletion, dry-run first.
- Synthesized enrollment rows reflect current profiles, not the historical truth; label them and replace with real per-term imports as they arrive.
- Term-scoping reports changes expected numbers.
- `syncDefaultOrgMembershipsBatch` loops per student (`syncOrgCustomRequirements`); batch it in Phase 2 for 2k imports.
- Org membership is auto-created from course, blurring "member vs non-member"; Phase 2 must define this before comparison analytics are trustworthy.
- Schema changes land on the shared Neon branch; coordinate timing/backup.

## Remaining open questions

1. **Q3 — applicability:** confirm whether membership scope is correct at all, whether SSG is campus-wide, and whether per-student exceptions are needed. Also confirm the org mapping for `req_padc`/`req_joes`/`req_jfms`/`req_ymo`/`req_oeas`, and name owners for `req_it_club`/`req_edu_club`/`req_biz_club`.
2. **Q4 — violation visibility:** confirm which orgs (if any) use violations in their clearance process and should be opted in. Default remains hidden.
3. **Q6 — import template:** sample spreadsheets from registrar and an org membership list.

---

## Appendix — Requirement applicability matrix (to complete with SAS)

Applicability below reflects the implemented **assumption** of membership scope for org-owned requirements. The recording only establishes that requirements a student does not need should be hidden and that admin controls definitions. The last column is pending SAS confirmation.

| Code | Requirement | Target today | Who gets it today | Who must comply? |
|---|---|---|---|---|
| `req_valid_id` | Validated ID | All | All students | All students |
| `req_class_slip` | Class Admission Slip (No Pending) | All | All students | All students |
| `req_handbook` | Student Handbook Confirmation | All | All students | All students |
| `req_email_receipt` | Email Receipt Verification | All | All students | All students |
| `req_guidance` | Guidance Slip | All | All students | All students |
| `req_admission` | Admission Office Slip | All | All students | All students |
| `req_medical` | Medical & Dental Unit Slip | All | All students | All students |
| `req_library` | Librarian Verification Slip | All | All students | All students |
| `req_org_slip` | Orgs & Clubs Slip | All | All students | All students |
| `req_yearbook` | Yearbook / Graduation Pictorial Claim | Graduated only | Graduated students | Graduated students |
| `req_ssg` | SSG Clearance | All | All students | All students (campus-wide org) |
| `req_padc` | PADC Clearance | BSIT | All BSIT students | PADC members |
| `req_it_club` | IT Club Receipt | BSIT | All BSIT students | IT Club members (org not created yet) |
| `req_ymo` | YMO Clearance | BEEd | All BEEd students | YMO members |
| `req_edu_club` | Education Club Receipt | BEEd | All BEEd students | Education Club members (org not created yet) |
| `req_joes` | JOES Clearance | BSBA-OM | All BSBA-OM students | JOES/OM members |
| `req_jfms` | JFMS Clearance | BSBA-FM | All BSBA-FM students | JFMS/FM members |
| `req_oeas` | OEAS Clearance | BSOA | All BSOA students | OEAS/BSOA members |
| `req_biz_club` | Business Club Receipt | BSBA-OM | All BSBA-OM students | Business Club members (org not created yet) |

Default memberships today (hardcoded): BSIT → SSG, PADC; BEEd → SSG, BEED; BSBA-OM → SSG, OM; BSBA-FM → SSG, FM; BSOA → SSG, BSOA. Because every course auto-joins its org, member scope and course scope usually coincide — the difference appears when a student leaves/never joins the org, or joins an org outside their course.

Also confirm: should a student who is not in the course but joins the org (e.g., a BSBA student in PADC) still get the org's requirement? Today the course check and membership check are conflated.
