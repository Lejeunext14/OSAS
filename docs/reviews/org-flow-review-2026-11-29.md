# Organization Flow Review — 2026-11-29

**Scope:** The end-to-end Organization flow: creation, login, dashboard, member roster, member detail, Master Checklist / requirement verification, requirements page, uploads, reports, and deactivate/archive/restore/purge.

**Method:** Static review of the frontend views/components, API client, Express routes, services, Prisma schema, tests, and planning docs. No live browser session or production database was used. Every claim below is tied to a current `path:line`.

**Verdict:** The happy path works for the seeded orgs, but the flow has two competing definitions of "the org's students", the org cannot verify its primary clearance requirement in the UI, and a newly created org lands in a partially configured state. Reports and the archive lifecycle also have correctness/security gaps.

---

## 1. Flow as implemented

| Step | Entry point | Backend | Current state |
|---|---|---|---|
| 1. Create org | Admin > Organizations > Register New Group (`AddOrganizationWizard.tsx`) | `POST /organizations` (`organizations.routes.ts:243`) | Partial. No target course, no clearance requirement, no audit entry. |
| 2. Org login | `ORG-<orgCode>` | `POST /auth/login` (`auth.routes.ts:145`) | Works. Deactivated/archived org is blocked at login only. |
| 3. Dashboard | `/org` (`OrgDashboard.tsx`) | `GET /students` + `GET /organizations/:id/clearance-checklist` | Counts come from two different populations. |
| 4. Members | `/org/students` (`Students.tsx`) | `GET /organizations/:id/members` + checklist + violations + `GET /students` | Roster is membership-based; status is checklist-based. |
| 5. Member detail | `/org/students/:id` (`StudentDetail.tsx`) | `GET /students/:id` | Requirement matching is client-side and incorrect for 4 of the 6 seeded orgs. |
| 6. Master Checklist | Modal from Students (`BulkRequirementChecklistModal.tsx`) | Checklist + `PATCH /students/:id/requirements/:reqId` | Only org-owned custom requirements get a Verify checkbox. The org's own clearance requirement does not. |
| 7. Requirements | `/org/requirements` (`Requirements.tsx`) | `GET /organizations/:id/requirements` | Read-only, and only lists org-owned custom definitions. The org's main clearance requirement is absent. |
| 8. Uploads | `/org/uploads` (`Uploads.tsx`) | `GET/POST /documents` | Org-scoped listing and upload work. Destination is cosmetic; oversize files are only warned about. |
| 9. Reports | `/org/report` (`Reports.tsx`) | `GET /organizations/:id/reports/summary` + `/analytics` | Live data when it succeeds; fabricated fallback data on failure, dead export actions, mismatched scopes. |
| 10. Lifecycle | Admin > Organizations | `DELETE`, `/restore`, `/purge` (`organizations.routes.ts:348-568`) | Archive works, but an already-issued token is not invalidated. Purge has an inconsistent document-cascade. |

---

## 2. The central problem: two definitions of "the org's students"

The portal mixes two populations that only happen to coincide in the seed data:

1. **Membership population** — `OrgMembership` rows. Used by the Students page, member add/remove/role/status, violation filing, and report analytics.
2. **Requirement-applicability population** — `RequirementScope` (`ORG_MEMBERS`, `COURSE`, `ALL_STUDENTS`). Used by the clearance checklist, dashboard cleared/pending counts, reports summary, and CSV/XLSX export.

`resolveRequirementScope` derives `COURSE` for the seeded clearance definitions because they have a `targetCourse` and no `orgId` (`requirementApplicability.service.ts:31-42`; seed definitions at `prisma/seed.ts:71-78`). A read-only check against the seeded test database confirmed `req_padc` has `orgId = null`, `scope = null`, `targetCourse = 'BSIT'`, and PADC owns zero requirement definitions. It also showed 4 active PADC memberships vs 4 BSIT students: the two populations coincide in the seed, which is why the divergence is not visible on a fresh database. Consequences:

- For PADC, BEEd, OM, FM, and BSOA, the checklist includes **every student in that course**, not just members (`orgClearance.service.ts:176-202`). That is why the checklist test asserts all BSIT rows (`core-api.test.ts:1077-1089`).
- The Students page roster is built only from memberships (`Students.tsx:96-155`).
- Removing a member deletes the membership but only deletes requirement rows for definitions whose `orgId` equals the org (`organizations.routes.ts:1247-1259`). Seeded clearance definitions have `orgId = null`, so the removed student keeps the requirement, stays in the checklist, stays in the dashboard counts, and stays in the reports summary.
- Deactivating a member (`PATCH /:id/members/:userId`, `organizations.routes.ts:1293-1398`) does not remove or restore requirement rows at all. The UI tooltip says the status controls "access to org requirements" (`OrgMembersPanel.tsx:273`), but for `COURSE`/`ALL_STUDENTS` scopes the checklist ignores membership status entirely.
- The dashboard's "Total Members" is actually the course roster from `GET /students` (`OrgDashboard.tsx:39-45`, `70-82`), while its cleared count is the checklist (`OrgDashboard.tsx:65-66`). The card label and the roster page disagree after any manual membership change.
- Report analytics counts active memberships (`organizations.routes.ts:1548-1562`), while report summary counts the checklist population (`organizations.routes.ts:1487-1496`). The pie chart and the "violations" KPI therefore describe different groups.

**Impact:** Membership controls appear to work but do not change the numbers the org is evaluated on. Remove-member copy is factually wrong for the seeded orgs (`Students.tsx:574`, `OrgMembersPanel.tsx:322,346`).

**Recommendation:** Pick one population per org and derive every surface from it. The least disruptive option is:
- Keep `COURSE`/`ALL_STUDENTS` for clearance applicability, but make the Students page, dashboard, reports, and export all use the checklist population; or
- Make org-managed clearance membership-based for every org (keep SSG as `ALL_STUDENTS`) and migrate seeded definitions to `scope = ORG_MEMBERS`.
Either way, removal/deactivation must explicitly withdraw or retain the resolved org requirement using `resolveOrganizationRequirementDef`, not only `orgId`-owned definitions.

---

## 3. Findings by severity

### Critical / high

#### ORG-01 — New orgs are created without a target course or a clearance requirement
`POST /organizations` creates only the login user and the organization (`organizations.routes.ts:257-275`). The wizard never collects `targetCourse` (`AddOrganizationWizard.tsx:17-20`, `47-52`), and the admin profile editor does not expose it either (`OrgManagement.tsx:94-103`). No requirement definition is created for the new org.

Effects:
- With `targetCourse = null`, `GET /students` returns **all students** to the new org (`students.routes.ts:70-77`), so the dashboard's "Total Members" is the whole student body.
- `getOrgClearanceChecklist` cannot resolve a requirement, falls back to `ORG_MEMBERS` scope, and labels the column `${orgCode} Clearance` even though no such definition exists (`orgClearance.service.ts:171-174`, `220-226`).
- The checklist query then filters only by term because `requirementId` is `undefined` (`orgClearance.service.ts:194-199`). Prisma drops undefined filters, so `st.requirements[0]` can be **any** of the student's term requirements. A brand-new org can display another requirement's CLEARED/PENDING status as if it were its own.
- `GET /reports/summary` returns 404 when the definition is missing (`organizations.routes.ts:1477-1482`), so the Reports page falls back to the hardcoded dummy chart.

**Recommendation:** Make onboarding atomic: require a target course/scope, create (or explicitly attach) a clearance requirement definition, assign it to the applicable students, and audit the creation. Until configured, return an explicit "not configured" state instead of a synthesized checklist.

#### ORG-02 — The org's primary clearance requirement cannot be verified from the UI
The backend explicitly allows an organization to verify its own resolved requirement, including seeded definitions (`students.routes.ts:743-771`; tested in `core-api.test.ts:725-770` and `requirement-scope.test.ts:232-256`). The only org UI path is the Master Checklist.

That modal only renders a Verify checkbox when the requirement code is in `getCustomRequirements` (`BulkRequirementChecklistModal.tsx:131`, `355-366`), and that endpoint returns only definitions with `orgId = org.id` (`organizations.routes.ts:839-842`). Seeded clearance definitions have `orgId = null`, so on a fresh database **no org gets a checkbox at all** — including PADC, whose `req_padc` is the org's core responsibility.

**Recommendation:** Return the resolved requirement definition id (and the student-requirement id, when one exists) in the checklist payload, and render the Verify action from that. Keep SAS-only definition CRUD; this is requirement-level verification, which the backend already permits.

#### ORG-03 — Student detail shows the wrong requirements for OM, FM, BEEd, and BSOA
`StudentDetail.tsx` tries the pattern `req_<orgcode>`, then the org's custom codes, then falls back to **any** requirement with `category === 'ORGANIZATION'` (`StudentDetail.tsx:88-103`). The seeded definitions are:

- `req_ssg` — category `ORGANIZATION`
- `req_padc`, `req_ymo`, `req_joes`, `req_jfms`, `req_oeas` — category `DEPARTMENTAL` (`prisma/seed.ts:71-78`)

So PADC (`req_padc`) and SSG (`req_ssg`) match explicitly, but OM (`req_joes`), FM (`req_jfms`), BEEd (`req_ymo`), and BSOA (`req_oeas`) fall through to the fallback and display **SSG Clearance** as the org's requirement. The page's "Organization Status" badge is then computed from the wrong rows (`StudentDetail.tsx:147-148`). The fallback also leaks other organizations' `ORGANIZATION`-category requirements onto the profile.

**Recommendation:** Stop duplicating resolver logic in the client. Include the resolved requirement definition code/name (and the org's custom definition codes) in `GET /students/:id` for organization actors, or add a small `GET /organizations/:id/students/:studentId/requirements` endpoint and render exactly that.

#### ORG-04 — Submitted / flagged / deficient proof is reported as "Missing Requirements"
`getOrgClearanceChecklist` returns the real `ReqStatus` (`orgClearance.service.ts:213`), which can be `SUBMITTED`, `FLAGGED`, or `DEFICIENT` (`prisma/schema.prisma:42-48`). The Students page maps only `CLEARED -> Complete` and `PENDING -> For Review`; everything else becomes `Missing Requirements` (`Students.tsx:170-174`). A student who just uploaded proof (`SUBMITTED`) therefore appears as missing requirements.

Reports has the same blind spot: `pendingCount` counts only `PENDING`, and the residual is labeled "No Records" (`Reports.tsx:73-84`, `organizations.routes.ts:1493-1496`). Submitted/flagged/deficient students are counted as having no record.

**Recommendation:** Define a shared status-to-stage mapping. At minimum: `CLEARED -> Complete`; `SUBMITTED -> For Review / Awaiting SAS`; `PENDING`, `FLAGGED`, `DEFICIENT -> Needs Attention`; no record -> Missing.

#### ORG-05 — Archiving does not invalidate an already-issued token
Archive disables the org login (`organizations.routes.ts:378-387`), but `authenticateToken` only verifies the JWT and never checks `isActive` (`auth.middleware.ts:25-43`). `GET /auth/me` also does not check `isActive` (`auth.routes.ts:300-330`). Tokens live for 7 days (`auth.routes.ts:232-242`), and archive does not clear `activeSessionId`/`activeDeviceId`.

An org that was logged in when archived can keep calling every authenticated endpoint until its token expires. Routes that do not check `deletedAt` (member add/update/remove, checklist read, requirement assignment) still execute for that org.

**Recommendation:** Add an account-state check to `authenticateToken` (or a `tokenVersion` claim) and clear active sessions on deactivate/archive. At minimum, re-check `isActive` and `organization.deletedAt` in organization routes.

#### ORG-06 — Reports can display fabricated compliance data
`Reports.tsx` initializes the pie with 65/25/10 and the KPI fallback with `142` (`Reports.tsx:21-27`, `207-221`). The load failure path only logs a warning (`Reports.tsx:88-91`), so any failed summary request (including the guaranteed 404 for a new org) leaves the dummy values on screen as if they were live. The KPI labeled "Total Students" actually renders `totalViolations + " violations"` (`Reports.tsx:207-221`).

The surrounding claims are also not backed by the system: "Compliance data is synchronized every 15 minutes" is static copy (`Reports.tsx:257-259`), "Generate PDF" is an `alert` (`Reports.tsx:106-108`), and the Export Sheets modal's Generate button just closes the modal (`ExportConfigModal.tsx:71-80`) with hardcoded Q2 2026 date options.

**Recommendation:** Start with an empty/error state, never with plausible fake numbers. Fix the KPI label/data. Wire the existing XLSX export endpoint or remove the export controls. Remove the unsupported sync claim.

#### ORG-07 — Violation visibility is only half enforced
`showViolations` hides reads (`violations.routes.ts:83-86`; `students.routes.ts:379-385`), but:
- `POST /violations` does not check it (`violations.routes.ts:141-195`). An org with violations hidden can still file one, receive a success response, and then see nothing when it reloads; the student still gets a notification.
- The org UI always renders "Log Violation" (`StudentDetail.tsx:336-343`).
- `GET /organizations/:id/reports/analytics` ignores `showViolations` entirely and returns violation counts (`organizations.routes.ts:1514-1584`).
- `PATCH /violations/:id` writes `status` without validating the enum (`violations.routes.ts:299-309`). An org can set `EXPUNGED`, bypassing the documented rule that only admins may expunge. `POST` has the same missing severity/status validation (`violations.routes.ts:141-195`).

**Recommendation:** Decide whether hidden means "cannot read" or "cannot use". If hidden, block writes and return zero analytics; if orgs must file, let them read back their own newly filed record. Validate `severity`/`status` against the enums and forbid `EXPUNGED` for organization actors.

### Medium

#### ORG-08 — Cross-course student data is reachable outside the student-detail guard
`GET /students/:id` correctly scopes course orgs to their course or membership (`students.routes.ts:401-409`). Two neighbouring endpoints do not:
- Clearance slip: an organization may fetch any student's PDF (`students.routes.ts:668-672`).
- Requirement proof download: only the student-role check exists, so any authenticated org (or admin) can download any requirement document by id (`students.routes.ts:1401-1416`).

**Recommendation:** Apply the same course/membership check to both endpoints, and restrict proof downloads to the owning student, an admin, or an org that owns/applies to that requirement.

#### ORG-09 — Organization detail exposes the full roster to every authenticated user
`GET /organizations/:id` has no role restriction and includes every membership with profile data (`organizations.routes.ts:108-150`). A student token can enumerate any org's member names, school IDs, courses, years, and sections. The payload is also unpaginated, so SSG returns the entire student body. The paged member endpoint already exists for the legitimate consumers.

**Recommendation:** Restrict `GET /:id` to admin and the owning organization, or return counts/summary only to other roles. Point the Add Member modal at a lightweight org-summary response instead of loading all members just to read `targetCourse` (`AddOrgMemberModal.tsx:26-45`).

#### ORG-10 — Term scoping is inconsistent across surfaces
- Dashboard and Students pass an explicit term id, which activates the official term roster filter (`orgClearance.service.ts:164-169`).
- Reports initially passes no term id, so summary counts every student in scope regardless of official term enrollment (`organizations.routes.ts:1486-1491`). Selecting a term changes the population.
- The Master Checklist always fetches the active term, ignoring the term selected on the Students page (`BulkRequirementChecklistModal.tsx:50-74`).
- Student detail always defaults to the active term and ignores the remembered org scope used by the other pages (`StudentDetail.tsx:41-50`).

**Recommendation:** Thread the selected term through every org surface and use one term-resolution helper. Make an invalid/unknown term an explicit error rather than silently falling back to the active term.

#### ORG-11 — Read endpoints write, including into historical terms
`GET /organizations/:id/requirements` calls `backfillOrgRequirementAssignments` on every read (`organizations.routes.ts:844-851`), and every org student-detail read does the same (`students.routes.ts:353-360`). The assignment helper writes to all applicable students for the given term (`orgClearance.service.ts:60-104`).

Because student detail accepts an arbitrary `termId`, opening a past-term student creates past-term requirement rows for today's students. For SSG (`ALL_STUDENTS`) this can touch the whole student body per view.

**Recommendation:** Move backfill to explicit migrations/admin actions, or restrict it to the active term and throttle it. Do not mutate historical terms from a GET.

#### ORG-12 — Requirement reorder accepts arbitrary definition ids
`POST /organizations/:id/requirements/reorder` never verifies that each `orderIds` entry belongs to the org; it updates by id directly (`organizations.routes.ts:1422-1435`). It is also a non-transactional `Promise.all`, so a bad id leaves a partial reorder. The endpoint is unused by the frontend.

**Recommendation:** Validate that every id is an org-owned definition, deduplicate, run in a transaction, and either wire it to a UI or remove it.

#### ORG-13 — Requirement CRUD has dead org branches and incomplete responses
`POST`, `PATCH`, and `DELETE /organizations/:id/requirements` are all `requireRoles(ADMIN)` (`organizations.routes.ts:876`, `963`, `1035`), yet each still contains an unreachable organization-ownership check (`887-890`, `975-978`, `1047-1050`). The create/patch responses omit `targetCourse` and `scope` even though they can be written (`940-951`, `1013-1023`). `targetCourse` is not validated against active programs on either write.

The Requirements page is read-only by design, but `ORG_REVISION_PLAN.md` still claims org-managed CRUD and drag-and-drop reorder. The unused client methods (`createCustomRequirement`, `updateCustomRequirement`, `deleteCustomRequirement`, `reorderCustomRequirements` in `api.ts`) reinforce the stale design.

**Recommendation:** Keep definition management SAS-only if that is the decision, but delete the dead org-ownership branches and stale client methods, validate `targetCourse`, and return the full definition shape.

#### ORG-14 — Purge unlinks documents and then cascade-deletes them
Purge sets `organizationId` to null on the org's archive documents (`organizations.routes.ts:536-541`), then deletes the org's user (`543-545`). `ArchiveDocument.uploadedBy` is `onDelete: Cascade` (`prisma/schema.prisma:421-423`), so every document uploaded by that org user is deleted anyway. The unlink suggests the docs were meant to survive; the cascade removes them.

**Recommendation:** Decide explicitly. To preserve history, reassign uploads to a system/admin user before deleting the org user, or change the relation to `SetNull` with a nullable uploader and a `uploadedByName` snapshot.

#### ORG-15 — Upload flow has cosmetic routing and an unenforced size limit
The upload modal says 10 MB and warns above it, but still submits (`InitiateUploadModal.tsx:29-47`, `86-97`); the server limit is 15 MB (`documents.routes.ts:12-16`), and Vercel functions cap near 4.5 MB. The destination select is sent as the document description (`Uploads.tsx:113-124`), while the history card derives "Routing To" from the uploader organization (`Uploads.tsx:24-32`), so an org upload displays its own code rather than SAS. The submission log timeline is synthesized from status, not stored events (`SubmissionLogModal.tsx`).

**Recommendation:** Block oversize files client-side (or enforce one documented limit server-side), remove or persist the destination field, and label the history as a document record rather than a submission log.

#### ORG-16 — Org creation and restore details
- `POST /organizations` stores the provided or default password as plaintext (`organizations.routes.ts:258-262`); login compares plaintext (`auth.routes.ts:151-153`). The default `orgcode123` is predictable. This is project-wide, but the org onboarding flow makes it the normal path.
- Creation writes no audit log, unlike every other org mutation.
- Duplicate org codes fall through to a generic 500, not a 409.
- Restore always sets `status = ACTIVE` (`organizations.routes.ts:443-447`), so an org that was manually deactivated before archiving comes back active.

**Recommendation:** Hash new credentials with the existing migration plan, require a password change/force reset for default passwords, audit creation, return 409 on duplicates, and restore the pre-archive status.

### Low / polish

- ORG-17 — "Review Docs" is a styled `div`; the row click navigates to a detail page that has no proof-document viewer or download (`Students.tsx:520-523`, `StudentDetail.tsx:277-325`). Organizations cannot actually review uploaded proof.
- ORG-18 — The violation badge is hidden whenever the org checklist status is `N/A` (`Students.tsx:424`), so members without an org requirement never show an active violation.
- ORG-19 — The Students table mixes the global student progress (`student.progress`) with the org-specific stage; a student can be "Complete" for the org while showing 50% progress or "For Signing" based on all university requirements (`Students.tsx:500-514`).
- ORG-20 — `getOrgClearanceChecklist` accepts a third `termId` argument in addition to `filters.termId` (`orgClearance.service.ts:149-153`); callers use both forms, which makes the term source easy to miss.
- ORG-21 — The checklist requirement-name fallback invents `${orgCode} Clearance` when no definition resolves (`orgClearance.service.ts:220-226`), masking configuration errors.

---

## 4. Test and documentation drift

- `core-api.test.ts:1062-1071` still expects `DELETE /organizations/:id` to hard-delete the org and user. The route now archives (`organizations.routes.ts:348-418`), so the org remains and this test cannot pass.
- `api-coverage.test.ts:271-278` PATCHes `role: 'Officer'`, but the route accepts only uppercase `OFFICER` (`organizations.routes.ts:1303-1305`), so the test expects 200 while the API returns 400.
- `docs/reviews/org-side-review.md` (2026-09-10) is stale: it says `GET /:id/members` does not exist, the org-scoped document listing is missing, and the Reports page is all mock. All three have changed.
- `ORG_REVISION_PLAN.md` claims org requirement CRUD, drag-and-drop reorder, and member removal UI are done. The current UI is read-only for requirements and has no reorder control; backend definition CRUD is admin-only.
- `conductor/org-live-portal.md` still lists `/org/requirements`, `/org/uploads`, and `/org/report` as stubs; they are live now.

**Recommendation:** Update these tests and docs as part of the fix, and add integration coverage for: new-org onboarding, remove-member effect on the checklist/reports, primary-requirement verification from the org UI path, archive token invalidation, and report term/population consistency.

---

## 5. Suggested fix order

1. **Decide the population model** (membership vs applicability scope) and write it down. This gates ORG-01, ORG-02, ORG-03, ORG-10.
2. **Fix new-org onboarding**: target course/scope, clearance definition, assignment, audit, and an explicit "not configured" response.
3. **Fix org verification**: expose the resolved requirement in the checklist payload and render the Verify action for it.
4. **Fix member lifecycle semantics**: removal/deactivation must withdraw or retain the resolved requirement, and the copy must match.
5. **Fix status mapping and reports**: remove fake defaults, correct the KPI, count non-cleared statuses correctly, fix export.
6. **Close the security gaps**: archive token invalidation, proof/slip scoping, org-detail roster exposure, violation write/expunge validation.
7. **Clean up**: dead org branches/client methods, reorder validation, historical-term backfill, stale tests/docs.

---

## 6. Files reviewed

**Frontend:** `src/views/OrgDashboard.tsx`, `src/views/org/Students.tsx`, `src/views/org/StudentDetail.tsx`, `src/views/org/Requirements.tsx`, `src/views/org/Uploads.tsx`, `src/views/org/Reports.tsx`, `src/components/org/*`, `src/components/admin/AddOrganizationWizard.tsx`, `src/components/admin/OrgProfileEditor.tsx`, `src/views/admin/OrgManagement.tsx`, `src/services/api.ts`, `src/utils/termScope.ts`.

**Backend:** `server/src/routes/organizations.routes.ts`, `server/src/routes/students.routes.ts`, `server/src/routes/violations.routes.ts`, `server/src/routes/documents.routes.ts`, `server/src/routes/auth.routes.ts`, `server/src/middleware/auth.middleware.ts`, `server/src/services/orgClearance.service.ts`, `server/src/services/requirementApplicability.service.ts`, `server/src/services/ruleEngine.service.ts`, `prisma/schema.prisma`, `prisma/seed.ts`.

**Tests/docs:** `server/src/__tests__/core-api.test.ts`, `server/src/__tests__/api-coverage.test.ts`, `server/src/__tests__/requirement-scope.test.ts`, `docs/reviews/org-side-review.md`, `ORG_REVISION_PLAN.md`, `conductor/org-live-portal.md`, `conductor/add-org-member.md`.
