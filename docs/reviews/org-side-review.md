# Org Side Review — Findings

**Date:** 2026-09-10
**Scope:** All org-facing views, components, backend routes, services, and schema related to Organization role.

---

## Missing Features / Incomplete Implementation

### 1. Org Members List View (`/org/students`)
- **No "Remove Member" functionality** — `POST /organizations/:id/members` exists but no `DELETE` route. Frontend has no delete button.
- **No member role management** — Cannot promote/demote (OFFICER, PRESIDENT) or change status (ACTIVE/INACTIVE).
- **No member import/bulk add** — Only individual add via modal.

### 2. Org Requirements Management (`/org/requirements`)
- **No drag-and-drop reordering** — `orderIndex` exists in schema but no UI/endpoint to reorder custom requirements.
- **Missing `targetCourse` field in create/update** — Backend forces `targetCourse: null` on create (organizations.routes.ts:482-485), and PATCH ignores it. Organizations cannot target requirements to specific courses.
- **Missing `isMandatory` toggle in UI** — Backend supports it but `AddRequirementModal` has no checkbox for it.

### 3. Uploads View (`/org/uploads`)
- **Uses global `/documents` endpoint** — Fetches ALL archive documents (including SAS uploads) instead of org-scoped ones. No org filter on `GET /documents`.
- **No upload progress indicator** — Basic file input only, no progress bar for large files.
- **No document preview** — Only download available.

### 4. Reports View (`/org/reports`)
- **Hardcoded dummy data** — `complianceData`, `reportCategories`, KPIs are all static. No live data from backend.
- **Export buttons non-functional** — "Export Sheets" and "Generate PDF" buttons have no handlers.
- **No actual report generation endpoints for orgs** — Only `/reports/export` exists (SAS/admin), no org-scoped report endpoints.

### 5. Student Detail (`/org/students/:id`)
- **No attendance view** — Student attendance records exist in backend but not shown.
- **No enrollment history view** — `academicHistory` in response but not displayed.
- **No requirement document upload/review** — Can see status but cannot upload/view proof documents for org requirements.

---

## Bugs / Errors

### 1. Clearance Checklist Logic (`orgClearance.service.ts`)
- **Hardcoded org-to-requirement mapping** (`ORG_CLEARANCE_CODE` lines 18-25) — Only works for 6 seeded orgs. New orgs created at runtime fall back to fuzzy name matching (`contains orgCode`), which is unreliable.
- **No validation that mapped requirement exists** — If seed data changes, checklist returns `requirementName: "${orgCode} Clearance"` but no actual requirement definition.

### 2. Violation Logging (`violations.routes.ts`)
- **SSG bypasses membership check** (line 170-185) but no other campus-wide org concept exists. Hardcoded `'SSG'` string.
- **No validation on `severity`/`status` enums** — Directly passes `req.body` to Prisma without checking against `ViolationSeverity`/`ViolationStatus` enums (except default).

### 3. Student Detail - Requirement Code Mapping (`StudentDetail.tsx` lines 25-32)
- **Hardcoded `ORG_REQ_CODE` map** duplicates server-side `ORG_CLEARANCE_CODE`. If they drift out of sync, UI shows wrong requirement.
- **Fails silently for unknown org codes** — Returns `undefined`, shows "No X clearance record" even if requirement exists.

### 4. Add Member Modal - Course Filter (`AddOrgMemberModal.tsx` lines 26-45)
- **Fetches org via `api.organizations.getById(orgCode)`** but `getById` expects an org ID, not orgCode. Works by accident because backend accepts `OR: [{ id }, { orgCode }]` but API types don't reflect this.

### 5. Bulk Checklist Modal (`BulkRequirementChecklistModal.tsx`)
- **Only supports bulk CLEARED** — No way to bulk set back to PENDING. Checkbox only toggles to checked (CLEARED).
- **No "Select All" / "Clear All"** — Must click each row individually.

### 6. Requirement Creation (`organizations.routes.ts` lines 468-487)
- **Generated code uses timestamp** (`req_${orgCode}_custom_${Date.now()}`) — Not human-readable, collision risk under high concurrency.
- **No uniqueness check on name per org** — Can create duplicate requirement names.

### 7. Upload Modal (`InitiateUploadModal.tsx`)
- **File size not validated client-side** — 10MB mentioned in UI but no enforcement; server accepts 50MB.
- **Destination select hardcoded** — "SAS" / "Admin" strings, not dynamic.

---

## Data Integrity / Logic Issues

| Issue | Location | Impact |
|-------|----------|--------|
| Org custom requirements not synced on student import | `ruleEngine.service.ts` `syncStudentRequirements` only uses `COURSE_REQUIREMENT_CODES` | Students imported via spreadsheet don't get org-custom requirements until manually added to org |
| No cascade delete for org requirements | `organizations.routes.ts` DELETE checks `usageCount` but force delete cascades | Orphaned `StudentRequirement` rows if force-deleted without cleanup |
| `targetCourse` on Organization never used in clearance checklist filters | `orgClearance.service.ts` line 84 uses `org.targetCourse` as fallback but only when no explicit filter | Inconsistent filtering behavior |
| `OrgMembership.role` stored as free string | Schema line 181: `role String @default("MEMBER")` | No enum constraint; typos create invalid roles |
| `OrgMembership.status` free string | Schema line 182 | Same issue |

---

## API Inconsistencies

| Endpoint | Issue |
|----------|-------|
| `GET /organizations/:id/members` | **Doesn't exist** — Frontend fetches via `api.students.getAll()` + client-side filtering |
| `PATCH /organizations/:id/members/:userId` | **Doesn't exist** — No way to update member role/status |
| `DELETE /organizations/:id/members/:userId` | **Doesn't exist** — No way to remove member |
| `GET /organizations/:id/requirements` | Returns `orgCode`/`orgName` as null (lines 419-430) — Backend doesn't include them |
| `GET /documents` | No org scoping — Returns all documents for all orgs + SAS |

---

## Frontend UX Issues

1. **No loading skeletons** — Most views show "Loading..." text instead of skeleton screens.
2. **No empty state illustrations for violations/upload** — Uses generic icons.
3. **Toast notifications inconsistent** — Some errors use inline banners, some use toast, some silent fail.
4. **No keyboard navigation** in modals (Tab trapping, Escape to close).
5. **Date formatting** — Uses `toLocaleString()` without locale, inconsistent across views.

---

## Recommended Priority Fixes

| Priority | Item |
|----------|------|
| **Critical** | Add `DELETE /organizations/:id/members/:userId` + frontend remove button |
| **Critical** | Fix org-scoped document listing (`GET /documents?orgId=...`) |
| **High** | Sync org-custom requirements on student import (RuleEngine) |
| **High** | Add `targetCourse` + `isMandatory` to requirement create/update UI + API |
| **High** | Replace hardcoded `ORG_REQ_CODE` in StudentDetail with server-provided data |
| **Medium** | Add member role/status management (PATCH member) |
| **Medium** | Implement org report endpoints + wire up Reports view |
| **Medium** | Add drag-and-drop reorder for custom requirements |
| **Low** | Add "Select All" / bulk PENDING to Bulk Checklist Modal |
| **Low** | Client-side file size validation in UploadModal |

---

## Files Reviewed

**Frontend Views:**
- `src/views/org/Students.tsx`
- `src/views/org/Requirements.tsx`
- `src/views/org/Uploads.tsx`
- `src/views/org/Reports.tsx`
- `src/views/org/StudentDetail.tsx`

**Frontend Components (org):**
- `src/components/org/AddOrgMemberModal.tsx`
- `src/components/org/BulkRequirementChecklistModal.tsx`
- `src/components/org/LogViolationModal.tsx`
- `src/components/org/AddRequirementModal.tsx`
- `src/components/org/InitiateUploadModal.tsx`
- `src/components/org/SubmissionLogModal.tsx`
- `src/components/org/ExportConfigModal.tsx`

**Backend:**
- `server/src/routes/organizations.routes.ts`
- `server/src/routes/violations.routes.ts`
- `server/src/services/orgClearance.service.ts`
- `server/src/services/ruleEngine.service.ts`
- `prisma/schema.prisma`

**API Client:**
- `src/services/api.ts` (organizations, documents, violations sections)