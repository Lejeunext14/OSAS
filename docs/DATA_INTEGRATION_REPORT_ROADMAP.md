# Data Integration → Report Pipeline — Roadmap

> **Document Type:** Implementation roadmap for the integrated-file flow: spreadsheet import → student records → report page → analytics/dashboard → exports.
> **Status:** Baseline map of the current (implemented) flow + planned hardening steps.
> **Confidence for planned items:** Each planned change is tied to the exact source file/line where it lands.

---

## 1. The Pipeline at a Glance

```
Upload (.csv/.xlsx)            Validate                    Import (atomic)
     │                             │                            │
dataIntegration.routes.ts    validateRecords()      executeBatchImport()
     │                             │                     │ $transaction
     ▼                             ▼                     ▼
parseSpreadsheet()      duplicates-in-file        users + profiles
parseCsv()             DB-existing check        + requirement sync
suggestMapping()       name-discrepancy         + DATA_IMPORT_BATCH audit
                       (Dice similarity)
                                                     │
                                                     ▼
                                         (live) Student records,
                                         academicHistory, requirement matrix
                                                     │
        ┌──────────────────────────────┬─────────────┴──────────────────────┐
        │                              │                                    │
        ▼                              ▼                                    ▼
   Report page (admin)            Analytics (admin)               Student profile
   /reports/summary roster        /reports/analytics              StudentDetail.tsx
   department stats               weekly clearance                dossier view
        │                              │
        ▼                              ▼
   /reports/export (XLSX)        Overview.tsx (SAS metrics)
   buildSasWorkbook              /reports/summary + exportXlsx
```

## 2. Current State (Implemented — code references)

| Step | Endpoint / File | What happens today | Status |
|---|---|---|---|
| Parse | `POST /data-integration/preview` → `parseSpreadsheet` / `parseCsv` (`server/src/services/dataIntegration.service.ts:78,150`) | Headers + first 5 sample rows + `suggestMapping()` | ✅ |
| Validate | `POST /data-integration/validate` → `validateRecords` (`dataIntegration.service.ts:303`) | Per-row missing-field/unknown-course/duplicate checks; DB-existing detection; name-discrepancy via Dice bigram similarity | ✅ |
| Re-validate (server) | `revalidateRecords` (`dataIntegration.service.ts:445`) | `/execute-import` re-runs per-row checks on the client payload; structured 400 on tampered/stale data | ✅ |
| Import | `POST /data-integration/execute-import` → `executeBatchImport` (`dataIntegration.service.ts:483`) | One `$transaction` (60s): `user.createMany` → `profile.createMany` → requirement sync → `DATA_IMPORT_BATCH` audit log | ✅ |
| History | `GET /data-integration/history` (`dataIntegration.routes.ts:194`) | Reads `auditLog WHERE action = 'DATA_IMPORT_BATCH'`, top 20, returns fileName / importedCount / term / date | ✅ |
| Report data | `GET /reports/summary` → `computeComplianceSummary` (`server/src/services/reports.service.ts:35, reports.routes.ts:9`) | Counts students by `role=STUDENT`, filters requirements by active term, builds roster + `departmentStats` | ✅ |
| Analytics | `GET /reports/analytics` → `computeClearanceAnalytics` (`reports.service.ts:239, reports.routes.ts:27`) | Weekly cumulative cleared-sign-off series for the active term | ✅ |
| Export | `GET /reports/export` → `buildSasWorkbook` (`reports.service.ts:119, reports.routes.ts:47`) | 3-sheet XLSX: Summary, Department Clearance Status, Student List | ✅ |
| Org export | `buildOrgChecklistWorkbook` (`reports.service.ts:187`) | Org clearance checklist XLSX via org routes | ✅ |
| FE: import UI | `src/views/admin/DataIntegration.tsx` | File pick → validate file → show validation modal → execute import → live history list + alerts | ✅ |
| FE: report page | `src/views/admin/Report.tsx` | Tabbed: Organization Archive (kept verbatim) + Masterlist grand tables + Student Clearance List (roster) + Imported File Content (batch → rows drill-down). Built via `GrandTable` primitive + `getLedgers()`/`getImportBatches()` (see `REPORT_GRAND_TABLE_ARCHITECTURE.md`) | ✅ |
| FE: overview | `src/views/admin/Overview.tsx` | SAS metrics from `/reports/summary` + `/reports/export` download button | ✅ |
| FE: analytics | `src/views/admin/Analytics.tsx` | Weekly clearance chart from `/reports/analytics` | ✅ |

## 3. Gaps / Planned Work (in dependency order)

> **Status (2026-09-10):** P1 **done** — roster + imports landed on the Report page via the Grand-Table architecture (R1–R7). P2/P3/P4/P5 partially satisfied by that work; the specific items below are what remain.

### P1 — Make imported records visible on the Report page (highest priority) — DONE
- **Problem:** imported students appear in `Overview` (summary) and in `GET /students`, but the admin *Report* page (`src/views/admin/Report.tsx`) is framed around submitted document reports, with approval-status cards — it does not expose the compliance roster that `/reports/summary` computes (roster: 300+ lines are still in the summary payload but un-rendered).
- **Work items:**
  1. Add a roster tab/table to `src/views/admin/Report.tsx` rendering `summary.roster` (schoolId, name, course, department, year, section, progress, status) — reuse the `ComplianceRosterRow` type from `server/src/services/reports.service.ts:5`. — done (`Student Clearance List` tab)
  2. Add a "Last N imports" section on the same page sourced from `GET /data-integration/history`, so a freshly imported batch is immediately visible and linkable to roster rows. — done (`Imported File Content` tab, drill-down to batch rows)
  3. Keep the existing document-submissions view as a separate tab (it already works; do not delete). — done (Tab 1 Organization Archive kept verbatim)

### P2 — Report page filters & drilling — PARTIAL
- **Work items:**
  1. Frontend-only filters on the roster tab: course, department, year level, section, overall status (mirror the options used in `StudentManagement.tsx`). — PARTIAL: GrandTable provides column sort + search + the Masterlist "Filter Record Type" dropdown; full multi-select filters not replicated
  2. Row click → deep-link to `/admin/students/:id` (StudentDetail) so an imported student's profile + requirement matrix are reachable from the report. — outstanding
  3. Give `GET /reports/summary` optional `?course=&department=&yearLevel=&section=&status=` query filters (server-side), backed by the same `prisma.user.findMany` where-clause builders; extend today's single-shot fetch in `src/services/api.ts:611`. — outstanding

### P3 — Import provenance on the report — PARTIAL
- **Work items:**
  1. Ensure every imported student is attributable: `DATA_IMPORT_BATCH` already stores `payloadDelta.fileName` + `importedCount` + `term` (see `dataIntegration.service.ts:566`). Add `importedAt` / `importBatchId` on the profile (or a join via audit log) so the roster can show "Imported from <file> on <date>". — PARTIAL: batch → rows linkage exists on the Imported File Content tab; per-student attribution column on the roster is outstanding
  2. Surface that column in the report roster tab and in the student dossier (`StudentDetail.tsx`). — outstanding

### P4 — Analytics depth (import-aware) — OUTSTANDING
- **Work items:**
  1. Extend `/reports/analytics` with an "imported vs. pre-existing" breakdown (students created via `DATA_IMPORT_BATCH` vs. seeded/manual) so SAS can see batch-driven growth.
  2. Add department-level weekly series to the analytics payload (mirror `departmentStats` bucketing from `computeComplianceSummary`).
  3. Render the new series in `src/views/admin/Analytics.tsx`.

### P5 — Export parity — PARTIAL
- **Work items:**
  1. Add the roster + department filters (P2) into `buildSasWorkbook` so `/reports/export` honors the same filters as the page. — DONE via `buildFullReportWorkbook` (`reports.routes.ts:107`) which bundles the summary + all grand-table ledgers
  2. Add an "Import History" sheet to the workbook (`GET /data-integration/history` data). — outstanding
  3. Add `/reports/export` variant that accepts a `reportType` query for the org-checklist export path, or document that org exports remain at `buildOrgChecklistWorkbook`. — outstanding

## 4. SAS Organization Action-Plan Lane (aligned 2026-11-26)

### What the SAS file is

SAS supplied **OMSU Form SOA-05-A, “Monitoring Tool for Student’s Clubs and Organization Action Plan,” Rev. 01**. It is an **organization** form, not a student record:

- Name of Organization
- Campus
- Semester, A.Y.
- A six-column table: Objectives, Activities, Timeline, Key Person/s Involved, Actual Accomplishment, Variance
- Prepared by / Noted by / Verified by signatories

The supplied `.docx` is a blank template with one generic sample row. It contains no student numbers, names, programs, year levels, or sections.

### Distribution and submission flow

1. **SAS/Admin publishes the fillable Excel template.**
   - File: `templates/OMSU-SOA-05-A-Organization-Action-Plan-Template.xlsx`
   - Regenerate with: `npx tsx scripts/generate-org-action-plan-template.ts`
   - Publish through **Admin Overview → Student Handbook → Upload Handbook**, category **Org Template**.
2. **Organizations download it.**
   - **Organization → Uploads → Official Organization Templates** already lists items whose category contains `Org Template`.
3. **Organizations fill it in Excel.**
   - The workbook has the letterhead, organization fields, the six action-plan columns, one example row, blank rows, and the signatory block.
   - It also has an **Instructions** sheet. It has no student records.
4. **Organizations submit the completed file.**
   - **Organization → Uploads → Upload Document** stores it in `archive_documents` under that organization as `PENDING`.
   - SAS verifies it from the archive/report surface.

### Explicit boundaries

- This lane does **not** create `ImportBatch`, `User`, `Profile`, `EnrollmentRecord`, student requirements, or organization memberships.
- The template must not be uploaded through Data Integration student import. The importer requires Student Number, First Name, Last Name, and Academic Program, which this form does not contain.
- A filled action plan is an organization submission, not an enrollment list. It cannot enroll students or replace the official term enrollment file.

### Later structured support

If SAS wants action-plan rows queryable, add a dedicated model (for example `OrganizationActionPlan` + `OrganizationActionPlanItem`) and parse only filled workbooks. Do not reuse the student import tables.

## 5. Verification Checklist

- [ ] `npm run lint` clean after FE changes.
- [ ] `npx tsc -b` (FE) and `npx tsc -p server/tsconfig.json --noEmit` (server) clean.
- [ ] `npm test -- --run core-api` passes the data-integration + reports + backup suites.
- [ ] Manual: upload `students.csv` on Data Integration → import → open Report page → roster shows the new students with correct progress/status.
- [ ] Manual: exported XLSX contains Summary / Department / Student List sheets matching the on-page roster.

## 6. Out of Scope (for now)
- Fuzzy name matching *inside* `execute-import` (name discrepancy is currently a validation *flag* only — see `hasNameDiscrepancy` in `dataIntegration.service.ts:29`); an interactive discrepancy-resolution UI is tracked in `docs/PANEL_RECOMMENDATIONS_ROADMAP.md` (C4).
- PDF clearance-slip integration into the Report page (exists at `GET /students/:id/clearance-slip`; wiring it into the roster is optional follow-up).