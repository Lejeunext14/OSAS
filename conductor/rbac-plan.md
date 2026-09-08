# OMSC Sync Login & Role-Based Access Control Plan

> **SUPERSEDED — obsolete.** Plans a mock `mock-auth.js`/`USER_REGISTRY`/`validateLogin` login (verifies `admin123`/`student123`). Replaced by the real JWT auth backend (`server/src/routes/auth.routes.ts`) + `ProtectedRoute`; seed accounts are `ADM555SUPV`, `903111222`, `ORG-PADC`, etc. (see `cred.txt`).

## Objective
Rebuild the OMSC Sync login page using **Tailwind CSS** and **Flowbite** components. Implement a mock authentication system that distinguishes between **Student**, **Organization**, and **Admin** roles, with specific permission constraints for the Admin role.

## Key Files & Context
- `index.html`: The primary entry point to be refactored with Tailwind/Flowbite.
- `src/mock-auth.js` (Optional/Inline): A JavaScript module to handle the logic.

## Implementation Steps

### Phase 1: Styling & Component Setup
- **CDN Integration:** Add Tailwind CSS and Flowbite CDN links to the `<head>`.
- **Primary Palette:** Define a custom theme using `Deep Royal Blue (#0A2351)` for primary buttons and text accents.
- **Form UI:** Use Flowbite's "Sign-in" component template, featuring a centered card, email/ID input, and password input.

### Phase 2: Mock Authentication Logic
- **Data Structure:** Create a `USER_REGISTRY` object:
  - `student_user`: role `student`
  - `org_user`: role `organization`
  - `admin_user`: role `admin`
- **Validation:** Implement a `validateLogin(id, pass)` function.
- **Redirection Simulator:** 
  - On `student` login: Alert "Welcome Student!".
  - On `organization` login: Alert "Welcome Organization!".
  - On `admin` login: Alert "Welcome Admin! Access: Students & Organizations. (System Core restricted)".

### Phase 3: Polish
- Add responsive Tailwind classes for mobile support.
- Ensure the password input is masked (`type="password"`).

## Verification & Testing
- [ ] Login as `admin123` -> Verify "Students/Orgs" access message.
- [ ] Login as `student123` -> Verify standard student greeting.
- [ ] Verify the UI color matches `#0A2351`.
- [ ] Test mobile layout responsiveness.
