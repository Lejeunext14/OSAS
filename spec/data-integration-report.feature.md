# Data Integration → Report Pipeline — Specification

> Feature scope (confirmed with user):
> - The **integrated/uploaded file flow** is the primary enrichment path: spreadsheet import must produce immediate, visible, and attributable student records.
> - Those records **must appear on the Report page** (roster + import history), feed the **dashboard analytics** (Overview + Analytics), be visible in the **student profile/dossier**, and be included in **Excel exports**.
> - The existing document-submissions view on the Report page is preserved; the compliance roster is a **new tab**, not a replacement.

---

## Feature: Spreadsheet import → report page visibility

### Scenario: an imported batch makes its students appear on the Report page

```gherkin
Given an admin has executed POST /data-integration/execute-import
  with validRecords for student IDs [1001, 1002, 1003] from file "first_year.csv"
And the import created 3 users + profiles + requirement matrix
And the DATA_IMPORT_BATCH audit log records fileName "first_year.csv", importedCount 3

When the admin opens the Report page and selects the "Student Roster" tab
Then the roster shows rows for 1001, 1002, 1003
And each row shows schoolId, name, course, department, year level, section,
  progress (cleared/total), and overall status
And a "Recent Imports" panel lists "first_year.csv" with importedCount 3
```

### Scenario: report roster respects course/department/status filters

```gherkin
Given the roster contains students across BEEd and BSIT departments
When the admin filters the roster by department "BSIT"
Then only BSIT students are shown

When the admin filters by overall status "Needs Attention"
Then only students with 0 cleared requirements are shown
```

### Scenario: clicking a roster row opens the student dossier

```gherkin
Given the Report page shows roster row for student 1001
When the admin clicks that row
Then the app navigates to /admin/students/:id for student 1001
And the StudentDetail profile view shows the imported profile fields,
  academicHistory entry "2025-2026 1st Semester", and the requirement matrix
```

### Scenario: imported students flow into dashboard analytics

```gherkin
Given 3 students were just imported from "first_year.csv" with status ACTIVE
When the admin opens Overview
Then /reports/summary totalStudents includes the 3 new students
And departmentStats distribution reflects their assigned department

When the admin opens Analytics
Then /reports/analytics reflects their requirements (pending until cleared)
  in the active term's totals
```

### Scenario: the exported Excel matches what the Report page shows

```gherkin
Given the Report page roster shows the current compliance summary
When the admin downloads /reports/export
Then the workbook contains 3 sheets: "Summary", "Department Clearance Status", "Student List"
And the "Student List" rows match the Report page roster (same schoolIds and statuses)
```

---

## Feature: Data provenance from import to report

### Scenario: a student row can be traced back to its source file

```gherkin
Given student 1001 was imported from "first_year.csv" on 2026-09-08
When the Report page roster is fetched
Then student 1001's row includes import source "first_year.csv" and the import date
```

> Implemented as: add `importBatchId`/`importedAt` to the profile in `executeBatchImport`
> (`server/src/services/dataIntegration.service.ts:483`) OR join the existing
> `DATA_IMPORT_BATCH` audit log; roster column renders whichever is chosen.

### Scenario: server-side re-validation still guards the flow

```gherkin
Given an admin submits validRecords to /data-integration/execute-import
When one record is missing a lastName
Then the import is rejected with 400
And a structured invalidRecords item { index, schoolId, errors: ["Missing Last Name"] } is returned
And no users or profiles were created (atomic rollback)
```

---

## Feature: Filtered/editable export

### Scenario: export honors the same filters as the roster

```gherkin
Given the roster is filtered by department "BSIT" and status "Cleared"
When the admin downloads the Excel export
Then "Student List" sheet only contains the filtered BSIT + Cleared rows
```

### Scenario: export includes the import-history sheet

```gherkin
Given there have been 2 completed imports in history
When the admin downloads the Excel export
Then the workbook contains an "Import History" sheet
And it lists both imports with fileName, importedCount, term, and date
```

---

## Feature clarity notes

- **Report page** = `/admin/report` (`src/views/admin/Report.tsx`). Today it renders submitted
  document reports via `ReportViewerModal`; the compliance roster tab is the new addition.
- **Overview** = `/admin` (`Overview.tsx`) using `GET /reports/summary` + `/reports/export`.
- **Analytics** = `/admin/analytics` (`Analytics.tsx`) using `GET /reports/analytics`.
- **History** = `GET /data-integration/history` (audit-log backed, `dataIntegration.routes.ts:194`).
- Roster/status types come from `server/src/services/reports.service.ts` (`ComplianceRosterRow`,
  `ComplianceSummary`).

## Test mapping (planned)

| Scenario | Test location |
|---|---|
| Import batch → roster visibility | `server/src/__tests__/core-api.test.ts` (data-integration describe) + FE component test for `Report.tsx` |
| Report roster filters | planned `server/src/__tests__/report-filters.test.ts` + FE filter unit test |
| Roster row → StudentDetail deep link | FE router test |
| Imported students in analytics | extend existing `computeClearanceAnalytics` tests |
| Export parity + Import History sheet | extend `reports` export tests (`buildSasWorkbook`) |
| Server-side re-validation 400/rollback | already covered in `core-api.test.ts` (mid-transaction rollback) |