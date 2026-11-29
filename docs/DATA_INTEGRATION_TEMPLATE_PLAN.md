# Template-Driven Student Data Integration — Plan

**Status:** Implemented — 2026-11-29.
**Date:** 2026-11-29
**Revision:** 2026-11-29 — review fixes applied. Data integration is handled entirely by `ADMIN`; no additional admin role.
**Scope:** Excel student-import template, semester selection/alignment, admin Settings upload entry point, and template downloads for organizations and admins.

---

## 1. What exists today

- `server/src/routes/dataIntegration.routes.ts`
  - `POST /preview`, `/validate`, `/execute-import`, `GET /history`, `DELETE /history/:id`.
  - All require auth; import actions are `ADMIN` only.
  - Multer accepts `.csv`, `.txt`, `.xlsx`, max 10 MB; legacy `.xls` is rejected.
- `server/src/services/dataIntegration.service.ts`
  - `parseSpreadsheet` / `parseExcel` reads only the **first worksheet**.
  - `suggestMapping` recognizes ID, name, course, year level, section, department, and campus aliases.
  - `validateRecords` requires Student ID, First Name, Last Name, and Course. Missing Year Level defaults to `1st Year`, Section to `A`, Department to `General Academic`, Campus to `San Jose`.
  - Import auto-registers unknown section names (inside the transaction) so they become selectable elsewhere.
  - `executeBatchImport` upserts one `EnrollmentRecord` per student for the selected `termId`; new students start as `PENDING_ID_VALIDATION`.
- `src/views/admin/DataIntegration.tsx`
  - Requires an existing target term, then preview → validate → resolve names → execute.
  - `validateFile(file)` does **not** send a term, so validation has no term context.
- `src/views/Settings.tsx`
  - System Management already loads terms, programs, sections, academic years, and year levels.
  - `refreshTerms()` selects the active term, not a newly created one.
  - `selectedTermId` already drives the global “Set Active Term” action.
- `src/views/org/Uploads.tsx`
  - Has an “Official Organization Templates” section using `api.guidelines.download`.
- `src/services/api.ts`
  - Private `downloadBinary()` handles blob downloads and `Content-Disposition`.
  - `api.terms.create` accepts `academicYear` + `term` and optional dates.
- Dependencies already include `exceljs` and `multer`. **No new package or database migration is needed.**

## 2. Recommended behavior

One file targets one semester. The semester is selected during upload, not written into individual rows.

### 2.1 Semester alignment semantics

This distinction matters:

- **Creating a semester** adds an `AcademicTerm` record only. It does not enroll or carry over any students.
- **Uploading the roster** creates or updates one `EnrollmentRecord` per listed student for that semester.
- Students not present in the file are untouched.
- New students enter `PENDING_ID_VALIDATION`; SAS completes ID validation later.
- Bulk carry-over of an entire previous roster is a separate existing feature and is **out of scope** here.

So “add a semester, then align students to it” means: create/select the term, then import the student file into that term.

### 2.2 Admin flow

1. Settings → System Management → new card **“Student Data Template & Import”**.
2. The card has two independent parts:
   - **Download Template** — a generic workbook, not tied to a semester.
   - **Import Students** — requires a **Target Semester**.
3. Choose a target semester from existing terms.
4. If it does not exist, **Add Semester**:
   - Academic Year must match `YYYY-YYYY`.
   - Semester is one of `FIRST_SEMESTER`, `SECOND_SEMESTER`, `SUMMER`.
   - Start/end dates are optional; the server applies its default PH calendar.
   - On `409 Term already exists`, refresh the list and select the existing term instead of failing.
   - On success, select the newly created term explicitly.
5. **Upload Filled Template** — choose `.xlsx` (or `.csv` for backward compatibility).
6. The card navigates to `/admin/data-integration` with the file and target term preselected. The existing wizard starts validation.
7. Before execution, the review screen shows a required confirmation:
   **“Import N students into {Academic Year} — {Semester}?”**
   This is the guard against importing into the wrong term.

The existing full semester manager remains unchanged below the card.

### 2.3 Organization flow

- `src/views/org/Uploads.tsx` gets a **“Student Data Import Template”** card inside the existing templates section.
- Organizations and `ADMIN` can download the generic template.
- No term selection is needed for download.
- Importing and semester creation remain `ADMIN`-only.

### 2.4 Existing Data Integration page

- Add **Download Template** near the term selector; it downloads the same generic file.
- Accept router state `{ file, termId, autoValidate: true }` from Settings.
- Apply the file and term, wait until the term list contains the target term, then validate once.
- Clear the router state after consumption so back/refresh does not re-trigger.
- A page refresh loses the in-memory `File`; show a clear “Please select the file again” empty state rather than a silent blank wizard.
- Add the target-semester confirmation before `executeImport`.
- No change to preview, name resolution, or import execution logic.

## 3. Template specification

Workbook name: `student-import-template.xlsx` (generic, no term in the filename).

### Sheet 1 — `Students` (must stay first; parser reads only sheet 1)

| Header | Maps to | Importer rule | Template guidance |
|---|---|---|---|
| `Student ID` | `schoolId` | Required | Unique per row |
| `First Name` | `firstName` | Required | |
| `Last Name` | `lastName` | Required | |
| `Course` | `course` | Required and must be a known active program | Dropdown of active program codes |
| `Year Level` | `yearLevel` | Optional; blank becomes `1st Year` | Dropdown of configured active year levels |
| `Section` | `section` | Optional; blank becomes `A` | Dropdown of configured sections; unknown typed values are auto-registered |
| `Department` | `department` | Optional; blank becomes `General Academic` | Free text |
| `Campus` | `campus` | Optional; blank becomes `San Jose` | Free text |

Header labels stay clean. Do **not** put asterisks in the headers; required/optional rules live in the Instructions sheet.

Formatting:
- Header row 1: bold white text on an explicit dark-green ARGB fill matching the theme; frozen row; autofilter; sensible column widths.
- Data validation applied to rows 2–1000 for Course, Year Level, and Section.
- No sample data row (prevents accidental import); examples live in Instructions.
- Blank rows remain ignored by the parser.

### Sheet 2 — `Instructions`

- Generic wording: “Your administrator selects the target semester during upload.”
- Required vs optional fields, plus the blank-value defaults above.
- Note that one file = one semester and that re-import updates profiles and that term’s enrollment row without approving or un-enrolling students.
- Note that unknown section names become new configured sections.
- Reminder that new students enter `PENDING_ID_VALIDATION`.
- Allowed program codes/year levels/sections listed as text if a dropdown could not be generated.

### Sheet 3 — `Lists` (hidden)

- Holds the validation source lists: `CourseCodes`, `YearLevels`, `Sections`.
- Referenced by named ranges in the data validations, avoiding Excel’s 255-character inline list limit.
- Hidden and placed after `Instructions`, so the first-sheet parser behavior is untouched.
- If configuration loading fails, the workbook is still generated; that sheet/dropdown is omitted and Instructions says values are admin-managed.

## 4. Backend design

### 4.1 Template builder

Add a static builder to the existing `DataIntegrationService` (no new service file):

- `STUDENT_IMPORT_COLUMNS` constant shared by header generation and mapping documentation.
- `buildStudentImportTemplate(): Promise<Buffer>` using `ExcelJS`.
- Loads active program codes via `getActiveProgramCodes()`, and active sections/year levels via Prisma queries (`section.findMany({ where: { isActive: true } })`, `yearLevel.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } })`); no new helper is required. Configuration failure degrades to a header-only template rather than failing the download.
- Writes `Students`, `Instructions`, and hidden `Lists` in that order.
- No term argument and no term-specific content; the template cannot drift from a semester it claims.

### 4.2 Template endpoint

`GET /api/v1/data-integration/template`

- Auth required.
- Roles: `ADMIN`, `ORGANIZATION` only.
- No query parameters, no DB writes.
- Returns:
  - `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
  - `Content-Disposition: attachment; filename="student-import-template.xlsx"`
- Error handling: generation failure → `500` with a safe message. No blank/template download audit entry is needed because the file contains no student data.

### 4.3 No role changes

No existing permission is widened, and no additional admin role is introduced.

- `preview`, `validate`, `execute-import`, and semester creation stay `ADMIN` only.
- The template endpoint is limited to `ADMIN` and `ORGANIZATION`.
- The Settings card is rendered only for `ADMIN` so the UI matches the endpoint guard.

### 4.4 API client

In `src/services/api.ts`:

```ts
dataIntegration.downloadTemplate(): Promise<void>
```

Calls private `downloadBinary` with the endpoint and fallback filename `student-import-template.xlsx`.

## 5. Frontend design

### 5.1 Settings card (`src/views/Settings.tsx`, System tab)

Own state, separate from the global activation selector:

- `importTermId` — target semester for the next upload, independent of `selectedTermId`.
- `templateDownloading`, `uploadTermCreating`, and the selected file.
- The card renders only for `ADMIN`.

Behavior:

- Initialize `importTermId` from the active term once terms load, but never call the activation API.
- Term dropdown handles loading, error, and empty states:
  - Empty: “Create a semester before importing students.”
  - Load error: inline retry, not an empty dropdown that looks valid.
- **Add Semester** uses its own dialog/form, validates `YYYY-YYYY`, and calls `api.terms.create`:
  - Success: append/refresh the list and explicitly set `importTermId` to the returned term.
  - `409`: refresh, find the matching academic year + term, select it, and explain that it already existed.
- **Download Template** is enabled without a selected term and shows a toast on failure.
- **Upload** requires `importTermId`; use a hidden file input; navigate to `/admin/data-integration` with `{ file, termId: importTermId, autoValidate: true }`.
- Do not reuse `refreshTerms()` blindly for selection, because it resets to the active term.
- Keep existing term/program/section/academic-year panels untouched.

### 5.2 Data Integration (`src/views/admin/DataIntegration.tsx`)

- Add a generic **Download Template** button near the term selector.
- Read router state once and store the incoming file/term.
- Defer auto-validation until the terms request has completed **and** contains the target term; otherwise validate with no context and race the initial load.
- Clear history state after consumption.
- Show a target-semester confirmation before executing the import; the confirm button states the term and student count.
- If the file was lost by a refresh, prompt for reselection.

### 5.3 Organization Uploads (`src/views/org/Uploads.tsx`)

- Add a sibling card to the existing guideline templates:
  - Title: “Student Data Import Template”
  - Description: “Excel format for the registrar/admin student upload.”
  - **Download Excel Template** button calling `api.dataIntegration.downloadTemplate()`.
- Keep the existing guideline list and its loading/error states unchanged.

## 6. Permissions and security

| Action | ADMIN | ORGANIZATION | STUDENT |
|---|---|---|---|
| Download blank template | Yes | Yes | No |
| Create semester | Yes | No | No |
| Preview/validate/execute import | Yes | No | No |
| Import history | Yes | No | No |

- The template contains no student data, only headers, instructions, and admin-managed lists.
- Upload continues through existing Multer limits, file-type checks, validation, and audit logging.
- No new storage, external service, or secret.
- Unknown sections typed into the file are still auto-registered, matching current import behavior; the template therefore offers a configured-section dropdown instead of encouraging free text.

## 7. Tests and verification

Extend `server/src/__tests__/data-integration.test.ts`:

1. `GET /template` as `ADMIN` → `200`, correct MIME type, `student-import-template.xlsx` filename.
2. `GET /template` as `ORGANIZATION` → `200`.
3. As `STUDENT` → `403`.
4. Unauthenticated → `401`.
5. Parse the returned workbook with ExcelJS:
   - `Students` is the first worksheet.
   - Header row exactly matches the eight documented headers.
   - `Instructions` exists and `Lists` is hidden.
   - Course/Year Level/Section validations reference the list sheet.
6. **Round-trip test:** download the template, append one valid student row using a configured course, submit the workbook to `POST /validate`, and assert zero validation errors. This is the main guard against header/mapping regressions.
7. Existing preview/validate/execute tests still pass unchanged.

Frontend/manual checks after implementation:

- `npm run build`
- `npm run lint`
- Admin downloads the template, opens it, and sees the dropdowns.
- Org downloads the template from Uploads.
- Admin uploads from Settings; the file survives navigation, validates only after terms load, and the confirmation shows the intended semester.
- Adding a semester selects it; re-adding the same semester selects the existing one instead of erroring.

No `prisma db push` is needed; no schema changes.

## 8. Out of scope

- Per-row semester columns or splitting one workbook across multiple terms.
- Binding a downloaded workbook to a specific semester.
- Automatically creating semesters from uploaded file contents.
- Changing student matching, course normalization, ID-validation status, section auto-registration, or requirement/org syncing.
- Bulk carry-over of students between semesters.
- Letting organizations upload or import student data.
- Replacing the existing uploaded guideline templates.

## 9. Decisions applied after review

1. **Admin template placement:** System Management card, plus a download button on the Data Integration page.
2. **Org download placement:** existing Org Uploads templates section.
3. **Term columns in the sheet:** none. One selected term per file, with an explicit pre-import confirmation.
4. **Template binding:** generic template. No semester label that the import cannot enforce.
5. **Year level/section options:** sourced from active academic configuration; no hard-coded `5th Year`.
6. **Section behavior:** dropdown of configured sections, with unknown values still auto-registered by the existing importer.
7. **Admin-only:** no additional admin role; import and semester creation stay `ADMIN` only.

Implementation is roughly 7 files (service, route, API client, Settings, Data Integration, org Uploads, tests), with no schema or dependency changes.
