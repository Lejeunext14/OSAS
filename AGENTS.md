# OMSCSync — Agent Instructions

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
| `npm run build` | Type-check (`tsc -b`) then Vite build |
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
├── routes/           # Route handlers (auth, students, organizations, terms, reports, calendar, data-integration)
├── services/         # Business logic (dataIntegration, ruleEngine)
├── middleware/        # Express middleware
└── lib/              # Shared utilities

prisma/               # Database schema & seed
├── schema.prisma     # All models (User, Profile, Organization, StudentRequirement, etc.)
└── seed.ts           # Seed script
```

## Key Patterns

- **RBAC:** Three roles — Admin, Organization, Student. Route protection via `ProtectedRoute` component with `allowedRoles` prop (`src/components/ProtectedRoute.tsx`).
- **API client:** `src/services/api.ts` — singleton `ApiClient` class. All API calls go through `api.*` methods. Auth token stored in `localStorage` as `omscsync_token`.
- **Backend auth:** JWT-based. Login at `/api/v1/auth/login`, user verification at `/api/v1/auth/me`.
- **Database:** Prisma with Neon PostgreSQL. Schema uses enums (UserRole, StudentStatus, ReqStatus, etc.) and UUID primary keys. Tables: `users`, `profiles`, `organizations`, `org_memberships`, `academic_terms`, `requirement_definitions`, `student_requirements`, `calendar_events`, `audit_logs`, `backup_records`.
- **Server-side:** Express with JSON body limit 50MB (data import). Routes prefixed `/api/v1/`.

## Environment

Required `.env` vars (see `.env.example`):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres connection (pooled) |
| `DATABASE_URL_UNPOOLED` | Neon Postgres direct connection |
| `JWT_SECRET` | JWT signing secret |
| `PORT` | API server port (default: 5000) |
| `VITE_API_URL` | Frontend → backend URL (default: `http://localhost:5000/api/v1`) |

## Deploy

- **Frontend:** Vercel (SPA rewrite rule in `vercel.json`)
- **Database:** Neon Postgres (branch: `production`)

## Type Checking & Lint

```bash
npm run build     # runs tsc -b (type-check) then vite build
npm run lint      # ESLint
```

TypeScript config has `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` enabled — unused imports will fail the build.

## Gotchas

- The frontend and backend are separate processes. `npm run dev` only starts the frontend. The backend must be started with `npm run server` in a separate terminal.
- Prisma client is a devDependency — run `npx prisma generate` if client isn't found after install.
- Express body limit is 50MB — data import (CSV/spreadsheet upload) uses this.
- CORS is set to `origin: '*'` in dev — production should lock this down.
- Test credentials are in `cred.txt` at repo root (admin/org/student accounts).
