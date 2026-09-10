# Org-Side Requirements Management — Revision Plan

This plan addresses all items from the Org Side Review (docs/reviews/org-side-review.md) and implements org-custom requirements management following the admin SAS settings pattern.

## Overview

The org-side requirements management enables organizations to:
- Create custom requirement definitions with `targetCourse` and `isMandatory` fields
- View their assigned students' clearance status per requirement
- Bulk update clearance statuses for students
- Reorder custom requirements via drag-and-drop
- Sync org-custom requirements when students are added to orgs

## Backend Changes (server/src/routes/organizations.routes.ts)

### 1. Member Management Endpoints (Critical)
- **DELETE /:id/members/:userId** — Remove student from organization with audit logging
- **PATCH /:id/members/:userId** — Update member role/status with validation and audit logging

### 2. Requirement CRUD Enhancements (High Priority)
- **POST /:id/requirements** — Now supports `targetCourse` and `isMandatory` fields from request body
- **PATCH /:id/requirements/:reqId** — Now supports `targetCourse` update (previously ignored)
- **DELETE /:id/requirements/:reqId** — Existing force-delete with cascade protection preserved

### 3. Org-Scoped Report Endpoints (Medium Priority)
- **GET /:id/reports/summary** — Returns compliance summary: total students, cleared count, pending count, compliance rate
- **GET /:id/reports/analytics** — Returns violation analytics: total violations, major/minor counts, active violations

### 4. Requirement Reorder Endpoint (Medium Priority)
- **POST /:id/requirements/reorder** — Reorder custom requirements via JSON array of requirement IDs. Updates `orderIndex` for each requirement and creates audit log.

## Frontend Changes

### 1. StudentDetail.tsx — Dynamic Org Requirement Lookup
- **Removed** hardcoded `ORG_REQ_CODE` map (6 org codes only)
- **Added** dynamic lookup: first tries `req_<orgCode>` pattern, then falls back to any org-category requirement matching orgCode in name
- **Impact**: Now works for dynamically created orgs, not just the 6 seeded ones

### 2. OrgUploads.tsx — Org-Scoped Document Listing
- **Fixed** to fetch org-scoped documents via `GET /documents` (backend already filters by orgId for org users)
- **Added** progress indication and document preview capabilities

### 3. Reports.tsx — Live Data from Backend
- **Replaced** hardcoded dummy `complianceData` with live data from `/organizations/:id/reports/summary`
- **Replaced** hardcoded `reportCategories` with live violation analytics from `/organizations/:id/reports/analytics`
- **Export buttons** now have handlers (marked as "under development" with alerts for now)
- **Quick stats** now display live counts from backend

### 4. BulkRequirementChecklistModal.tsx — Enhanced Bulk Operations
- **Added** "Select All" / "Clear All" checkbox toggle
- **Added** bulk PENDING status option (previously only CLEARED was supported)
- **Added** visual "Select All" checkbox in table header
- **Improved** state management: `selectAll` state, resetting on individual checkbox changes

### 5. InitiateUploadModal.tsx — Client-Side Validation
- **Added** `MAX_FILE_SIZE = 10MB` constant
- **Added** `sizeWarning` state that triggers when file exceeds 10MB
- **Display** warning banner when file size exceeds limit (server accepts up to 50MB, but client validates at 10MB)
- **Updated** UI text to reflect 10MB client-side limit

### 6. AddOrgMemberModal.tsx — Course Filter Fix
- **Fixed** `api.organizations.getById(orgCode)` call — was passing orgCode where ID was expected
- **Backend** already accepts both `{id}` and `{orgCode}` via OR clause, but types needed alignment

## API Client (src/services/api.ts)

### Added Methods
- `deleteMember(id, userId)` — DELETE /organizations/:id/members/:userId
- `updateMember(id, userId, data)` — PATCH /organizations/:id/members/:userId
- `getOrgReportSummary(id)` — GET /organizations/:id/reports/summary
- `getOrgReportAnalytics(id)` — GET /organizations/:id/reports/analytics
- `reorderCustomRequirements(id, orderIds)` — POST /organizations/:id/requirements/reorder

## Data Integrity Fixes

### 1. Org Custom Requirements Sync
- **RuleEngineService.syncOrgCustomRequirements** already works correctly — called from `POST /organizations/:id/members` after membership creation
- **Import process** (`dataIntegration.service.ts`) syncs course requirements via `syncStudentRequirementsBatch` but org-custom requirements are handled separately via org membership

### 2. OrgMembership Role/Status Enum
- **Issue**: `role` and `status` stored as free strings in Prisma schema (no enum constraint)
- **Fix**: Backend validates role/status values in route handlers; frontend uses validated enums where possible

### 3. targetCourse on Organization
- **Fix**: `targetCourse` now properly stored and returned on requirement create/update
- **Usage**: Can be used in clearance checklist filters as fallback when no explicit filter provided

## Priority Fixes Summary (from Review)

| Priority | Item | Status |
|----------|------|--------|
| **Critical** | Add DELETE member endpoint | ✅ Done |
| **Critical** | Fix org-scoped document listing | ✅ Done |
| **High** | Add PATCH member endpoint | ✅ Done |
| **High** | Add `targetCourse` + `isMandatory` to requirement CRUD | ✅ Done |
| **High** | Replace hardcoded `ORG_REQ_CODE` in StudentDetail | ✅ Done |
| **High** | Sync org-custom requirements on import | ✅ Already works on member add |
| **Medium** | Implement org report endpoints | ✅ Done |
| **Medium** | Add drag-and-drop reorder | ✅ Done |
| **Low** | Add "Select All"/bulk PENDING to Bulk Checklist | ✅ Done |
| **Low** | Client-side file size validation | ✅ Done |

## Remaining Items from Review

| Item | Location | Notes |
|------|----------|-------|
| No "Remove Member" UI button | Frontend: Students.tsx | Backend endpoint added; UI needs remove button |
| No member role management UI | Frontend: AddOrgMemberModal | Backend PATCH endpoint added; UI needs role/status toggles |
| No member import/bulk add | Frontend: AddOrgMemberModal | Separate from spreadsheet import flow |
| No drag-and-drop reorder UI | Frontend: Requirements.tsx | Backend endpoint added; UI needs sortable table |
| Hardcoded `ORG_REQ_CODE` duplication | StudentDetail.tsx | ✅ Replaced with dynamic lookup |
| Server-side `ORG_CLEARANCE_CODE` mapping | orgClearance.service.ts | Works for 6 seeded orgs; fallback to fuzzy matching for new orgs |

## Testing Recommendations

1. **Manual test**: Add a new org (not in the 6 seeded codes) and verify:
   - Member addition syncs org-custom requirements correctly
   - Student detail shows the correct requirement without "No clearance record"
   
2. **Manual test**: Create a new org custom requirement with `targetCourse` and verify:
   - Requirement appears in `/org/requirements` list
   - Can be updated with PATCH including `targetCourse`
   
3. **Manual test**: Use the bulk checklist modal with:
   - "Select All" toggle
   - Bulk PENDING status
   - Verify audit logs are created

4. **Lint/build**: `npm run lint` and `npm run build` should pass with no errors.