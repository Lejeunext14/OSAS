# Prod Verification — Archive Content Preview (Phase 1)

> **Document Type:** Record of production deployment test after commit `9f1c385` (feat(archive): show imported content preview in Inspect modal).
> **Status:** Deployed and verified — feature landed cleanly; prod data contains no import-linked documents yet.
> **Confidence:** High — every claim below was checked against the live prod API and database (read-only queries).

---

## 1. What Was Tested

After pushing `9f1c385` (auto-triggering Vercel CI/CD), the following were verified against production (`https://omsc-osas.vercel.app`):

1. Deployment of the new commit went out (Production deployment, age ~3 min at time of testing).
2. SPA reachable (HTTP 200 on `/`).
3. Admin login works (HTTP 200, token issued).
4. `GET /api/v1/documents` returns the **new `batchId` field** on every archived document.
5. `GET /api/v1/reports/import-batches` endpoint is healthy.
6. Database-level check of the doc ↔ batch link state (read-only).

---

## 2. Results

| Check | Result | Evidence |
|---|---|---|
| Vercel deployment | ✅ Ready (Production) | New commit deployed 3 min after push |
| SPA `/` | ✅ 200 | — |
| Admin login (`ADM555SUPV`) | ✅ 200 + token | — |
| `GET /api/v1/documents` | ✅ 200, `batchId` field present | 2 docs, both `batchId: null` |
| `GET /api/v1/reports/import-batches` | ✅ 200 | returns `[]` |
| DB: `import_batches` rows | 0 | raw count via Prisma |
| DB: `archive_documents` rows | 2 | `omschecklist.xlsx` (PENDING, BSIT), `Book1.xlsx` (VERIFIED, Data Import) |
| DB: docs with `batchId` set | 0 | neither doc is import-linked |
| Audits matching `%IMPORT%` | 3 | `DATA_IMPORT_BATCH` ×1, `DOCUMENT_PUBLISH_IMPORT` ×2 (all legacy, no batch rows) |

---

## 3. Findings

- The new `batchId` field ships and serializes correctly in prod — additive change, backward compatible with the old frontend.
- Production has **no import batches** today. The two archive docs are legacy artifacts:
  - `Book1.xlsx` (Data Import, VERIFIED) — predates the `import_batches` table; its "content" only ever lived in an audit-log description, there is no row snapshot.
  - `omsc-checklist.xlsx` (BSIT, PENDING) — a plain test upload, never imported.
- Because the preview is designed to appear only for import-linked documents (`batchId` set), it correctly shows **nothing to preview** for both current prod docs.

---

## 4. Conclusion

The feature deploys cleanly and behaves as designed. To see the preview live in prod, a real Data Integration import must run there (the import auto-publishes an archive document with `batchId` linked, and the modal then loads its rows). That step mutates production data, so it was deliberately **not** performed during this test.

The full behavior (batchId on docs, batch-rows endpoint) is covered by the automated suite — **197/197 tests**, `tsc` and `eslint` clean.

---

## 5. Follow-up (optional)

- Run a small Data Integration import in prod (with the user's go-ahead) and inspect the auto-published doc to see the row-level preview.
- The legacy `Book1.xlsx` doc will never have a preview (no batch rows exist for it).