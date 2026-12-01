# OSAS

**OMSU Student Affairs and Services — a web-based student affairs pre-processing, records validation and analytics system for Occidental Mindoro State University.**

OSAS is the working platform of the Student Affairs and Services (SAS) office. It replaces spreadsheet-and-counter workflows with one record per student: SAS staff import official enrollment data, define the requirements each student organization checks, validate submitted documents, and monitor clearance across programs, campuses and terms. Students sign in to see exactly what they still owe and upload proof, while organizations see only their own members. Every import, verification, adjustment and deletion is written to an audit trail.

## Features

- **Student records and enrollment** — one dossier per student (program, campus, year level, section, status) with academic history, student-number login, and self-service recovery email updates.
- **Bulk data import** — CSV/spreadsheet enrollment imports that sync requirement rows, auto-link students to `SSG` and their program organizations (including `targetCourse`-mapped orgs), log an audit entry, and auto-publish a pending archive document for SAS verification.
- **Requirement tracking** — global and per-organization requirement definitions that automatically sync to active-term student checklists, with student-level status, detail/submission modals, bulk checklist tools, validation-issue filters, and automatic rules (e.g. yearbook for graduating students, good-moral eligibility).
- **Clearance monitoring** — separated Campus-Wide and Organization-Level clearance views on the student dashboard, per-requirement and overall clearance status, and admin override with audit reasons.
- **Document workflow** — student proof uploads/downloads per requirement, SAS document archive with verification states, preview/download and S3-backed storage.
- **Admin dashboard and analytics** — overview metrics, student management, user activity logs in Masterlist reports, staff/org email & auto-generated password onboarding, and exportable analytics for SAS decision-making.
- **Organization portals** — SSG, PADC, OM, FM, BEeD, and custom organization dashboards with aligned compliance charts, member lists, requirements, uploads, and searchable/updatable violation logs.
- **Calendar and events** — academic-term calendar with admin/org-managed events, sidebar upcoming-event indicators, and proximity color coding (today = green, tomorrow = yellow, 2–7 days = orange, >7 days = blue).
- **Accounts and access** — three roles (Admin, Organization, Student) enforced end to end, JWT sessions, email-code password resets (`PATCH /api/v1/auth/me/email` for recovery email updates), and deactivation of unverified self-registrations.

---

## Status: Testing + Production

This project is deployed and live on **Vercel**. The system is in **Testing and Production** status.
- Authentication is JWT-based with a real Neon PostgreSQL database (production branch).
- All data persists to the live database.
- **Security:** Do not enter real sensitive data outside of authorized test accounts. Credentials in `cred.txt` are for authorized testing only.

### Test Credentials
For testing and demonstration, refer to [cred.txt](./cred.txt) in the root directory. It contains Account IDs and Passwords for:
- **Admin** — `ADMIN001` / `adminpass1234` (primary), `ADM555SUPV` / `password789` (seed default)
- **Organization** (SSG, PADC, OM, FM, BEeD)
- **Student** (Standard Resident Access)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation
1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Development
Start the Vite development server:
```bash
npm run dev
```

### Production Build
Compile and minify for production:
```bash
npm run build
```

---

## 🔒 Deployment & Security Headers

The frontend and API deploy to Vercel. Security headers are configured once in
[`vercel.json`](./vercel.json) and apply to every route (SPA and `/api/*`):
`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`,
`Referrer-Policy` and `Permissions-Policy`.

CSP violations are posted by the browser to `/api/v1/security/csp-report`
(`report-to` + legacy `report-uri`), stored in `csp_violations`, and listed for
admins under **Settings → Security → CSP Violations**.

**HSTS:** `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
is already sent by Vercel, so it is intentionally not duplicated in `vercel.json`.
The `preload` directive only takes effect after the domain is accepted into the
[Chrome HSTS preload list](https://hstspreload.org/). Submit `*.vercel.app`
domains only if you control the apex domain; for a custom domain, submit that
domain at <https://hstspreload.org/> and keep `includeSubDomains; preload` set.
Removal from the list takes months, so add it deliberately.

---

## 🧪 Testing

Tests are located in [`server/src/__tests__/`](./server/src/__tests__/) and use **Vitest** (with a global Neon test-branch DB via `.env.test`). Load testing uses **k6**.

### Test Suites

| Suite | File | Coverage |
|---|---|---|
| Unit + Integration | `unit-and-integration.test.ts` | Pure logic (Part 1) + API workflows (Part 2) — 14 tests |
| ISO/IEC 25010 Quality | `iso25010.test.ts` | Functional suitability, performance, security, compatibility, maintainability, portability — 14 tests |
| Critical Journey | `journey.test.ts` | Admin creates a semester, imports a filled template, validates the student ID, and verifies role boundaries |
| Concurrent Load (Vitest) | `load.test.ts` | 50 concurrent requests, response time, error rate — 3 tests |
| k6 Load Test | `k6-load.js` | Auth, student listing, clearance endpoints under load (VUs + ramp) |

### Commands

```bash
# Individual suites
npm run test:unit-integration   # Unit + Integration (14 tests)
npm run test:iso25010           # ISO/IEC 25010 quality suite (14 tests)
npm run test:journey            # Critical template-import-to-enrollment journey
npm run test:load               # Vitest concurrent load test

# k6 load test (requires local API server: npm run server)
npm run test:k6                 # Runs against http://localhost:5000/api/v1
npm run test:k6:prod            # Runs against https://omsc-osas.vercel.app/api/v1

# Full Vitest suite
npm test
```

### Prerequisites

- **Vitest tests:** Requires a `.env.test` file with `DATABASE_URL` and `DATABASE_URL_UNPOOLED` pointing to the Neon `test` branch.
- **k6 load test:** Requires [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) installed and the local Express server running (`npm run server`).
- **k6 vs Vercel:** Vercel bot-protection blocks k6's default user-agent — `test:k6:prod` will return `403` unless bot protection is disabled on the project.

### ISO/IEC 25010 Quality Model

Full test plan at [`docs/ISO_25010_TESTING_FRAMEWORK.md`](./docs/ISO_25010_TESTING_FRAMEWORK.md). Characteristics tested:

- Functional Suitability (completeness, correctness)
- Performance Efficiency (response time, throughput)
- Security (authentication, authorization)
- Compatibility (API contract, data format)
- Maintainability (error handling, logging)
- Portability (endpoint availability, consistent response structure)

---

## 🛠️ Tech Stack
- **Frontend:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS 4 + Flowbite React
- **Icons:** Lucide React
- **Routing:** React Router 7

---

## 🏗️ Architecture
The system implements a robust **Role-Based Access Control (RBAC)** model and a professional, data-dense administrative dashboard designed for high-signal operational monitoring and decision support.

### 📊 System Diagrams
- **Data Flow Diagrams (Levels 0–2):** Available at [docs/diagrams/dfd-0-1-2.drawio](./docs/diagrams/dfd-0-1-2.drawio). A 3-page draw.io file containing:
  - **Page 1 — L0 Context Diagram:** System boundary with all 4 external entities and top-level data flows
  - **Page 2 — L1 Functional Decomposition:** 5 processes (1.0–5.0), 4 data stores (D1–D4), inter-process flows, and audit trails
  - **Page 3 — L2 Detailed Flow Matrix:** 11-row catalog of every data flow with source, transform, destination, and flow type
  
  Import into [draw.io](https://app.diagrams.net) and use the tab bar at the bottom to switch between levels.

