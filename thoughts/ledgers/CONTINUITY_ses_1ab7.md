---
session: ses_1ab7
updated: 2026-05-23T11:36:40.145Z
---



I'll create the requested summary and then continue the diagnosis. I need to ensure the proper compression rules are satisfied given the max context warning, but I'll follow the user's requested format.

# Session Summary

## Goal
Diagnose and fix the infinite redirect loop causing the login page to repeatedly reload itself without user interaction.

## Constraints & Preferences
- The page reloads automatically in a loop without any clicks
- The app uses React Router v6 with AuthProvider pattern and ProtectedRoute components
- Auth state is persisted via localStorage (`omscsync_session` key)

## Progress
### Done
- [x] Confirmed 2 `<a href="#">` links exist (Forgot password?, Sign up) — NOT the cause since reload is automatic
- [x] Confirmed `e.preventDefault()` is present in `handleSubmit` — form submission not the cause
- [x] Confirmed auto-redirect `useEffect` exists in Login.tsx (line 14-23) — redirects logged-in users away from /login
- [x] Mapped the routing structure: `App.tsx` wraps `ProtectedRoute > DashboardLayout > role-specific routes`
- [x] Read auth flow: `AuthContext.tsx` → `authService.ts` → `mockRegistry.ts` → localStorage session

### In Progress
- [ ] Tracing the exact redirect loop: `/login` → Login's `useEffect` detects user → navigates to role dashboard → ?? redirects back to `/login`

### Blocked
- (none)

## Key Decisions
- **`useEffect` redirect on mount**: Login.tsx line 14-23 redirects any user with a persisted session away from `/login` to their role-specific dashboard (Admin → `/admin`, Student → `/student`, Organization → `/org`)

## Next Steps
1. Check if the outer `<ProtectedRoute />` (line 26, no `allowedRoles`) is redirecting back to `/login` despite a valid session
2. Examine timing: whether ProtectedRoute sees `user = null` briefly during render cycles before AuthContext finishes loading
3. Verify the hard navigation issue — Navbar uses `<DropdownItem href="/admin">` causing full page reloads on protected route nav (from earlier exploration report)
4. Fix the redirect loop — likely adding `isLoading` guard in Login.tsx's `useEffect`, or checking ProtectedRoute's redirect logic

## Critical Context
- **3 mock users**: `ST903ABC123` (Student), `ORG777SYNC` (Organization), `ADM555SUPV` (Admin) — all with password-based auth
- **AuthContext init**: `useEffect` on mount calls `authService.getCurrentUser()` (reads localStorage), sets user + sets isLoading=false
- **ProtectedRoute flow**: (1) if isLoading→spinner, (2) if !user→redirect to /login, (3) if wrong role→redirect to user's dashboard, (4) else→render Outlet
- **Routing structure**: `/login` is UNPROTECTED at top level; all other routes inside `<ProtectedRoute />` + `<DashboardLayout />` with role checks
- **Login.tsx redirect `useEffect`**: Fires when `user` becomes non-null, uses `navigate(targets[user.role], { replace: true })`
- **Potential loop**: If ProtectedRoute redirects back to /login BEFORE user is fully loaded from AuthContext, the Login useEffect would redirect back to dashboard → loop

## File Operations
### Read
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/App.tsx`
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/components/ProtectedRoute.tsx`
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/context/AuthContext.tsx`
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/services/authService.ts`
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/services/mockRegistry.ts`
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/views/Login.tsx`

### Modified
- `/home/moon/Documents/DevLogs/Projects/OMSCSync/src/views/Login.tsx` (full redesign to split-screen layout, no routing changes made)

---

Now continuing the diagnosis. The most likely cause of the infinite redirect loop is a **timing issue** between Login's `useEffect` redirect and ProtectedRoute's redirect. Let me check if there's a race when ProtectedRoute sees `isLoading` vs `user` state:

<｜｜DSML｜｜tool_calls>
<｜｜DSML｜｜invoke name="bash">
<｜｜DSML｜｜parameter name="command" string="true">grep -n 'isLoading\|user\|null' /home/moon/Documents/DevLogs/Projects/OMSCSync/src/components/ProtectedRoute.tsx</｜｜DSML｜｜parameter>
<｜｜DSML｜｜parameter name="description" string="true">Check ProtectedRoute guard conditions</｜｜DSML｜｜parameter>
</｜｜DSML｜｜invoke>
</｜｜DSML｜｜tool_calls>
