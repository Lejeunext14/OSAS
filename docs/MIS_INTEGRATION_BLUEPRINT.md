# OMSCSync — MIS Office Technical Integration Blueprint (D3)

> **Status:** Draft (2026-09-17). Prepared for MIS coordination review.
> **Scope:** API exposure, authentication/authorization, security mechanisms, data layer, storage, and server deployment specifications for institutional integration.
> **Source of truth:** This document mirrors the implementation. Every endpoint and mechanism below exists in `server/src/routes/*.ts`, `server/src/middleware/*.ts`, the Prisma models (`prisma/schema.prisma`), and the deploy config (`vercel.json`, `api/index.ts`).

---

## 1. System Overview

OMSCSync is a **student affairs pre-processing and records validation system** for the SAS office. It is a decoupled SPA + API architecture:

```
                  ┌────────────────────────────────────────────────────┐
 STUDENT / SAS /  │  React 19 SPA (Vite)                               │
 ORG officers     │  src/  — views, components, services/api.ts        │
        │         └──────────────┬─────────────────────────────────────┘
        │            HTTPS (same-origin in prod; /api/v1/*)             │
        ▼         ┌──────────────▼─────────────────────────────────────┐
                  │  Express 5 API (Vercel Function)                   │
                  │  server/src/app.ts → routes/ → services/           │
                  └──────┬──────────────┬──────────────────┬──────────┘
                         │              │                  │
                         ▼              ▼                  ▼
                   ┌──────────┐  ┌──────────────┐   ┌───────────────┐
                   │ Neon     │  │ Neon Object  │   │ Browser       │
                   │ Postgres │  │ Storage (S3) │   │ (JWT session) │
                   │ (Prisma) │  │ proofs/backups│  │ localStorage  │
                   └──────────┘  └──────────────┘   └───────────────┘
```

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4. Single `ApiClient` (`src/services/api.ts`) talks only to the API; the auth token lives in `localStorage` key `omscsync_token`.
- **Backend:** Express 5. All routes prefixed `/api/v1/`. JSON body limit 50MB in dev (Neon/Vercel serverless caps ~4.5MB per request — see §7).
- **Database:** Neon Postgres managed by Prisma 5. UUID primary keys, enums for role/status types.
- **Storage:** S3-compatible object storage for proof documents and backups (Neon Object Storage in cloud; local `.uploads/`/`.backups/` dirs as dev fallback).

---

## 2. Deployment Topology

| Layer | Hosting | Entry point |
|---|---|---|
| Frontend SPA + API | Vercel (single project, single function) | `api/index.ts` re-exports the Express `app`; **never** calls `app.listen()` |
| Database | Neon Postgres (`production` branch) | Pooled `DATABASE_URL` + direct `DATABASE_URL_UNPOOLED` |
| Files | Neon Object Storage (S3-compatible) | Bucket `uploads` via `AWS_*` vars |
| Secrets | Vercel project env vars | `JWT_SECRET`, `DATABASE_URL*`, `AWS_*`, `CORS_ORIGINS` |

SPA routing on Vercel (`vercel.json`):

```json
{ "rewrites": [
    { "source": "/api/:path*", "destination": "/api" },
    { "source": "/((?!api/).*)", "destination": "/index.html" }
] }
```

All `/api/*` requests land on the single Express function with the **original request URL preserved**, so the `/api/v1/*` route prefixes work unchanged. Everything else falls back to `index.html` for client-side routing.

---

## 3. Authentication & Session Flow (JWT)

- `POST /api/v1/auth/login` with `{ loginId, password }` → returns `{ token, user }`. (Public.)
- The bearer token is verified on every protected route by `authenticateToken` (`server/src/middleware/auth.middleware.ts`) using `jsonwebtoken` and `JWT_SECRET`.
- The decoded payload is `{ userId, loginId, role }` and is attached as `req.user`.
- `GET /api/v1/auth/me` re-validates the session; `PUT /api/v1/auth/password` allows changing it.
- Token invalidation is handled by expiry + secret rotation; no server-side session store (stateless).

Sample login request/response:

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "loginId": "ADM555SUPV", "password": "…" }
```

```json
{
  "token": "<JWT>",
  "user": { "id": "…", "loginId": "ADM555SUPV", "role": "ADMIN", "profile": { … } }
}
```

Protected call:

```http
GET /api/v1/students?page=1&q=juan
Authorization: Bearer <JWT>
```

---

## 4. Role-Based Access Control (RBAC)

Roles (`UserRole` enum): **ADMIN** (SAS staff/director), **ORGANIZATION** (recognized org officers), **STUDENT**.

Enforced by `requireRoles(...roles)` after `authenticateToken`:

- 401 `{ error: "Access token is required" }` — missing token.
- 403 `{ error: "Invalid or expired token" }` — bad/expired token.
- 403 `{ error: "Forbidden: Insufficient privileges" }` — role not allowed.

| Module | ADMIN | ORGANIZATION | STUDENT |
|---|---|---|---|
| Auth (`/auth`) | ✓ | ✓ | ✓ |
| Students, requirements, proofs | ✓ | ✓ (own checklist) | Own records only |
| Violations (`/violations`) | ✓ admin + auto-scoped | ✓ (own org, no delete) | ✗ |
| Organizations (`/organizations`) | ✓ | ✓ (own org scoped) | read-only |
| Attendance (`/calendar`) | ✓ full | ✓ own org row on compliance | own record |
| Reports (`/reports`) | ✓ | own-org summaries/analytics | ✗ (student dashboard instead) |
| Data Integration (`/data-integration`) | ✓ | ✗ | ✗ |
| Backups (`/backups`) | ✓ | ✗ | ✗ |
| Settings, requirement templates | ✓ | ✗ | ✗ |

---

## 5. API Reference (all under `/api/v1`)

Body limit applies globally; file uploads use `multipart/form-data` via multer (in-memory, 10MB for spreadsheet previews).

### Auth — `auth.routes.ts`
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/login` | public | Issue JWT |
| GET | `/auth/me` | any | Current user + profile |
| PUT | `/auth/password` | any | Change password |

### Students — `students.routes.ts`
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/students` | any | List/search students (role-scoped) |
| GET | `/students/:id` | any | Student detail (profile, orgs, violations, history) |
| GET | `/students/:id/good-moral` | any | Rule-engine eligibility evaluation |
| GET | `/students/:id/attendance` | any | Attendance history |
| GET | `/students/:id/clearance-slip` | any | Clearance slip |
| PATCH | `/students/:id` | staff | Edit profile |
| POST | `/students` | admin | Manual student enrollment |
| DELETE | `/students/:id` | staff | Delete |
| PUT | `/students/:id` | staff | Full update |
| PATCH | `/students/:id/requirements/:reqId` | staff/org | Update req status |
| POST | `/students/requirements/bulk-verify` | staff/org | Bulk verification |
| POST / GET | `/students/requirements/:reqId/document` | student/staff | Upload / fetch proof document |

### Organizations — `organizations.routes.ts`
| Method | Path | Purpose |
|---|---|---|
| GET | `/organizations`, `/organizations/:id` | List / detail |
| POST | `/organizations` | Create org |
| PATCH | `/organizations/:id` | Update org |
| DELETE | `/organizations/:id` | Delete org |
| GET/POST | `/:id/clearance-checklist`, `.../export`, `.../bulk-update` | Org clearance operations |
| GET/POST/PATCH/DELETE | `/:id/requirements(/:reqId)`, `.../requirements/reorder` | Org requirement templates |
| GET/POST/DELETE | `/:id/members(/:userId)` | Membership management |
| GET | `/:id/reports/summary`, `/:id/reports/analytics` | Org-scoped reports |

### Violations — `violations.routes.ts` (admin/org)
| Method | Path | Purpose |
|---|---|---|
| GET | `/violations` | List (admin all; org scoped) |
| POST | `/violations` | Create with severity/status audit |
| PATCH | `/violations/:id` | Update / resolve / expunge |
| DELETE | `/violations/:id` | Delete (admin only; orgs may not) |

### Calendar & Attendance — `calendar.routes.ts`
| Method | Path | Purpose |
|---|---|---|
| GET | `/calendar` | Events list |
| POST/PATCH/DELETE | `/calendar/events(/:id)` | Event CRUD |
| POST | `/calendar/events/:id/attendance` | Check-in (single `studentId` or batch `attendees` array) |
| POST | `/calendar/events/:id/attendance/import` | Bulk CSV attendance upload |
| GET | `/calendar/attendance/compliance` | Per-student + per-org compliance rates (admin full; org sees own row) |

### Reports — `reports.routes.ts` (admin, plus own-org views)
| Method | Path | Purpose |
|---|---|---|
| GET | `/reports/summary` | Dashboard summary |
| GET | `/reports/analytics` | Analytics dataset |
| GET | `/reports/attendance-compliance/:studentId` | Per-student detail |
| POST | `/reports/attendance-compliance/batch` | Batch per-student |
| GET | `/reports/ledgers` | Grand-table ledgers |
| GET | `/reports/import-batches(/:id)` | Import batch list/detail |
| GET | `/reports/decision-support` | Violations + good-moral + bottleneck KPIs |
| GET | `/reports/export` | XLSX workbook export |

### Data Integration — `dataIntegration.routes.ts` (admin)
| Method | Path | Purpose |
|---|---|---|
| POST | `/data-integration/preview` | Parse CSV/xlsx + suggest column mapping |
| POST | `/data-integration/validate` | Pre-flight validation + name-discrepancy detection |
| POST | `/data-integration/execute-import` | Transactional batch import (with name-discrepancy resolutions) |
| GET | `/data-integration/history` | Import audit history |

### Documents / Archive — `documents.routes.ts`
| Method | Path | Purpose |
|---|---|---|
| GET | `/documents` | List archive documents |
| POST | `/documents` | Upload document |
| POST | `/documents/publish-import` | Publish an import batch to the archive (legacy path) |
| GET | `/documents/:id/download` | Download file (streams from S3) |
| PATCH | `/documents/:id/verify` | Mark verified |
| DELETE | `/documents/:id` | Delete document |

### Terms — `terms.routes.ts`
| GET `/terms`, POST `/terms`, POST `/terms/generate-year`, PATCH `/terms/:id`, PATCH `/terms/:id/activate`, DELETE `/terms/:id` — academic term CRUD + auto-activation. |

### Settings — `settings.routes.ts`
| GET/POST/PATCH/DELETE `/settings/requirements(/:id)` + `/settings/requirements/global` — global and org requirement templates. |

### Backups — `backups.routes.ts` (admin)
| GET `/backups`, POST `/backups/manual`, POST `/backups/:id/restore` — using `pg_dump` piped to object storage. |

### Health
`GET /health` → `{ status: "ok", service: "omscsync-api", timestamp }` (public).

---

## 6. Security Mechanisms

1. **JWT bearer auth** on every route except login and healthcheck; runtime enforcement in `auth.middleware.ts`.
2. **RBAC** via `requireRoles` — no endpoint trusts the client; role comes from the signed token (+ server-side scoping, e.g. orgs only see their own rows).
3. **Audit logging (`audit_logs` table):** every sensitive mutation writes an audit row with `actorId`, action, and a `payloadDelta` JSON. Actions include `DATA_IMPORT_BATCH`, `NAME_DISCREPANCY_RESOLVED`, `NAME_DISCREPANCY_FLAGGED`, violation changes, archive verification/delete.
4. **CORS allowlist:** `app.ts` reads `CORS_ORIGINS` (comma-separated); when set, only those origins are allowed. Empty = open to all (`*`) for development only; **must be locked down in production**.
5. **Serverless constraints:** production request bodies cap near **~4.5MB** (Hobby). Data-import files and proof uploads above that fail; the 50MB `express.json` limit is dev-only.
6. **Secrets hygiene:** `JWT_SECRET`, `DATABASE_URL*`, and `AWS_*` live only in the Vercel project env; never commit `.env`. 
7. **Signature gotcha:** env vars pasted from rich-text sources can carry invisible non-ASCII chars that break S3 SigV4 auth (`ERR_INVALID_CHAR`). Verify env values are clean ASCII (`printf '%s' "$VAR" | xxd | head`).

---

## 7. Data Layer

- **ORM:** Prisma 5; client generated at build time (`npm run build` runs `prisma generate` first).
- **Connections:** Neon **pooled** `DATABASE_URL` for the API; **direct** `DATABASE_URL_UNPOOLED` for `pg_dump` backups and migrations. Philippine ISPs sometimes block outbound :5432 — Cloudflare WARP or a local Postgres mirror is the documented dev workaround.
- **Migrations:** branch-first workflow — schema diffs are pushed on the `production` Neon branch (`npm run db:push`), seeded by `prisma/seed.ts`, inspected via `prisma studio`.
- **Key tables:** `users`, `profiles`, `organizations`, `org_memberships`, `academic_terms`, `requirement_definitions`, `student_requirements`, `calendar_events`, `event_attendance`, `student_violations`, `enrollment_records`, `audit_logs`, `backup_records`, `archive_documents`, `import_batches`.
- **Enums:** `UserRole`, `StudentStatus`, `GoodMoralStatus`, `ViolationSeverity/ViolationStatus`, `AttendanceStatus`, `OrgStatus`, `CalendarEventType`, `ReqStatus`, `EnrollmentType`, and more.
- **IDs:** UUID primary keys; `loginId`/`schoolId` are the human-facing student identifiers (unique).

---

## 8. Object Storage & Backups

- Uploads (proof documents, archive files, data-import snapshots) go to the **`uploads`** bucket via S3-compatible client (`AWS_ENDPOINT_URL_S3`, `AWS_REGION`, keys). Without `AWS_S3_BUCKET` set, files silently fall back to local `.uploads/` / `.backups/` dirs — **not persistent** on serverless functions.
- Backups are `pg_dump` pipes + file uploads tracked in `backup_records`; restores run through `POST /backups/:id/restore` (admin).

---

## 9. Automated / Scheduled Behavior

- **Term scheduler:** on server startup, the active academic term auto-advances if past its end (`termScheduler.service.ts`).
- **Import → Archive auto-publish:** a successful data import auto-creates a PENDING `Data Import` archive document; verification marks it VERIFIED; deleting it unlinks the batch.
- **Good-moral eligibility:** computed in real time by `RuleEngineService.evaluateGoodMoralEligibility` (no stored cache required).

---

## 10. Environment Variables (production)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | ✓ | Neon pooled Postgres connection (production branch) |
| `DATABASE_URL_UNPOOLED` | ✓ | Neon direct connection (backups/migrations) |
| `JWT_SECRET` | ✓ | JWT signing secret |
| `VITE_API_URL` | ✓ | Frontend → API base (set to `/api/v1` in prod) |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | ✓ (uploads) | S3 credentials |
| `AWS_ENDPOINT_URL_S3` / `AWS_REGION` | ✓ (uploads) | S3-compatible endpoint |
| `AWS_S3_BUCKET` | ✓ (uploads) | Bucket name (`uploads`) |
| `CORS_ORIGINS` | optional | Comma-separated allowed origins; set to the frontend origin in prod |

---

## 11. Integration Checklist for MIS

- [ ] Review the API reference (§5) and confirm the data-exchange boundary (SAS ↔ Registrar ↔ MIS ↔ Accounting).
- [ ] Freeze the formal rule parameters for Good Moral eligibility with the SAS Director (D2 form) — the thresholds currently live in `ruleEngine.service.ts`.
- [ ] Decide the institution identity provider strategy: OMS OAuth (Google) for staff, or JWT login for all — the API supports both; Google OAuth is used for the Google Sheets import feature. **Handler caveat:** the OAuth flow opens a popup; desktop browsers with strict popup/third-party-cookie blocking report Google's *popup_failed_to_open* — a client/browser limitation, not a server defect (works on mobile and when popups are allowed).
- [x] Lock down `CORS_ORIGINS` to the official frontend origin before non-dev traffic. — **verified live 2026-09-17:** prod echoes `access-control-allow-origin: https://omsc-sync.vercel.app` and denies other origins; already locked, no action needed.
- [x] Verify prod env values are clean ASCII (the paste-from-rich-text gotcha that breaks S3 sigv4). — **verified live 2026-09-17:** every non-secret prod var scanned ASCII-clean via `vercel env pull`; `DATABASE_URL`/`CORS_ORIGINS`/AWS via functional checks (login OK, allowlist active, and a real S3 GET authenticated successfully — `NoSuchKey`, not `ERR_INVALID_CHAR`/`SignatureDoesNotMatch`, proves the AWS* secrets sign correctly). Secret *values* are masked by the Vercel CLI; only a dashboard paste-check on `JWT_SECRET` could add certainty, but JWT auth already works in prod.
- [ ] Confirm serverless body-limit constraints for registrar batch uploads; if >4.5MB payloads are expected, move large ingestion to a long-running runner or chunked endpoint (Neon Functions noted as the fallback).
- [ ] Produce institutional backup SLAs: automated `pg_dump` + object-storage retention policy via `GET /backups`.
- [ ] Run the full automated suite (`npx vitest run --maxWorkers=1`, 193 tests) against the production branch before the defense walkthrough.