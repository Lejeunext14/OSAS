# Implementation Plan: OMSCSync Admin Dashboard

> **SUPERSEDED — obsolete.** The sidebar admin dashboard, StudentManagement, OrgManagement, and settings views exist and are wired to the live API (backend roadmap Phase 5).

## Objective
Implement a professional, sidebar-driven Admin Dashboard using **Tailwind CSS** and **Flowbite**. The dashboard will reflect the "Supervisory" role of the Admin, focusing on Student and Organization management.

## Architectural Design
- **Layout:** Responsive sidebar for navigation, top navbar for user profile/logout, and a dynamic main content area.
- **Views:**
  1. **Dashboard Overview:** Key metrics (total students, active orgs).
  2. **Student Management:** Table view of students with "View/Edit/Flag" actions.
  3. **Organization Management:** Table view of organizations with "Approve/Suspend" actions.
  4. **Limited Settings:** View-only system settings (pre-Super Admin).
- **Navigation:** Client-side "routing" using `div` toggling or hash-based navigation for this MVP phase.

## Technical Specifications
- **Theme:** Deep Royal Blue (`#0A2351`) consistent with the login page.
- **Components:** 
  - Flowbite Sidebar and Navbar.
  - Flowbite Tables with search and filtering UI.
  - Flowbite Modals for detail views.

## Implementation Steps

### Phase 1: Layout & Navigation
- [ ] Create `admin.html` with the core sidebar and navbar layout.
- [ ] Implement a simple `router.js` to handle switching between "Dashboard", "Students", and "Organizations" sections.
- [ ] Add a "Security Gate" in `admin.js` that redirects non-admins back to `index.html`.

### Phase 2: Dashboard Overview
- [ ] Implement stats cards using Flowbite (Total Users, Org Growth, Pending Actions).
- [ ] Add a "Recent Activity" feed component.

### Phase 3: Management Modules
- [ ] **Student View:** Build a searchable data table populated from `USER_REGISTRY`.
- [ ] **Organization View:** Build a management table with status badges (Active, Pending, Suspended).
- [ ] **System Boundary:** Add a locked "Core Settings" tab with a "Super Admin Access Required" overlay.

## Verification & Testing
- [ ] Verify that a `Student` role user cannot access `admin.html` (redirect loop).
- [ ] Test the sidebar toggle on mobile viewports.
- [ ] Ensure all action buttons (Edit/Flag) trigger the expected (mocked) behavior.
