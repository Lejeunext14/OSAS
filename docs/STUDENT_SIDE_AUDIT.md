# Student Side Audit — Bugs and Gaps
Audited: September 10, 2026

---

## Attendance Coverage (Resolved — Sep 10, 2026)

EventAttendance is event-type-agnostic. GET /students/:id/attendance returns all
attendance records for a student across MANDATORY, ORGANIZATION, and ADMINISTRATIVE
events. No schema change was needed.

A dedicated attendance import flow was added to the Calendar page:
- Backend: POST /api/v1/calendar/events/:id/attendance/import (multipart CSV/XLSX)
  Accepts columns: studentId (required), status, remarks.
  Org users are scoped to their own org's events.
  Upserts EventAttendance, returns { processed, skipped, errors }.
- Frontend: AttendanceImportModal (src/components/shared/AttendanceImportModal.tsx)
  Two-step UX: file picker with column hint -> result summary.
  Import Attendance button (Upload icon) added to each event in the Calendar sidebar,
  visible to Admin and Organization roles only.
- API client: api.calendar.importAttendance(eventId, file) added to api.ts.

Student calendar visibility (GET /calendar for students) still filters to
MANDATORY + ADMINISTRATIVE only. Org event visibility on the student calendar
is a separate open item (needs student-membership-scoped org event filtering).

---



### 1. Violations section is hardcoded mock data
`src/views/StudentDashboard.tsx` — the `violations` state is initialized with static fake data and never fetched from the API. The violations endpoint (`GET /violations?studentId=...`) exists and `StudentDetailResponse` already includes a `violations` array returned by `GET /students/:id`. The dashboard ignores it entirely. A student sees fake violations ("Late Submission", "Dress Code Violation") regardless of their actual record.

### 2. Payments section is entirely mock / non-functional
The `payments` state is hardcoded with SSG/PADC/SciMath entries. There is no payments table, no API endpoint, and no real data — but the UI presents it as real.

### 3. `overallClearance` is permanently PENDING due to mock payments
The `overallClearance` computation gates the CLEARED status on all payments being PAID. `payments[1]` is hardcoded as `NOT PAID`, so the CLEARED status is permanently blocked. The CLEARED banner and toast will never appear in production.

### 4. Banner "Download Clearance Slip" button has no onClick handler
The button inside the `Alert` banner (shown when `overallClearance === 'CLEARED'`) has no `onClick`. It does not call `api.students.downloadClearanceSlip`. The actual working download is only in the profile card below. One of these two buttons is dead.

### 5. Backend: `fileName` and `proofDocumentUrl` missing from `GET /students/:id` response
`server/src/routes/students.routes.ts` maps requirements in the response but does NOT include `fileName` or `proofDocumentUrl`. The frontend reads `r.fileName` to display "Proof: filename.pdf" and to determine whether to show "Replace Proof" vs "Submit Proof". The value will always be `null` even after a student uploads a document, so proof confirmation never appears.

Fix — add to the requirements map in the route:
```ts
fileName: r.fileName ?? null,
proofDocumentUrl: r.proofDocumentUrl ?? null,
```

### 6. Email address is fabricated from the student's name
Constructed as:
```ts
`${profile?.firstName?.toLowerCase()}.${profile?.lastName?.toLowerCase()}@omsc.edu.ph`
```
There is no `email` field in `UserProfile`. A student with a compound last name like "dela Cruz" produces an invalid email address with a space in the local part (`juan.dela cruz@omsc.edu.ph`).

### 7. Contact number is hardcoded
Always shows `0912 345 6789` for every student. No phone number field exists in `UserProfile`.

### 8. "Account Created" and "Academic Term" fields are hardcoded strings
`"2025-2026 1st Sem"` and `"August 15, 2024"` are static in the Official Information grid. `createdAt` is already returned by the backend in `StudentDetailResponse` but is unused. The active term should be fetched from the API (`GET /terms`).

---

## Missing Features / UX Gaps

### 9. Dead `/student/my-payments` sidebar logic
`src/components/Sidebar.tsx` contains `isPaymentsRoute`, `paymentsOpen`, `setPaymentsOpen`, and `ChevronDown` accordion logic all referencing `/student/my-payments`. That route is never registered in `App.tsx`. The code is dead and the `ChevronDown` import is unused as a result.

### 10. Duplicate "Clearance Analytics" entry in Admin sidebar
`Sidebar.tsx` has the `{ to: "/admin/analytics", label: "Clearance Analytics" }` nav item listed twice in the admin `navItems` array. One is a stale copy.

### 11. `Profile.tsx` and the `/profile` route are commented out
Both the import and the `<Route path="/profile">` are commented out in `App.tsx`. The profile page is inaccessible to all users. Either wire it up or delete `src/views/Profile.tsx`.

### 12. Student handbook PDF buttons have no download behavior
The four PDF buttons inside the rulebook `CustomModal` are plain `<button>` elements with no `onClick`. Clicking them does nothing.

### 13. Notifications are mock data for all users
The bell icon in `AuthLayout` renders `MOCK_NOTIFICATIONS` from `dataMocks.ts` for every role including students. There is no real notification system.

### 14. Search bar is non-functional
The search input in the layout header has no handler, returns no results, and has no routing. It is purely cosmetic.

### 15. `StudentProfileEditor` mounts but its trigger is commented out
The "Edit Profile Info" button that calls `setShowEditModal(true)` is commented out in `StudentDashboard.tsx`, yet the `<StudentProfileEditor>` component still mounts on every render. The modal can never be opened by the student.

---

## Files Involved

| File | Issue(s) |
|---|---|
| `src/views/StudentDashboard.tsx` | 1, 2, 3, 4, 6, 7, 8, 15 |
| `src/components/Sidebar.tsx` | 9, 10 |
| `src/App.tsx` | 11 |
| `src/views/Profile.tsx` | 11 |
| `src/layouts/authlayout.tsx` | 13, 14 |
| `server/src/routes/students.routes.ts` | 5 |

---

## Priority Order for Fixes

Critical (production-blocking):
- Issue 3 — mock payments permanently prevent CLEARED status
- Issue 4 — dead download button in the CLEARED banner
- Issue 5 — backend not returning fileName, breaks proof upload UX

High (data integrity / correctness):
- Issue 1 — violations showing fake data
- Issue 6 — invalid email construction

Cleanup (dead code / stale mocks):
- Issues 7, 8, 9, 10, 11, 12, 13, 14, 15
