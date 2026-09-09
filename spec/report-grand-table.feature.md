# Report Page — Grand-Table Feature Specification

> Feature scope (confirmed with user):
> - Keep the existing Report page components (Organization Archive table + ReportViewerModal) **unchanged**.
> - **Type A — Imported File Content:** after a file is imported, the system lists all the content of that file (per-batch ledger).
> - **Type B — Masterlist:** a comprehensive view of all live records: Student Records, Organization Members, Violation Records, Submitted Documents, Clearance Status (mirroring the Data Integration "Supported Data Types Reference").
> - The Organization Archive remains tab 1; **all record types (Type A + Type B) live in a single "Masterlist" tab** (tab 2) with a "Filter Record Type" dropdown, so one table is reused and filtered per type.

---

## TYPE A — Imported File Content (per-batch ledger)

## Feature: Batch list

### Scenario: admin browses all imported files

```gherkin
Given the admin previously executed DATA_IMPORT_BATCH imports
When the admin opens the Report page and selects the "Imported File Content" tab
Then a list of imported batches is shown
And each batch shows fileName, term, createdCount, updatedCount, and importedAt
And the list is ordered newest-first
```

### Scenario: no imports yet

```gherkin
Given no import has ever been executed
When the admin selects the "Imported File Content" tab
Then the tab shows a "No imports yet" empty state
And the page does not error or crash
```

## Feature: Batch contents (the file's rows)

### Scenario: admin opens a batch and sees exactly what the file contained

```gherkin
Given an import batch exists for file "first_year.csv" with 3 created + 0 updated rows
When the admin clicks that batch
Then the tab renders a table of that file's sanitized rows
And each row shows rowNumber, schoolId, firstName, lastName, course,
  yearLevel, section, department, campus, and the action taken
And the header shows the batch fileName, term, createdCount, updatedCount, and date
```

### Scenario: rows reflect the action taken per record

```gherkin
Given a batch where row 2 was created (`action=CREATED`) and row 5 was updated (`action=UPDATED`)
When the admin views the batch contents
Then row 2 shows "Created" and row 5 shows "Updated"
# (DISCREPANCY rows, if any, show "Discrepancy" and are excluded from create/update counts)
```

### Scenario: batch contents are preserved after the fact

```gherkin
Given a batch was imported months ago
When the admin opens it today
Then the rows shown are an exact record of what that file contained at import time
# (provenance is snapshotted, not recomputed from the live DB)
```

---

## TYPE B — Masterlist (master records)

## Feature: Student Records (Masterlist filter)

### Scenario: admin views all student records

```gherkin
Given the system has students with profiles in the database
When the admin selects "Student Records" in the Filter Record Type dropdown
Then the Masterlist renders a table with columns ID, Name, Course, Year, Section, Status
And each row shows the student's schoolId, full name, course, yearLevel,
  section, and profile Status
And the table is sortable by clicking column headers
And the admin can download the current view as CSV
```

### Scenario: student records respect search

```gherkin
Given the Student Records view shows many students
When the admin types "9031" in the view's search box
Then only rows whose schoolId or name contains "9031" are shown
```

## Feature: Student Clearance List (from /reports/summary roster)

### Scenario: roster matches the live summary computed for the dashboard

```gherkin
Given an active academic term and students with requirement rows
When the admin selects "Student Clearance List" in the Filter Record Type dropdown
Then the Masterlist renders each student's schoolId, name, course, department,
  year, progress (cleared/total), and overall status
And those values equal the roster computed by GET /reports/summary
```

### Scenario: roster row drills into the student dossier

```gherkin
Given the Student Clearance List shows a row for student 903111222
When the admin clicks the row
Then the app navigates to /admin/students/:id for that student
And the StudentDetail view shows the profile, requirement matrix, and academic history
```

## Feature: Organization Members (Masterlist filter)

### Scenario: admin views flat membership records

```gherkin
Given organizations and org memberships exist
When the admin selects "Organization Members" in the Filter Record Type dropdown
Then the Masterlist renders columns ID, Org, Position, Date Joined, Status
And each row shows the member schoolId, student name, org name, role,
  joinedAt date, and membership status
```

## Feature: Violation Records (Masterlist filter)

### Scenario: admin views violation records (when data exists)

```gherkin
Given StudentViolation records exist for students
When the admin selects "Violation Records" in the Filter Record Type dropdown
Then the Masterlist renders columns ID, Case Number, Offense, Description,
  Incident Date, Severity, Status
```

### Scenario: Masterlist remains graceful when there is no violation data

```gherkin
Given no StudentViolation records exist
When the admin selects "Violation Records" in the Filter Record Type dropdown
Then the Masterlist shows a "No violation records" empty state
And the page does not error or crash
```

## Feature: Submitted Documents (Masterlist filter)

### Scenario: admin views submitted requirement documents

```gherkin
Given students have StudentRequirement rows with a proofDocumentUrl
When the admin selects "Submitted Documents" in the Filter Record Type dropdown
Then the Masterlist renders columns ID, Type (requirement name), Filename, Date, Status
And each row shows the student's schoolId and name, the requirement's name,
  a filename derived from the proofDocumentUrl, and the requirement status
```

## Feature: Receipt Records (Masterlist filter, not implemented)

### Scenario: filter exists and shows an empty state until receipts are supported

```gherkin
Given no Receipt model exists in the database
When the admin selects a receipt option in the Filter Record Type dropdown
Then the Masterlist renders the section header with columns ID, Receipt#, Amount, Date, Org
And shows a "No receipt records" empty state
And notes that receipt tracking is not yet implemented
```

## Feature: Clearance Status (Masterlist filter)

### Scenario: admin views clearance status records

```gherkin
Given students have StudentRequirement rows in the active term
When the admin selects "Clearance Status" in the Filter Record Type dropdown
Then the Masterlist renders columns ID, Status, Verified By, Date
And each row shows the student schoolId, requirement name, current status,
  the verifier's name (or — when unverified), and verifiedAt date
```

## Feature: Recent imports listed on the report

### Scenario: import summary shown alongside the grand table

```gherkin
Given the admin previously executed imports
When the masterlist fetch resolves
Then the payload includes the latest import batches
And the Submitted Documents (or an "Imports" summary line) lists fileName,
  importedCount, updatedCount, term, and date for the last 10
```

---

## Feature: Organization Archive preserved

### Scenario: existing view is unchanged

```gherkin
Given the Report page currently shows the Organization Archive table
When the admin opens the Report page
Then tab 1 is the Organization Archive
And it shows the same orgReports table, search box, category filter,
  and ReportViewerModal as today
```

---

## Technical Acceptance Criteria

- [ ] `POST`-time provenance: `executeBatchImport` persists a snapshot of the sanitized rows + per-row action into `import_batches` within the same transaction as the import.
- [ ] `GET /reports/import-batches` (ADMIN) returns newest-first batch list with counts; `GET /reports/import-batches/:id` returns the stored rows with rowNumber + action.
- [ ] Batch contents are snapshots (not recomputed from live DB) — reopening a batch shows the file as it was.
- [ ] `GET /reports/ledgers` (ADMIN) returns `{ activeTerm, students, roster, memberships, violations, docSubmissions, imports }` typed to mirror the master sections.
- [ ] The Report page renders both types: Type A tab (batch list + batch rows) and Type B tabs (grand-table sections); both reuse the `<GrandTable>` primitive.
- [ ] Organization Archive code path untouched (tab 1 renders existing `orgReports` + `ReportViewerModal` code).
- [ ] `<GrandTable>` is reusable: sortable headers, client-side search, CSV download, empty state.
- [ ] Roster values equal `computeComplianceSummary().roster` (shared builder — no duplicated logic).
- [ ] `npx tsc -b`, `npx tsc -p server/tsconfig.json --noEmit`, and `eslint` pass on changed files.
- [ ] Empty sections (violations, receipts) render headers + empty states without erroring, even before the user's violations schema is merged / Receipt model exists.