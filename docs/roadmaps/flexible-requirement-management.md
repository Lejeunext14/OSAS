# Roadmap and Spec: Flexible Requirement Management

**Created:** 2026-09-10
**Status:** IMPLEMENTED
**Scope:** Allow SAS Admin to manage the global requirement definition list, and allow org/club accounts to define custom requirements scoped to their own members. Both sets are tracked through the existing `StudentRequirement` pipeline.

---

## Background

The current `RequirementDefinition` table is seeded once at setup and never modified at runtime. There is no admin UI for managing it and no concept of org-owned requirements. The org Requirements page (`/org/requirements`) is a local-state stub that does nothing.

The fixed SAS requirements are:
- Validated ID
- Student Handbook Confirmation
- Receipt via Email
- No Pending Documents from Guidance, Admission, and Medical and Dental Unit (3 separate slips)
- Verification Slip from the Office of the Librarian
- Organization and Club Slip (the one each org controls)

Each org/club also has its own clearance requirement already seeded (`req_ssg`, `req_padc`, `req_joes`, etc.). The new feature extends this so orgs can add their own additional custom requirements beyond the seeded one.

---

## Design Decisions

### Schema approach: extend `RequirementDefinition` with `orgId`

Add an optional `orgId` FK to `RequirementDefinition`. When `orgId` is null, the requirement is a global SAS requirement visible to all students (scoped by `targetCourse` as before). When `orgId` is set, it is an org-custom requirement that only applies to members of that org.

This keeps `StudentRequirement` unchanged — org custom requirements produce the same `StudentRequirement` rows as system ones, so progress calculation, clearance slips, and the rule engine all continue working without modification.

Alternative considered: a separate `OrgRequirement` table. Rejected because it would duplicate the entire `StudentRequirement` tracking pipeline.

### Org custom requirements affect clearance only, not Good Moral

`RuleEngineService.evaluateGoodMoralEligibility` is violation-based and does not look at `RequirementDefinition` at all. No changes needed there. Org custom requirements only affect the student's clearance progress percentage and CLEARED/PENDING status.

### Sync trigger: member add and future member remove

`syncStudentRequirements` currently only runs on import and manual enrollment. A new `syncOrgCustomRequirements(studentId, orgId, termId)` function will be called whenever a student is added to an org. When member removal is implemented later, it should set those org-custom requirement rows to PENDING/remove them.

---

## Phase 1 — Schema Migration

### 1.1 Add `orgId` to `RequirementDefinition`

```prisma
model RequirementDefinition {
  // ... existing fields ...
  orgId       String?
  org         Organization? @relation(fields: [orgId], references: [id], onDelete: Cascade)
}

model Organization {
  // ...
  customRequirements RequirementDefinition[]
}
```

- `onDelete: Cascade` — if the org is deleted, its custom requirement definitions are also deleted (and Prisma cascades will clean up linked `StudentRequirement` rows via the existing `onDelete: Cascade` on `StudentRequirement.requirementId`).
- Existing seeded rows all have `orgId = null` — no migration data needed beyond the column addition.

Run `npx prisma db push` (dev) or generate migration for prod.

---

## Phase 2 — Backend

### 2.1 New `syncOrgCustomRequirements` in `ruleEngine.service.ts`

```ts
static async syncOrgCustomRequirements(
  studentId: string,
  orgId: string,
  termId: string,
  db = prisma
)
```

- Fetches all `RequirementDefinition` where `orgId = orgId`
- Creates `StudentRequirement` rows for the student for each one (skipDuplicates)
- Called from `POST /organizations/:id/members` after the membership is created

### 2.2 Extend `POST /organizations/:id/members`

After creating the `OrgMembership`, call `syncOrgCustomRequirements` so the new member immediately gets any existing custom requirement rows assigned for the active term.

### 2.3 New requirement definition CRUD routes

Add to `organizations.routes.ts` (org-scoped) and a new section in a settings or admin route (admin-scoped):

**Org-owned routes** — `ORGANIZATION` role, scoped to their own org:

| Method | Route | Description |
|---|---|---|
| `GET` | `/organizations/:id/requirements` | List all custom requirement definitions for this org |
| `POST` | `/organizations/:id/requirements` | Create a new custom requirement for this org |
| `PATCH` | `/organizations/:id/requirements/:reqId` | Update a custom requirement |
| `DELETE` | `/organizations/:id/requirements/:reqId` | Delete a custom requirement (cascades to StudentRequirement rows) |

**Admin routes** — `ADMIN` role, manages all `RequirementDefinition` rows:

| Method | Route | Description |
|---|---|---|
| `GET` | `/settings/requirements` | List all requirement definitions (global + all org-custom) |
| `POST` | `/settings/requirements` | Create a new global requirement definition |
| `PATCH` | `/settings/requirements/:id` | Update any requirement definition |
| `DELETE` | `/settings/requirements/:id` | Delete a requirement definition |

POST/PATCH validation:
- `name` required, max 200 chars
- `category` must be a valid `ReqCategory` enum value
- `targetCourse` optional (null = applies to all courses)
- `orgId` is set automatically from the route context — org users cannot set it to another org's ID

DELETE guard: prevent deleting seeded system requirements (those with `orgId = null` and `orderIndex > 0`) from the org route. Only admin can delete global requirements.

### 2.4 New `settings.routes.ts`

New route file for the admin settings tab. Initially only contains requirement management. Mounted at `/api/v1/settings`.

---

## Phase 3 — API Client (`src/services/api.ts`)

### 3.1 New `RequirementDefinitionItem` type

```ts
export interface RequirementDefinitionItem {
  id: string;
  code: string;
  name: string;
  category: 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION';
  targetCourse: string | null;
  isMandatory: boolean;
  orderIndex: number;
  orgId: string | null;
  orgCode: string | null;
  orgName: string | null;
  createdAt: string;
}
```

### 3.2 New `settings` namespace (admin)

```ts
settings = {
  getRequirements: () => this.request('/settings/requirements'),
  createRequirement: (data) => this.request('/settings/requirements', { method: 'POST', ... }),
  updateRequirement: (id, data) => this.request(`/settings/requirements/${id}`, { method: 'PATCH', ... }),
  deleteRequirement: (id) => this.request(`/settings/requirements/${id}`, { method: 'DELETE' }),
}
```

### 3.3 New `orgRequirements` methods on `organizations` namespace

```ts
organizations = {
  // ... existing methods ...
  getCustomRequirements: (orgCode) => this.request(`/organizations/${orgCode}/requirements`),
  createCustomRequirement: (orgCode, data) => ...,
  updateCustomRequirement: (orgCode, reqId, data) => ...,
  deleteCustomRequirement: (orgCode, reqId) => ...,
}
```

---

## Phase 4 — Frontend: Admin Settings Tab

### 4.1 New route and view

- Route: `/admin/settings`
- New view: `src/views/admin/Settings.tsx`
- Add to `App.tsx` under the admin `ProtectedRoute` block
- Add to `Sidebar.tsx` admin nav items with a `Settings` icon

### 4.2 Settings view structure

Tab-based layout (reuse the tab pattern from `Report.tsx`). Initial tabs:

| Tab | Content |
|---|---|
| Requirements | Full CRUD table of all `RequirementDefinition` rows |
| (future) Terms | Academic term management (currently inline on Overview) |
| (future) System | General system config |

### 4.3 Requirements tab

- Table showing all definitions: name, category, target course, org (if org-custom), mandatory toggle, order index
- Columns: Name, Category, Scope (Global / org name), Target Course, Mandatory, Actions (Edit, Delete)
- "Add Requirement" button opens `RequirementDefinitionModal` (shared modal for both create and edit)
- Delete with confirmation dialog — warn if the requirement has existing `StudentRequirement` rows
- Org-custom rows are visually distinguished (e.g. a small org badge on the row)

### 4.4 `RequirementDefinitionModal` (`src/components/admin/RequirementDefinitionModal.tsx`)

Fields:
| Field | Input | Notes |
|---|---|---|
| Name | Text input | Required |
| Category | Dropdown: ADMINISTRATIVE / DEPARTMENTAL / ORGANIZATION | Required |
| Target Course | Dropdown: All Courses + each known course | Optional |
| Mandatory | Toggle | Default true |

---

## Phase 5 — Frontend: Org Requirements Page (Wire Up)

Replace the current local-state stub in `src/views/org/Requirements.tsx`.

### 5.1 Load live data

On mount: call `api.organizations.getCustomRequirements(orgCode)` to load the org's custom requirement definitions.

### 5.2 Add / Edit

"Add New Requirement" opens a simplified modal (org version — no category picker, no target course since it always applies to org members):

Fields:
| Field | Input | Notes |
|---|---|---|
| Name | Text input | Required |
| Description | Text input | Optional, stored as... see note below |
| Type | Dropdown: Document / Digital ID / Payment Receipt / Form Entry | Maps to display label only — stored in `name` or a future `description` field |

Note: `RequirementDefinition` currently has no `description` field. Two options:
- Add a `description` column to the schema in Phase 1
- Use the `name` field to store both and skip description for now

Recommendation: add `description` to the schema in Phase 1 while the migration is open. It costs nothing and makes the org requirements page richer.

### 5.3 Delete

Calls `api.organizations.deleteCustomRequirement(orgCode, reqId)`. Show confirmation: "This will remove the requirement from all member records. This cannot be undone."

### 5.4 Read-only section: SAS global requirements

Below the org's custom requirements, show a read-only list of the fixed SAS requirements that all students must also fulfill. This gives the org context — they can see the full picture, not just their own additions.

---

## Phase 6 — Guard Rails

| Concern | Solution |
|---|---|
| Org creating requirement with another org's ID | `orgId` is set server-side from the authenticated org, never from request body |
| Org deleting a seeded/global requirement | Route scope prevents it — org routes only allow deletion of requirements where `orgId = actorOrg.id` |
| Admin accidentally deleting a requirement with many student records | Warn with count in the response before deletion; require a `?force=true` query param or a confirmation step |
| Deleting an org cascades to its custom requirements | Handled by `onDelete: Cascade` on `RequirementDefinition.orgId` |
| New member not getting org custom requirements | `syncOrgCustomRequirements` called in `POST /organizations/:id/members` |
| Import not assigning org custom requirements | Import uses `syncStudentRequirements` which is course-based. Org custom requirements are assigned on membership, not on import — this is correct behavior |

---

## Files to Touch

| File | Change |
|---|---|
| `prisma/schema.prisma` | Add `orgId` + `org` relation + `description` field to `RequirementDefinition`; add `customRequirements` back-relation to `Organization` |
| `server/src/services/ruleEngine.service.ts` | Add `syncOrgCustomRequirements` function |
| `server/src/routes/organizations.routes.ts` | Add 4 org-scoped requirement CRUD routes; hook `syncOrgCustomRequirements` into member add |
| `server/src/routes/settings.routes.ts` | New file: admin requirement CRUD routes |
| `server/src/index.ts` | Mount `settingsRouter` at `/api/v1/settings` |
| `src/services/api.ts` | Add `RequirementDefinitionItem` type; `settings` namespace; `orgRequirements` methods on `organizations` |
| `src/App.tsx` | Add `/admin/settings` route |
| `src/components/Sidebar.tsx` | Add Settings nav item to admin nav |
| `src/views/admin/Settings.tsx` | New view: tabbed settings page |
| `src/components/admin/RequirementDefinitionModal.tsx` | New component: create/edit requirement definition form |
| `src/views/org/Requirements.tsx` | Replace stub with live CRUD wired to backend |

---

## Implementation Order

| # | Step | Depends on | Status |
|---|---|---|---|
| 1 | Schema migration (orgId + description on RequirementDefinition) | — | ✅ done (pre-existing) |
| 2 | `syncOrgCustomRequirements` in ruleEngine service | 1 | ✅ done (pre-existing) |
| 3 | Org CRUD routes in organizations.routes.ts + member-add hook | 2 | ✅ done |
| 4 | Admin settings.routes.ts | 1 | ✅ done |
| 5 | Mount settings router in server index | 4 | ✅ done |
| 6 | API client types + namespaces | 3, 4 | ✅ done |
| 7 | Admin Settings view + RequirementDefinitionModal | 6 | ✅ done |
| 8 | Wire org Requirements page | 6 | ✅ done |
| 9 | Add Settings to admin sidebar + App.tsx route | 7 | ✅ done |
