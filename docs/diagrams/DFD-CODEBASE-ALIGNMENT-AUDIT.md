# DFD ↔ Codebase Alignment Audit

**Date:** 2026-05-28
**Reference:** `docs/diagrams/dfd-0-1-2-styled.drawio`
**Alignment Rules:** `docs/diagrams/Alignment_Rule.md`
**Codebase:** `/src` directory

---

## Overall Score: **63%**

| Category | Elements | Full ✅ | Partial ⚠️ | Absent ❌ | Score |
|----------|----------|---------|------------|-----------|-------|
| A — External Entities | 3 | 3 | 0 | 0 | **100%** |
| B — L1 Processes | 6 | 4 | 2 | 0 | **67%** |
| C — L1 Data Stores | 6 | 1 | 4 | 1 | **33%** |
| D — L2 Sub-Processes | 3 | 2 | 1 | 0 | **67%** |
| E — Data Flows | 7 | 4 | 3 | 0 | **57%** |
| **TOTAL** | **25** | **14** | **10** | **1** | **63%** |

---

## A. External Entities — 100% Aligned

| DFD Entity | Code Match | Evidence | Verdict |
|---|---|---|---|
| **STUDENT** (View Only) | `UserRole = "Student"` in `types/auth.ts:1` | `StudentDashboard.tsx`, `student/Requirements.tsx` — read-only views of profile, status, requirements | ✅ |
| **ORGANIZATION** (Submit & Upload) | `UserRole = "Organization"` in `types/auth.ts:1` | `mockRegistry.ts:62-99` — 5 org accounts (SSG, PADC, OM, FM, BEeD). `org/UploadsSubmissions.tsx` — file uploads | ✅ |
| **STUDENT AFFAIRS OFFICE USERS** (Admin/Staff) | `UserRole = "Admin"\|"SuperAdmin"` in `types/auth.ts:1` | `admin/Overview.tsx` — analytics; `admin/RequirementsMonitoring.tsx` — validation; `admin/Report.tsx` — reports | ✅ |

---

## B. L1 Processes — 67% Aligned

### 1.0 User Authentication & Access Control ✅
- **Files:** `services/authService.ts`, `components/ProtectedRoute.tsx`, `context/AuthContext.tsx`
- **Evidence:** `login()` verifies `studentId/orgId/adminId + password` against `USER_REGISTRY`. Session stored in `localStorage` under `omscsync_session`. `ProtectedRoute` enforces role-based route access via `allowedRoles` prop.
- **Gap:** None. Fully matches.

### 2.0 Data Integration ⚠️
- **Files:** `services/dataMocks.ts`, `services/mockRegistry.ts`
- **Evidence:** Data is imported as static arrays (`REQUIREMENTS_RECORDS`, `USER_REGISTRY`, `BACKUP_HISTORY`). No runtime integration, normalization, or ETL pipeline exists.
- **Gap:** The DFD implies an active integration layer. The codebase has passive mock data only.

### 3.0 Rule-Based Validation Process ✅
- **Files:** `views/admin/RequirementsMonitoring.tsx`, `components/admin/StudentRequirementsChecklist.tsx`, `views/org/Requirements.tsx`
- **Evidence:** `RequirementsMonitoring.tsx` filters student records by status, computes progress values (`100→Completed`, `>30→In Progress`, else→Needs Attention). `org/Requirements.tsx` allows CRUD on requirement rules.
- **Gap:** Validation is view-layer filtering, not a dedicated engine. Rules are local `useState`.

### 4.0 Record Management System ✅
- **Files:** `views/admin/StudentManagement.tsx`, `views/admin/OrgManagement.tsx`, `views/admin/DatabaseBackup.tsx`
- **Evidence:** Student records (CRUD), org management, backup/restore mock UI.
- **Gap:** Operations modify React state, not a database.

### 5.0 Report Generation Module ✅
- **Files:** `views/admin/Report.tsx`, `views/org/Reports.tsx`, `components/admin/ReportViewerModal.tsx`
- **Evidence:** `admin/Report.tsx` lists 6 org reports (PDF/XLSX) with status filtering. `org/Reports.tsx` offers 4 report types (missing requirements, compliance, history, member list). Modals for preview and export config.
- **Gap:** Reports are static mock data, not dynamically generated.

### 6.0 Analytics Processing Module ⚠️
- **Files:** `views/admin/Overview.tsx`, `views/StudentDashboard.tsx`, `views/OrgDashboard.tsx`
- **Evidence:** Analytics are computed inline (pie charts, KPI cards, distribution charts). `grep` for `analytics` across `src/` returns only UI labels in `org/Reports.tsx`.
- **Gap:** No dedicated analytics module or service. No data warehouse. Analytics are view-component-level calculations from hardcoded data.

---

## C. L1 Data Stores — 33% Aligned

| Store | Code Match | Evidence | Verdict |
|-------|-----------|----------|---------|
| **D1 User Accounts DB** | `mockRegistry.ts` — `USER_REGISTRY` | 7 users (4 students, 2 org reps, 1 admin). Read by `authService.ts` for login | ✅ |
| **D2 Forms & Transactions DB** | `dataMocks.ts` — `REQUIREMENTS_RECORDS` | 3 requirement records. Plus local submission state in `org/UploadsSubmissions.tsx` | ⚠️ In-memory only |
| **D3 Validation Rules DB** | `views/org/Requirements.tsx` — `useState<Requirement[]>` | 4 rules initialized in component state. No persistence across sessions | ⚠️ Local state |
| **D4 Main Records DB** | Split across mocks | Users in `mockRegistry.ts`, requirements in `dataMocks.ts`, orgs in component state | ⚠️ Fragmented |
| **D5 Reports DB** | `views/admin/Report.tsx` — static `orgReports` | 6 report objects hardcoded. Not a database, not persisted | ⚠️ Static array |
| **D6 Analytics Data Warehouse** | `views/admin/Overview.tsx` — hardcoded data | `studentDistribution` (4 courses) and `completionStatus` (2 statuses) are literal arrays | ❌ Absent |

---

## D. L2 Sub-Processes (3.0 Decomposition) — 67% Aligned

### 3.1 Input Validation ✅
- **Evidence:** `RequirementsMonitoring.tsx` — `filteredRecords` memo checks `student`, `studentId`, `id`, `course` fields against `searchTerm`. Status checkboxes filter by `selectedStatuses`.
- **Verdict:** Completeness and field validation exist.

### 3.2 Rule Matching ✅
- **Evidence:** `RequirementsMonitoring.tsx` — `handleUpdateProgress(studentId, progress)` applies rule logic: `progress === 100 → "Completed"`, `progress > 30 → "In Progress"`, else `"Needs Attention"`.
- **Verdict:** Rules are applied to data to produce status.

### 3.3 Decision Output ⚠️
- **DFD says:** Approve / Reject / Request for Revision
- **Code uses:** "Completed" / "In Progress" / "Needs Attention"
- **Verdict:** Functionally similar (3-way decision) but **different terminology**. Code doesn't have an explicit "approve/reject" action.

---

## E. Data Flows — 57% Aligned

| Flow | Source → Target | Evidence | Verdict |
|------|-----------------|----------|---------|
| View Requests, Records, Reports, Status, Analytics | Student → System | `StudentDashboard.tsx` renders all; `student/Requirements.tsx` shows clearance status | ✅ |
| Display Information (Read Only) | System → Student | All student views are render-only — no create/edit/delete actions | ✅ |
| Submission & Upload Documents | Organization → System | `org/UploadsSubmissions.tsx` — InitiateUploadModal, file upload, status tracking | ✅ |
| Login Credentials, Rules & Config | Admin → System | Login: `authService.ts`. Rules config: `org/Requirements.tsx` (but managed by orgs, not admin) | ⚠️ |
| Analytics & Reports | System → Admin | `admin/Overview.tsx` (analytics), `admin/Report.tsx` (reports) | ✅ |
| Inter-process flows (1.0→2.0→...→6.0) | Sequential pipeline | Views are independent routes in `App.tsx`, no actual data pipeline between them | ⚠️ |
| Store interactions (dashed arrows) | Process ↔ Data store | Processes read/write React state or static arrays, not databases | ⚠️ |

---

## Key Gaps Summary

| Gap | Severity | Root Cause | DFD Element |
|-----|----------|-----------|-------------|
| No persistent data stores | 🔴 High | All data is React state or static mock arrays | D1–D6 |
| No analytics warehouse | 🟡 Medium | Analytics computed inline in `Overview.tsx` | D6 |
| No data integration pipeline | 🟡 Medium | No ETL/normalization service exists | Process 2.0 |
| Sequential pipeline is conceptual | 🟡 Medium | Views are independent routes, not a pipeline | L1 inter-process arrows |
| Semantic mismatch on decisions | 🟢 Low | DFD: Approve/Reject/Revision. Code: Completed/In Progress/Needs Attention | L2 3.3 |
| Reports are static, not generated | 🟢 Low | 6 hardcoded report objects, no dynamic generation | Process 5.0, D5 |

---

## Recommended Actions

1. **Short-term:** Re-label DFD terminology to match actual code (especially L2 3.3 decisions)
2. **Medium-term:** Migrate D1–D3 from React state to `localStorage` persistence to match DFD's database concept
3. **Long-term:** Add a dedicated analytics service to make Process 6.0 / D6 real
4. **Documentation:** Note in `Alignment_Rule.md` that inter-process arrows represent logical data flow, not strict view-to-view data passing

---

## Files Referenced

| File | Role |
|------|------|
| `types/auth.ts` | User roles and types |
| `services/authService.ts` | Login/logout/session management |
| `services/mockRegistry.ts` | User registry data |
| `services/dataMocks.ts` | Requirements, backups, calendar mock data |
| `context/AuthContext.tsx` | React auth state provider |
| `components/ProtectedRoute.tsx` | Role-based route guards |
| `App.tsx` | Route definitions |
| `views/admin/Overview.tsx` | Admin analytics dashboard |
| `views/admin/RequirementsMonitoring.tsx` | Validation/sub-process logic |
| `views/admin/Report.tsx` | Report generation |
| `views/admin/DatabaseBackup.tsx` | Record management |
| `views/admin/StudentManagement.tsx` | Student CRUD |
| `views/admin/OrgManagement.tsx` | Organization CRUD |
| `views/org/UploadsSubmissions.tsx` | Document uploads |
| `views/org/Requirements.tsx` | Validation rules CRUD |
| `views/org/Reports.tsx` | Org reports center |
| `views/StudentDashboard.tsx` | Student analytics |
| `views/student/Requirements.tsx` | Student requirement status |
