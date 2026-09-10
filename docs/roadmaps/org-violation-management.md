# Roadmap: Org Violation Management

**Created:** 2026-09-10
**Last Updated:** 2026-09-10
**Status:** FULLY IMPLEMENTED
**Scope:** Allow org/club users (SSG, PADC, OM, FM, BEEd, BSOA) to log and manage violations against their student members directly from the org student pages.

---

## Coding Conventions (project-wide)

- No emoji, keyboard icons, or decorative stickers in source code — this includes comments, string literals, log messages, and UI text.
- Use plain text labels and Lucide React icon components for all visual indicators.

---

## Context (at time of planning)

- `StudentViolation` model already existed in the Prisma schema with `severity`, `status`, `caseNumber`, `incidentDate`, etc.
- `violations.routes.ts` existed but all routes were gated to `ADMIN` only.
- The schema had no `orgId` on `StudentViolation` — violations were admin-only global records.
- SSG has no membership rows — the `Students` page fetches all students via `getAll()` as the effective SSG roster.
- The "Organization Violations" card in `OrgStudentDetail.tsx` was a hardcoded empty stub.

---

## Core Design Decision

**Option A — Add `orgId` (nullable FK) to `StudentViolation`** — Chosen
**Option B — Separate `OrgViolation` table**

Option A is preferred: least disruptive, keeps the rule engine (`evaluateGoodMoralEligibility`) working on a single table, and just adds an ownership scope column.

---

## Phase 1 — Schema + Backend — DONE

### 1.1 Schema Migration — DONE

Added `orgId` (nullable) + `org` relation to `StudentViolation`. Added `violations` back-relation to `Organization`. Added `@@index([orgId])`. Pushed to Neon DB via `npx prisma db push`.

### 1.2 Extend `violations.routes.ts` — DONE

| Route | Change |
|---|---|
| `GET /api/v1/violations` | Now allows `ORGANIZATION`. Orgs get auto-filtered to `where.orgId = actorOrg.id`. Admins see all. |
| `POST /api/v1/violations` | Now allows `ORGANIZATION`. Auto-sets `orgId` to the actor's org. Validates student membership (SSG exempt). |
| `PATCH /api/v1/violations/:id` | Now allows `ORGANIZATION` but only on their own violations (`orgId === actorOrg.id`). Admins patch any. |
| `DELETE /api/v1/violations/:id` | Stays admin-only. Orgs use `PATCH` to set status to `DISMISSED` instead. |

### 1.3 Resolve Org from Authenticated User — DONE

`resolveActorOrg(req)` helper added inside violations route. Returns `null` for Admin actors.

### 1.4 SSG Membership Rule — DONE

- `actorOrg.orgCode === 'SSG'` → skip membership check, any student is valid.
- Otherwise → verify `OrgMembership` exists with `status: 'ACTIVE'`.

### 1.5 Extend `GET /api/v1/students/:id` — DONE

Resolves `actorOrg` for ORGANIZATION users and scopes the violations `include` to `where: { orgId: actorOrg.id }`. Response includes `orgId`, `orgCode`, `orgName` on each violation item.

---

## Phase 2 — API Client — DONE

**New types in `src/services/api.ts`:**
- `ViolationRecord` — full violation shape including `orgId`, `orgCode`, `orgName`, `student` (present on list endpoint)
- `CreateViolationPayload`
- `UpdateViolationPayload`

**New `api.violations` namespace:**
- `getByStudent(studentId?)` — omit to fetch all org violations; backend auto-scopes to actor's org
- `create(data)` — POST /violations
- `update(id, data)` — PATCH /violations/:id

`StudentDetailResponse.violations` updated to `ViolationRecord[]`.

---

## Phase 3 — Frontend — DONE

### 3.1 `OrgStudentDetail.tsx` — DONE

- `violations` state added, populated from `detail.violations` on load.
- Violations card replaced: shows live list with severity badge, status badge, offense title, description (clamped), sanction details, incident date, case number.
- "Log Violation" button in card header opens `LogViolationModal`.
- `onViolationLogged` callback re-fetches `api.students.getById` and refreshes violations state.

### 3.2 `LogViolationModal` (`src/components/org/LogViolationModal.tsx`) — DONE

Fields: Offense Title, Incident Date, Severity (MINOR/MODERATE/MAJOR/GRAVE toggle buttons), Description (textarea), Sanction Details (optional textarea). Warning banner shown for MAJOR and GRAVE severity. Calls `api.violations.create` on submit. Uses `useToast` for success notification. Resets form on close.

### 3.3 `Students.tsx` — Violation Indicator — DONE

- Fetches all org violations in parallel with roster + checklist on page load via `api.violations.getByStudent()`.
- Builds a set of student IDs with `UNDER_INVESTIGATION` or `ACTIVE_RECORD` violations.
- `OrgMemberRow` type extended with `hasActiveViolations: boolean`.
- Student avatar in table row shows a small red `ShieldAlert` badge when `hasActiveViolations === true`.

---

## Phase 4 — Guard Rails — DONE (baked into Phase 1)

| Concern | Solution |
|---|---|
| Org filing violations on non-members | Backend rejects with 403 if student not an active member; SSG is exempt |
| Org editing another org's violations | Backend checks `orgId === actorOrg.id` before allowing PATCH, returns 403 otherwise |
| Org expunging violations | Disallowed — only admins can DELETE; orgs set status to DISMISSED via PATCH |
| Case number collisions | Backend auto-generates `CASE-<year>-<4digits>-<orgCode>`; unique DB constraint handles race conditions |
| Good Moral impact | `RuleEngineService.evaluateGoodMoralEligibility` runs after every create/update; covers all violations regardless of org |

---

## Files Changed

| File | Change |
|---|---|
| `prisma/schema.prisma` | Added `orgId` + `org` relation to `StudentViolation`; `violations` back-relation on `Organization`; `@@index([orgId])` |
| `server/src/routes/violations.routes.ts` | Rewrote GET/POST/PATCH to support ORGANIZATION role with scoping, membership check, SSG exemption; `formatViolation` helper |
| `server/src/routes/students.routes.ts` | Extended `GET /:id` to resolve `actorOrg` and scope violations by org |
| `src/services/api.ts` | Added `ViolationRecord`, `CreateViolationPayload`, `UpdateViolationPayload` types; `violations` namespace |
| `src/views/org/StudentDetail.tsx` | Replaced violations stub with live list + LogViolationModal |
| `src/components/org/LogViolationModal.tsx` | New component |
| `src/views/org/Students.tsx` | Added violation indicator badge on student rows |

---

## Build Verification

- `npx prisma generate` — passed
- `npm run db:push` — schema synced to Neon (production branch)
- `npx tsc -b --noEmit` — 0 errors
- `npm run build` — 0 errors, 2027 modules bundled
