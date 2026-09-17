# Organization Archive → Document Content Preview — Roadmap

> **Document Type:** Implementation roadmap for showing a tabular preview of a document's contents inside the Inspect modal of the Report page (Organization Archive tab).
> **Status:** Baseline map of the current (implemented) flow + planned work in dependency order.
> **Confidence:** Each planned change is tied to the exact source file/line where it lands.

---

## 1. The Feature (what we want)

On `/admin/report` → **Organization Archive**, clicking a document (row → "Inspect") opens the preview modal. Today that modal shows **metadata only** (name, description, origin, dates, file specs, category, Verify/Download). We want the modal to also render a **table preview of the document's actual content** when that content exists:

- **Import-linked documents** (the auto-published `Data Import` docs, SAS origin): show the import batch row snapshot — School ID, First/Last Name, Course, Year, Section, Department, Campus, and per-row action (Created/Updated).
- **Plain uploaded files** (organisation/SAS uploads): no row database equivalent exists today — covered by Phase 2 (parse the stored file), optional.

---

## 2. Current State (implemented — code references)

| Concern | File / line | What happens today | Status |
|---|---|---|---|
| Archive list & Inspect | `src/views/admin/Report.tsx:127` (`OrganizationArchiveSection`), `:306` (row `onClick={onInspect}`), `:941` (`onInspect={(r) => setSelectedStudent(r)}`), `:946` (`<ReportViewerModal report={selectedReport} .../>`) | Clicking a document opens the modal with the metadata-only report | ✅ |
| Preview modal | `src/components/admin/ReportViewerModal.tsx` | Metadata cards + Verify/Close/Download buttons; **no content preview** | ✅ |
| Import content drill-down (reference impl) | `src/views/admin/Report.tsx:611` `openBatch` → `api.reports.getImportBatch(batch.id)`; batch detail rendered with `GrandTable` + `importRowColumns` (`:463`), inside the **Masterlist** tab (`recordType === "imports"`, `:766-806`) | Batch → rows already works on the Report page, just on a different tab (inline panel, not the modal) | ✅ |
| Doc⟷batch link | `prisma/schema.prisma:326` `ArchiveDocument.batchId String? @unique`; `:327` relation → `ImportBatch` | The DB link exists (1:1 via `archive_documents.batchId` → `import_batches.id`) | ✅ |
| Row snapshot | `server/src/services/dataIntegration.service.ts:604` (`batchRows` written into `ImportBatch.rows` at import time) + `server/src/services/reports.service.ts:723` `getImportBatchDetail` → `{ rows: ImportBatchRow[] }` | Every import already stores its per-row content server-side | ✅ |
| FE API | `src/services/api.ts:417` `ImportBatchRow`, `:430` `ImportBatchDetailResponse`, `api.reports.getImportBatch` | Client can fetch any batch's rows by id today | ✅ |
| **GAP — docs don't expose batch id** | `server/src/routes/documents.routes.ts:39` `serializeDocument` has no `batchId`; list query (`:98`) doesn't `include batch`; `src/services/api.ts:463` `ArchiveDocumentItem` has no `batchId` | The FE can't tell which archive doc is import-linked, so the modal can't load rows | ❌ |

**Key insight:** import-linked preview comes from the **database snapshot** (`ImportBatch.rows`), *not* from the stored file. So preview works even for the two legacy "ghost" docs (their S3 bytes are missing and download fails — preview still succeeds).

---

## 3. Planned Work (dependency order)

### Phase 1 — Import-linked document preview in the Inspect modal (core)
> **Goal:** clicking an import-linked archive doc shows its rows in the modal. No new endpoint needed — `getImportBatch` already exists.

1. **Backend: expose `batchId` on archive docs**
   - `server/src/routes/documents.routes.ts:39` — add `batchId: string | null` to `serializeDocument` and its return.
   - `documents.routes.ts:98` — list `findMany`: add `include: { batch: { select: { id: true } } }`; pass `doc.batch.id` through both this call site and the upload/publish/verify serializers (`:188`, `:255`, `:342`).
2. **FE types & wiring**
   - `src/services/api.ts:463` — add `batchId: string | null` to `ArchiveDocumentItem`.
   - `src/views/admin/Report.tsx:112` `archiveToReport` — carry `batchId` into `OrganizationReport`.
3. **Modal preview table**
   - New presentational component `src/components/admin/report/ImportPreviewTable.tsx` (modal-friendly compact table; not the full-screen `GrandTable`): columns = rowNumber, schoolId, firstName, lastName, course, yearLevel, section, department, campus, action pill (reuse `statusPill` styling).
   - `src/components/admin/ReportViewerModal.tsx` — accept optional `report.batchId`; when set, `api.reports.getImportBatch(batchId)` on open and render: created/updated badges + table. States: loading / error / empty ("This file contained no usable rows") / not-import-linked ("This document has no tabular content to preview").
   - `src/views/admin/Report.tsx:946` — pass the extended report through (no signature change needed beyond the type field).
4. **Tests**
   - Extend `server/src/__tests__/core-api.test.ts` (documents suite): publish/import a batch → `GET /documents` returns `batchId`; `getImportBatch(batchId).rows` matches.
   - FE `tsc -b` + `npm run lint`.

**Done when:** clicking an auto-published import doc on the Organization Archive tab shows the row-level preview inside the modal.

### Phase 2 — Stored-file preview for non-import documents (optional)
> **Goal:** for plain uploaded XLSX/CSV files, parse the stored bytes and preview the first rows.

- New endpoint `GET /api/v1/documents/:id/preview-rows` (admin): stream the file via `downloadArchiveDocument` (`server/src/services/documentStorage.service.ts:116`), parse with the existing `parseSpreadsheet`/`parseCsv` (`server/src/services/dataIntegration.service.ts:164`), return `{ sheets, rows (capped ~100), truncated }`.
- Graceful fallback: `NoSuchKey` / missing S3 object → `404 { error: "file unavailable for preview" }` (surfaces the ghost-doc state honestly instead of a raw 500).
- FE: in the modal, when `batchId` is null and the doc is spreadsheet-like, load `preview-rows`; otherwise keep the current metadata-only view.
- Guard: 4.5MB serverless body cap applies to *uploads*; downloads stream out serverless so previews of larger files are read-only and fine, but cap rows sent back.

### Phase 3 — Polish (optional)
- CSV export of the previewed table.
- Non-import docs: "Show full content" deep-link to the Masterlist Imported File Content view.
- Row click → deep-link to `/admin/students/:schoolId` (StudentDetail), mirroring P2 of `docs/DATA_INTEGRATION_REPORT_ROADMAP.md`.

---

## 4. Verification Checklist

- [ ] `npm run lint` clean after FE changes.
- [ ] `npx tsc -b` (FE) and server `tsc` clean.
- [ ] Full suite green: `DATABASE_URL=...omsc_test npx dotenv -e .env.test -- npx vitest run --maxWorkers=1` (195 tests baseline).
- [ ] Manual: import a student roster (Data Integration) → auto-published doc appears in Organization Archive → Inspect → modal shows the rows with correct Created/Updated pill.
- [ ] Manual: inspect a plain uploaded file → modal unchanged (no preview) in Phase 1; parsed preview in Phase 2.
- [ ] Manual: inspect a legacy ghost doc → download fails but **preview still renders** (DB snapshot).

---

## 5. Out of Scope (for now)

- In-browser (client-side) spreadsheet parsing — all parsing stays on the server.
- Editing/updating rows through the preview; preview is read-only.
- PDF / image / attachment previews — tabular preview only (XLSX/CSV).
- Multi-sheet preview beyond sheet-name listing + first sheet's rows in Phase 2.