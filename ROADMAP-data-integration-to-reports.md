# Roadmap — Verified Data-Integration Files in Reports

**Goal:** Today the Organization Archive (tab 1 of admin Report) reflects only `archive_documents` — files submitted by organizations / SAS. Files imported through **Data Integration** (student records from CSV/TXT/XLSX, stored in `import_batches` + `audit_logs`) are NOT surfaced in the reports, even after verification. This roadmap ties the two so a **verified import file automatically shows up as a document in the reports.**

Note: this is a roadmap (plan), not an implementation. Nothing below is committed yet.

---

## Background / terminology

- **Data integration** (`dataIntegration.routes.ts`): admin uploads a spreadsheet of student records → `preview` → `validate` → `execute-import`. Each successful run:
  - imports rows into `users` / `profiles`
  - writes an `ImportBatch` row snapshoting the sanitized rows + `created/updated` counts
  - writes an `auditLog` with `action: 'DATA_IMPORT_BATCH'`
- **Archive documents** (`documents.routes.ts`, `archive_documents` table): files uploaded by orgs (`PENDING`) or SAS, verified by admin (`VERIFIED`), downloadable.
- Currently these are two **separate** data flows with no link.

## Desired end state

A completed (verified) data-import file appears in the admin **Report → Organization Archive** listing, clearly labeled as an import, with download capability (the original file content / authoritative snapshot of its imported rows) and its verification status.

---

## Milestones

### M1 — Model the link (data model)
Add a relationship between an import and its archive document so a verified import is traceable.

- [ ] Add optional FK to `schema.prisma`:
  - `ImportBatch.documentId String? @unique` → `ArchiveDocument` (i.e. the archive document that proves/packages this import)
- [ ] `prisma db push` to test + production branches; regenerate client
- [ ] Rollback/no-DRM: keep `documentId` nullable so existing imports remain valid without a doc

### M2 — Package the import as a retrievable document (service layer)
Let an import produce a downloadable, authoritative file without duplicating storage logic.

- [ ] Add `dataIntegration.service.ts`: `buildImportExportXlsx(batchId)` → produces an XLSX from `ImportBatch.rows` snapshot (reusing the `reports.service.ts` sheet-writing pattern), returns bytes + filename
- [ ] Add `ArchiveDocument` row automatically at import time:
  - `POST /data-integration/execute-import` → after `importBatch.create`, if requested, create an `ArchiveDocument` with `category: 'Data Import'`, `status: 'PENDING'`, `origin.type: 'sas'` (admin-initiated), linked via `documentId`
  - or expose as a **separate explicit action** (see M3 decision) so existing behavior is untouched

### M3 — Verification flow
Define who/what flips the import doc from hidden to visible.

- [ ] Reuse the existing `PATCH /documents/:id/verify` so admin verification marks the import doc `VERIFIED`
- [ ] **Visibility gate:** the Report archive query filters to `status: 'VERIFIED'` for import docs OR includes all (decide):
  - Option A (recommended): only `VERIFIED` import docs appear — matches your "shows if the uploaded file is verified" ask
  - Option B: show all with a `Verification: Pending/Verified` chip
- [ ] Decide WHEN archives are auto-created: on every import (noisy) vs. only when admin explicitly "publishes" the import to the archive (quieter). Recommend the explicit action.

### M4 — Download/original content
- [ ] Wire the file from M2 into the archive download path (`documents.routes.ts` / `documentStorage.service.ts`): for import-linked docs, serve `buildImportExportXlsx` bytes instead of reading `archive_documents` storage blob
- [ ] Frontend: existing Download button already works; add a badge (e.g. `Import · verified`) + show `importedCount/updatedCount` from the linked batch

### M5 — Reports: surface verified imports
Make the import file visible in reports, gated on VERIFIED.

- [ ] `api.documents.list()` / admin Report archive query includes import-linked `VERIFIED` docs
- [ ] Report rows for imports link back to the batch detail (`/reports/import-batches/:id`) so an admin can see the imported rows
- [ ] (Optional) SAS XLSX export gains an "Imports" sheet already partially present via `reportLedgerImports`

### M6 — Tests + hardening
- [ ] `documents.test.ts`: upload/list/verify/download for import-linked docs
- [ ] `dataIntegration` route tests: import creates (or does not create) an archive doc per M3 decision; importer→verify→visible in Report archive
- [ ] Full suite (serial) vs Neon: 161 existing + new tests

---

## Decisions (resolved)

1. **Auto-create on import** — Successful import batches automatically create a PENDING 'Data Import' archive document (SAS origin) at import time, appearing in the Organization Archive table immediately alongside verified org uploads. No manual publish step is required for new imports.
2. **Which imports qualify?** Only fully-successful batches (failure count 0). Partial imports are not imported or archived.
3. **Verification gate** — PENDING auto-imports are visible in the archive; admin verifies (→ VERIFIED) or deletes as usual.
4. **Admin uploads** — A manual `POST /documents/publish-import` endpoint is retained for publishing legacy/historical batches, but new imports handle this automatically.