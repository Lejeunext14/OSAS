# Report Page — Grand-Table Architecture

> **Document Type:** Architecture + roadmap for the admin Report page.
> **Scope:** Re-design `src/views/admin/Report.tsx` into a multi-section report with **two table types**: (1) imported-file content ledgers and (2) a master grand table — while **keeping the existing Organization Archive + ReportViewerModal untouched**.
> **Data model:** All 6 reference tables from the Data Integration "Supported Data Types Reference" (Student Records, Organization Members, Violation Records, Submitted Documents, Receipt Records, Clearance Status).
> **Status: IMPLEMENTED** (`1aaf650` + `e585a71`). R1–R7 complete; R5 (Receipts) deliberately deferred per the resolved open questions.
> **Date:** 2026-09-09

---

## 1. Two table types (confirmed with user)

The report page distinguishes two kinds of tables:

**Type A — Imported File Content (per-batch ledger).** After a file is imported via Data Integration, the system keeps a record of **everything that file contained**. The report lists each imported batch; opening one shows the exact sanitized rows from that file (schoolId, name, course, year, section, campus) plus created/updated counts, source file, term, and date. This answers: *"what exactly came from first_year.csv?"*

**Type B — Masterlist.** A separate, comprehensive view cross-referencing **all live records in the system** across the 6 data domains: Student Records, Organization Members, Violation Records, Submitted Documents, Receipt Records, Clearance Status. This answers: *"what is the full picture right now?"*

The two are linked but distinct — one is import provenance, the other is the current state.

---

## 2. Report Page Layout

```
Report page (Report.tsx)
│
├── Tab 1  Organization Archive   (KEEP AS-IS — today's component, no changes)
│          └── orgReports table + ReportViewerModal
│
└── Tab 2  Masterlist            (CONSOLIDATED — one tab, one table, filter)
           └── "Filter Record Type" dropdown picks line:
               ├── Student Records            ──────────┐
               ├── Student Clearance List               │  (TYPE B — master records)
               ├── Organization Members                 │    each = <GrandTable>
               ├── Violation Records                    │
               ├── Submitted Documents                  │
               ├── Clearance Status                     │
               └── Imported File Content  (TYPE A — per-batch ledger)
                   ├── list of batches (file, term, created, updated, date)
                   └── select a batch → rows of exactly that file's contents
```

Both data types reuse the same `<GrandTable>` primitive (sortable headers, search, CSV export, empty state), but their data shapes and sources differ. Imported File Content keeps its batch-list → drill-down view instead of a flat table.

---

## 3. Data sources

| Type | Section | Data source today | Where it lives |
|---|---|---|---|
| A | Imported batch list | `auditLog WHERE action='DATA_IMPORT_BATCH'` | `dataIntegration.routes.ts:194` (history) |
| A | Batch row contents | **not persisted** — must add `ImportBatch` model storing the sanitized rows (JSON) | new (see R4) |
| B | Student Records | `User` + `Profile` | `GET /students` |
| B | Student Clearance List | `computeComplianceSummary().roster` | `/reports/summary` — **roster stripped from response** (`reports.routes.ts:9-19`) |
| B | Organization Members | `OrgMembership` | nested per-org only; no flat list route |
| B | Violation Records | `StudentViolation` | `GET /violations` (user's uncommitted route) |
| B | Submitted Documents | `StudentRequirement.proofDocumentUrl` | per-student only; no aggregation |
| B | Receipt Records | **no model** | — |
| B | Clearance Status | `StudentRequirement` + `verifiedBy` | part of rule engine; not aggregated |

---

## 4. Proposed API

```
GET /api/v1/reports/ledgers        (ADMIN)  — Type B master records
```

```jsonc
{
  "activeTerm": "2025-2026 FIRST_SEMESTER",
  "students": [
    { "id": "uuid", "schoolId": "903111222", "name": "Maria Santos",
      "course": "BSIT", "yearLevel": "2nd Year", "section": "A",
      "department": "College of Computer Studies", "campus": "San Jose",
      "status": "ACTIVE" }
  ],
  "roster": [
    { "schoolId": "903111222", "name": "Maria Santos", "course": "BSIT",
      "department": "…", "year": "2nd Year", "section": "A",
      "progressedReqs": 8, "totalReqs": 12, "overallStatus": "Partially Cleared" }
  ],
  "memberships": [
    { "id": "uuid", "schoolId": "903111222", "studentName": "Maria Santos",
      "org": "SSG", "position": "MEMBER", "joinedAt": "…", "status": "ACTIVE" }
  ],
  "violations": [],                 // empty until violations are used
  "docSubmissions": [
    { "id": "uuid", "schoolId": "903111222", "studentName": "Maria Santos",
      "type": "Valid ID", "filename": "valid_id.pdf", "date": "…",
      "status": "SUBMITTED" }
  ],
  "imports": []                     // Type A list (see below)
}
```

```
GET /api/v1/reports/import-batches  (ADMIN)  — Type A per-batch ledgers
GET /api/v1/reports/import-batches/:id        — rows of one batch
```

```jsonc
// import-batches (list)
{ "batches": [
  { "id": "uuid", "fileName": "first_year.csv", "term": "2025-2026 FIRST_SEMESTER",
    "createdCount": 3, "updatedCount": 0, "importedAt": "…" }
]}

// import-batches/:id (details)
{ "batch": { "fileName": "first_year.csv", "term": "…", "importedAt": "…" },
  "rows": [
    { "rowNumber": 2, "schoolId": "1001", "firstName": "Ana", "lastName": "Reyes",
      "course": "BSIT", "yearLevel": "1st Year", "section": "A",
      "department": "…", "campus": "San Jose", "action": "CREATED" },
    { "rowNumber": 3, "schoolId": "1002", "firstName": "Joel", "lastName": "Lim",
      "course": "BEEd", "yearLevel": "1st Year", "section": "B",
      "department": "…", "campus": "Sablayan", "action": "CREATED" }
  ]}
```

---

## 5. Implementation steps (in dependency order)

### R1 — GrandTable primitive (frontend foundation)
- New `src/components/admin/report/GrandTable.tsx`: generic `columns: { key, label, render? }[]` + `rows`; client-side sort, search, CSV export, empty state.
- Reused by Type A batch rows and every Type B section.

### R2 — Backend `/reports/ledgers` aggregate (Type B)
- New `computeReportLedgers()` in `server/src/services/reports.service.ts`:
  - `students`: `prisma.user.findMany({ where: { role: STUDENT }, include: { profile: true } })`.
  - `roster`: reuse the existing roster builder (extract shared helper so summary and ledgers agree).
  - `memberships`: `orgMembership.findMany({ include: { organization, user.profile } })`.
  - `violations`: `studentViolation.findMany({ include: { student.profile } })` (works after violations schema push — R6).
  - `docSubmissions`: `studentRequirement.findMany({ where: { proofDocumentUrl: { not: null } }, include: { requirement, student.profile } })` — filename from URL basename (FIXME).
  - `imports`: latest batches (shared with Type A).
- Mount `GET /reports/ledgers` in `reports.routes.ts` (ADMIN).

### R3 — Report page tabs (Type A + Type B)
- Convert `src/views/admin/Report.tsx` to tabs (Flowbite `Tabs` or lightweight local state — match existing aesthetic).
- **Tab 1 stays the existing Organization Archive verbatim.**
- Tab 2 (Imported File Content): batch list (from `getImportBatches()`) + drill into a batch → `GrandTable` of its rows.
- Tabs 3–9 (Grand Table): each renders a `GrandTable` section from `api.reports.getLedgers()`.
- One loading skeleton + one error alert for the grand-table fetch; separate lazy fetch for batch rows on open.
- `src/services/api.ts`: add `getLedgers()`, `getImportBatches()`, `getImportBatch(id)` + typed responses.

### R4 — ImportBatch storage (Type A prerequisite)
- New `model ImportBatch` in `prisma/schema.prisma`:
  ```prisma
  model ImportBatch {
    id           String   @id @default(uuid())
    fileName     String
    term         String
    rows         Json                    // sanitized rows + action
    createdCount Int
    updatedCount Int
    actorId      String?
    importedAt   DateTime @default(now())
    @@map("import_batches")
  }
  ```
- `executeBatchImport` (dataIntegration.service.ts) writes the ImportBatch row inside the same `$transaction` (it already computes created/updated — persist rows + counts there).
- `prisma db push`; add `GET /reports/import-batches` + `:id` routes.

### R5 — Receipt Records column (storage gap)
- No `Receipt` model — receipts are not tracked. Default: the tab renders its header + "No receipt data yet" empty state until a `Receipt` model + import path is built.
- If receipts are in scope: add `model Receipt { id, schoolId/userId, receiptNumber, amount, orgId?, paidAt }`, push, expose in ledgers, and surface in Data Integration.
- Email/Contact on Student Records: `Profile` has **no** `email`/`contact`. Add nullable fields only if SAS needs them; otherwise omit those columns.

### R6 — Violations (depends on user's uncommitted work)
- `StudentViolation` + `ViolationSeverity`/`ViolationStatus` live only in the working tree (uncommitted: `prisma/schema.prisma`, `violations.routes.ts`, `ruleEngine.service.ts`).
- Before the Violations tab shows real data: user commits schema, `prisma db push`, `GET /violations` merged.
- Until then the tab renders header + empty state (graceful, no crash).

### R7 — Export parity
- `GrandTable` includes an "Export CSV" button per tab (client-side). Low-risk and satisfies both types. Extending `buildSasWorkbook` is optional follow-up.

---

## 6. Open questions (needs user decision)
1. **Resolved:** ImportBatch contents are kept **indefinitely** (no pruning) — the JSON grows with each import and is the audit record of what a file contained.
2. **Receipts:** deferred. **Future recommendation (R5):** add a `Receipt` model (`receiptNo`, `amount`, `date`, `org`, `student?`, `term`) fed by a cashier CSV export via the existing data-integration import pipeline; surface it as a Masterlist filter + export sheet. Needs a real funds source before building.
3. **Email/Contact:** does SAS need these on Student Records? Adding them needs Profile fields + a way to populate them.
4. **Resolved:** Submitted Documents now persist the original upload filename (`StudentRequirement.fileName`) via the student document-upload flow; the ledger and export fall back to the URL basename when the field is empty.
5. **Tab styling:** Flowbite `Tabs` component vs. custom tab bar to match the existing rounded-card aesthetic.
6. **Resolved:** Organization Archive summary cards now show live `/reports/summary` counts (Total Students / Fully Cleared / Not Cleared) with loading and error fallbacks instead of the hardcoded 154/132/22.