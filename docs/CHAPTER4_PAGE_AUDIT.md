# Chapter IV Page Audit — Figures vs. Current System

**Date:** 2026-12-08
**Paper:** JCJ_Alispustain (system renamed OMSCsync → OSAS in the paper on 2026-12-08), Chapter IV *Results and Discussion*, Figures 9–41
**Code baseline:** `Lejeunext14/OSAS` @ `d3c4a56` (copy of `mjrd03/OSAS`)
**Method:** each figure was matched to its route in `src/App.tsx` and its view/component, and the
figure's description was compared with the labels and behaviour in the code. The login page was
also captured live with Playwright (`e2e/screens/chapter4.spec.ts`). The rest of the pages need
the API and a seeded database, so run the capture script locally to finish the visual check.

## 1. Existing figures

| Fig. | Screen | Route / component | Finding | Action |
|---|---|---|---|---|
| 9 | Login | `/login` | **No image in the paper** (caption only). Current page is branded *OSAS — OMSU Student Affairs and Services* and offers *Apply / Register as Student* instead of "contact the administrator". | Insert `fig-09-login.png`; update text |
| 10 | Admin dashboard | `/admin` → `admin/Overview.tsx` | **Changed.** Now has a *Semester scope* selector (current / selected / all semesters) and *Not cleared*, *Partially cleared*, *Semester ID Validation* cards. | Recapture |
| 11 | Student directory | `/admin/students` | Exists. | Recapture to compare |
| 12 | Organization directory | `/admin/organizations` | Exists; deactivated orgs now go to an archive with a 30-day purge and *Restore*. | Recapture |
| 13 | Organization Archive / Report | `/admin/report` | **Changed.** Page now has three tabs: *Masterlist*, *Organization Archive*, *User Activity Logs*. Figure shows only the archive. | Recapture + add new figures (§2) |
| 14 | Data Integration | `/admin/data-integration` | **No image in the paper** (caption only). Page now has a validation preview (*Valid Records*, *To Be Updated*, *File Duplicates*), term selection, and *Download Template*. | Insert `fig-14-admin-data-integration.png` |
| 15 | Database backup | `/admin/database-backup` | Exists. | Recapture to compare |
| 16 | Campus calendar | `/admin/calendar` | Exists; events are color-coded by proximity. | Recapture to compare |
| 17 | Analytics | `/admin/analytics` | **Changed.** The "automatch score" card no longer exists; page now has semester scope, breakdown by program / year level / organization, and decision support (violations, Good Moral, verification turnaround). | Recapture |
| 18 | Requirements | `/admin/requirements` | Exists; requirements now have a *scope* (All students / Course / Org members). | Recapture to compare |
| 19 | Settings – System Management | `/admin/settings` | Exists; also has staff management and CSP violation panels. | Recapture to compare |
| 20–21 | Add Student wizard | `ManualEnrollmentWizard.tsx` | Exists. | Recapture step 1 (step 2 manually) |
| 22 | System Status window | — | **Removed.** No component renders this window any more. | Remove figure and renumber |
| 23 | Student Handbook window | `admin/Overview.tsx` (*Handbook*) | Exists. | Recapture to compare |
| 24 | Student profile viewer | `/admin/students/:id` | **Changed.** Now also shows *Office Holds* and semester enrollment. | Recapture |
| 25 | Good Moral evaluation summary | `StudentDetail.tsx` | Exists. | Recapture to compare |
| 26 | Student profile – editing | `StudentDetail.tsx` (*Update Records*) | Exists. | Recapture to compare |
| 27–28 | Register New Group | `AddOrganizationWizard.tsx` | Exists. | Recapture step 1 (step 2 manually) |
| 29 | Organization profile window | `OrgProfileEditor.tsx` | Deactivate → archive + 30-day purge (text already updated in the revised chapter). | Recapture if the dialog looks different |
| 30 | Org dashboard | `/org` | Now has a *Semester scope* selector; *Total Members* reads "Students in [term]". | Recapture |
| 31 | Org students | `/org/students` | Filters now work as exclusive stages (Complete / For Review / Missing Requirements). | Recapture to compare |
| 32 | Add member modal | `AddOrgMemberModal.tsx` | Exists. | Recapture to compare |
| 33 | Org requirements | `/org/requirements` | Orgs can create only member-scoped requirements. | Recapture to compare |
| 34 | New requirement modal | `AddRequirementModal.tsx` | Exists. | Recapture to compare |
| 35 | Org uploads | `/org/uploads` | Now has an upload-calendar semester scope. | Recapture |
| 36 | Org reports | `/org/report` | Exists (*Institutional Sync* panel still present). | Recapture to compare |
| 37 | Upload document modal | `InitiateUploadModal.tsx` | Exists (10 MB, routing destination). | Recapture to compare |
| 38 | Org calendar | `/org/calendar` | Exists. | Recapture to compare |
| 39 | Schedule event modal | `admin/Calendar.tsx` | Exists. | Recapture to compare |
| 40 | Org settings | `/settings` | Exists. | Recapture to compare |
| 41 | Org profile | `/profile` | Exists. | Recapture to compare |

## 2. Pages in the system with no figure

| Portal | Screen | Route / component | Capture file |
|---|---|---|---|
| Login | Forgot password dialog | `ForgotPasswordModal.tsx` | `new-login-forgot-password.png` |
| Login | Student self-registration | `StudentSelfRegistrationModal.tsx` | `new-login-create-account.png` |
| Admin | **Office Holds** (Cross-Office Accountability) | `/admin/offices` → `OfficeHolds.tsx` | `new-admin-office-holds.png` |
| Admin | Place Office Hold dialog | `OfficeHoldModal.tsx` | `new-admin-place-office-hold.png` |
| Admin | Report → Masterlist | `/admin/report` | `new-admin-report-masterlist.png` |
| Admin | Report → User Activity Logs | `/admin/report` | `new-admin-report-user-activity-logs.png` |
| Admin | Semester ID validation | `VerifyStudentIdModal.tsx` | `new-admin-semester-id-validation.png` |
| Admin | Notifications | `/notifications` | `new-admin-notifications.png` |
| Organization | Member detail | `/org/students/:id` | `new-org-member-detail.png` |
| Organization | Log Violation dialog | `LogViolationModal.tsx` | `new-org-log-violation.png` |
| **Student** | Dashboard (Campus-Wide and Organization-Level Clearance) | `/student` | `new-student-dashboard.png` |
| Student | Submit Proof dialog | `StudentDashboard.tsx` | `new-student-submit-proof.png` |
| Student | Calendar | `/student/calendar` | `new-student-calendar.png` |
| Student | Profile / Settings / Notifications | `/profile`, `/settings`, `/notifications` | `new-student-*.png` |
| **Office** | Office dashboard (Active Holds, Students Blocked, Resolve / Waive) | `/office` → `OfficeDashboard.tsx` | `new-office-dashboard.png` |

The whole **Student portal** and the whole **Office portal** have no figures, even though both are
described in Chapter III's operational procedures.

## 3. How to capture the screens

Local run with demo data (needs PostgreSQL on `localhost:5432`, user/password `postgres`):

```bash
copy .env.e2e.example .env.e2e        # Windows (use cp on macOS/Linux)
npx playwright install chrome          # once, if Chrome is not installed
npm run db:push:e2e
npm run db:seed:e2e
npm run screens
```

Against a deployed site instead (no local servers are started):

```bash
set SCREENS_BASE_URL=https://omsc-sync.vercel.app
set SCREENS_ADMIN_ID=...    & set SCREENS_ADMIN_PASSWORD=...
set SCREENS_ORG_ID=...      & set SCREENS_ORG_PASSWORD=...
set SCREENS_STUDENT_ID=...  & set SCREENS_STUDENT_PASSWORD=...
npm run screens
```

Use test accounts only: screenshots in the paper must not show real student data.

The seed has no office account. To capture the Office portal, create one under **Admin → Offices**
and set `SCREENS_OFFICE_ID` / `SCREENS_OFFICE_PASSWORD`.

Output goes to `screenshots/chapter4/` (git-ignored). `_report.md` lists every shot as
*captured*, *failed* (with the reason, e.g. a renamed button), or *skipped*.
