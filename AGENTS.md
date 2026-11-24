# OSAS — Agent Instructions

## Project Overview

React 19 + TypeScript + Vite SPA with an Express 5 backend API server. Student affairs clearance/requirements management system for a Philippine university.

**Stack:** React 19, Vite 8, Tailwind CSS 4, Flowbite React, React Router 7, Express 5, Prisma 5, PostgreSQL (Neon), tsx for server runner.

## Quick Start

```bash
npm install          # install dependencies
cp .env.example .env # create env file (see .env.example for required vars)
npm run dev          # Vite dev server (frontend, port 5173)
npm run server       # Express API server (backend, port 5000)
```

Both servers must run separately for full functionality. The frontend calls `VITE_API_URL` (defaults to `http://localhost:5000/api/v1`).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (frontend only) |
| `npm run server` | Express API (tsx, port 5000) |
| `npm run server:watch` | Express API with file watching |
| `npm run build` | Generate Prisma client, type-check (`tsc -b`), then Vite build |
| `npm run lint` | ESLint (root-level, all TS/TSX files) |
| `npm run db:push` | Push Prisma schema to DB |
| `npm run db:seed` | Seed database |
| `npm run db:studio` | Prisma Studio GUI |

## Architecture

```
src/                  # Frontend (React SPA)
├── views/            # Route-level page components
│   ├── admin/        # Admin-only views (Overview, StudentManagement, Report, etc.)
│   ├── org/          # Organization-only views (Students, Requirements, Uploads)
│   └── student/      # Student views
├── components/       # Reusable components (shared/, admin/, org/)
├── context/          # React contexts (AuthContext, ThemeContext)
├── services/         # API client, auth service, mock data
├── layouts/          # Layout wrappers (authlayout.tsx)
└── types/            # TypeScript type definitions

server/src/           # Backend (Express API)
├── index.ts          # Server entry, route mounting, CORS config
├── routes/           # Route handlers (auth, students, organizations, terms, reports, calendar, data-integration, documents)
├── services/         # Business logic (dataIntegration, ruleEngine)
├── middleware/        # Express middleware
└── lib/              # Shared utilities

prisma/               # Database schema & seed
├── schema.prisma     # All models (User, Profile, Organization, StudentRequirement, ArchiveDocument, etc.)
└── seed.ts           # Seed script
```

## Key Patterns

- **RBAC:** Three roles — Admin, Organization, Student. Route protection via `ProtectedRoute` component with `allowedRoles` prop (`src/components/ProtectedRoute.tsx`).
- **API client:** `src/services/api.ts` — singleton `ApiClient` class. All API calls go through `api.*` methods. Auth token stored in `localStorage` as `osas_token`.
- **Backend auth:** JWT-based. Login at `/api/v1/auth/login`, user verification at `/api/v1/auth/me`.
- **Database:** Prisma with Neon PostgreSQL. Schema uses enums (UserRole, StudentStatus, ReqStatus, etc.) and UUID primary keys. Tables: `users`, `profiles`, `organizations`, `org_memberships`, `academic_terms`, `requirement_definitions`, `student_requirements`, `calendar_events`, `audit_logs`, `backup_records`, `archive_documents`.
- **Server-side:** Express with JSON body limit 50MB (data import). Routes prefixed `/api/v1/`.
- **Import → Archive auto-publish:** a successful data-import automatically creates a PENDING `Data Import` archive document (SAS origin) via `importArchive.service.ts` (`publishImportBatchToArchive`, shared by the legacy `POST /documents/publish-import` route). Verification marks it VERIFIED; deleting it unlinks the batch. One-off `server/src/scripts/backfill-publish-imports.ts` backfills batches and legacy audit-log-only imports (e.g. Book1.xlsx) missing archive docs — run with `npx dotenv -e .env -- npx tsx server/src/scripts/backfill-publish-imports.ts`.
- **Default org memberships:** students auto-join SSG (campus-wide) plus their course org (BSIT → PADC, BEEd → BEED, BSBA-OM → OM, BSBA-FM → FM, BSOA → BSOA) through `RuleEngineService`. Course changes during import remove old-only defaults. Backfill students missing rows with `server/src/scripts/backfill-default-org-memberships.ts`; it is a dry run unless `--apply` is passed (`--course`, `--json` supported).

## Environment

Required `.env` vars (see `.env.example`):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres connection (pooled) |
| `DATABASE_URL_UNPOOLED` | Neon Postgres direct connection |
| `JWT_SECRET` | JWT signing secret |
| `PORT` | API server port (default: 5000) |
| `VITE_API_URL` | Frontend → backend URL (default: `http://localhost:5000/api/v1`) |
| `AWS_S3_BUCKET` | S3 bucket for document uploads (set to `uploads` in Vercel; undefined locally → falls back to `.uploads/` dir) |
| `RESEND_API_KEY` | Resend API key for password-reset emails. Unset → the reset code is only logged to the server console (dev) |
| `EMAIL_FROM` | From address for reset emails (defaults to `OSAS <onboarding@resend.dev>`) |

## Deploy

- **Frontend + API:** Vercel. The Express app is exported as a Vercel Function from `api/index.ts` (serves every `/api/*` path with the original request URL preserved). `vercel.json` rewrites all non-`/api` paths to `index.html` (SPA fallback).
- **Database:** Neon Postgres (branch: `production`).
- **Production env vars (Vercel project):** `DATABASE_URL` (pooled, production branch), `DATABASE_URL_UNPOOLED`, `JWT_SECRET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_S3_BUCKET=uploads`, `VITE_API_URL=/api/v1`, `CORS_ORIGINS` (frontend origin, optional since prod is same-origin).
- **Required for uploads/backups:** `AWS_S3_BUCKET` must be set. Serverless functions have an ephemeral, read-mostly filesystem — without S3, proof documents and backups silently fall back to the local `.uploads`/`.backups` dirs, which will not persist between invocations.
- **Serverless limits to respect:** Vercel Hobby functions cap request bodies at ~4.5MB (data-import files and proof uploads above that fail) and have short max-duration limits; the Express `json({ limit: '50mb' })` is dev-specific. Local `npm run dev` + `npm run server` still run full Express on :5000.

## Type Checking & Lint

```bash
npm run build     # runs prisma generate, tsc -b (type-check), then vite build
npm run lint      # ESLint
```

TypeScript config has `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` enabled — unused imports will fail the build.

## Local Development (Offline Postgres Fallback)

Some Philippine ISPs (Globe Telecom / DigiTel / Smart) block outbound port `5432`, breaking Neon DB connections from local dev. Two workarounds:

1. **Cloudflare WARP** (preferred): `yay -S cloudflare-warp-bin` (Arch) or [1.1.1.1 app](https://1.1.1.1/). Run `warp-cli connect` before starting dev. Disconnect with `warp-cli disconnect` when not needed. Also append `precedence ::ffff:0:0/96 100` to `/etc/gai.conf` to prefer IPv4.
2. **Local Docker Postgres** (offline fallback): spin up a container with the same schema, then point `.env` at `localhost:5432`.

```bash
# one-time setup
docker run -d --name omsc-pg -p 5432:5432 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=neondb \
  --restart unless-stopped postgres:18

# create the test DB
docker exec omsc-pg createdb -U postgres omsc_test

# push schema
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable" npx prisma db push

# point .env at localhost (swap back to Neon when reconnecting)
```

Back up `.env` before switching (`cp .env /tmp/opencode/env.prod.backup`), restore after (`cp /tmp/opencode/env.prod.backup .env`). Tests (`npm test`) re-seed per file and work against either DB.

For fast local test runs, override **both** `DATABASE_URL` **and** `DATABASE_URL_UNPOOLED` to the local Postgres — the backup service (`backup.service.ts`) pipes `pg_dump` against `DATABASE_URL_UNPOOLED`, so leaving it at the Neon test URL makes backup tests hang/fail unless WARP is up:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/omsc_test?sslmode=disable" \
DATABASE_URL_UNPOOLED="postgresql://postgres:postgres@localhost:5432/omsc_test?sslmode=disable" \
npx dotenv -e .env.test -- npx vitest run --maxWorkers=1
```

(Full suite: 168 tests, ~10s against local PG.)

## Gotchas

- The frontend and backend are separate processes. `npm run dev` only starts the frontend. The backend must be started with `npm run server` in a separate terminal.
- Prisma client is a runtime dependency — `npm run build` runs `prisma generate` first; run `npx prisma generate` if client isn't found after install.
- Express body limit is 50MB — data import (CSV/spreadsheet upload) uses this.
- CORS is set to `origin: '*'` in dev — production should lock this down.
- Test credentials are in `cred.txt` at repo root (admin/org/student accounts).
- **Vercel env vars pasted from rich text** (e.g., Google Docs, Slack) may contain invisible non-ASCII characters that break S3 sigv4 signatures (`ERR_INVALID_CHAR` in authorization header). Always verify env vars are clean ASCII after pasting — paste into a terminal first or use `printf '%s' "$VAR" | xxd | head` to inspect.
- **Parallel test runs** may flake if suites share a DB. The SAS report export test (core-api.test.ts) asserts exact sheet names; when data-integration imports batches concurrently, extra sheets appear. This is expected — the assertion now tolerates trailing batch sheets. Run `npx vitest run --maxWorkers=1` for deterministic results.
