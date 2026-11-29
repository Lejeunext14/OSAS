# OMSC Sync Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert OMSC Sync from Vanilla JS/CDN to a modern React 19 + TypeScript + Vite 7 + Tailwind CSS v4 application.

**Architecture:** 
- **Single Page Application (SPA)** with client-side routing.
- **Context-based Auth:** Centralized authentication state.
- **Component-driven UI:** Modularizing the dashboard layouts (Sidebar, Navbar, Tables).
- **Service Layer:** Porting mock logic to typed services.

**Tech Stack:**
- React 19
- TypeScript 6.0+
- Vite 7
- Tailwind CSS v4 (with `@tailwindcss/vite`)
- Flowbite React
- Lucide React (Icons)
- React Router DOM v7

---

### Task 1: Project Scaffolding & Tailwind v4 Setup

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `src/index.css`
- Create: `src/main.tsx`
- Create: `index.html`

- [ ] **Step 1: Initialize Vite Project**
Run: `npm create vite@latest . -- --template react-ts` (Overwrite existing if needed, or clear non-source files first).

- [ ] **Step 2: Install 2026 Core Dependencies**
Run: `npm install tailwindcss @tailwindcss/vite flowbite-react lucide-react react-router-dom`

- [ ] **Step 3: Configure Vite for Tailwind v4**
Modify `vite.config.ts`:
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

- [ ] **Step 4: Initialize Tailwind v4 CSS**
Replace `src/index.css`:
```css
@import "tailwindcss";

@theme {
  --color-primary-50: #eff6ff;
  --color-primary-100: #dbeafe;
  --color-primary-200: #bfdbfe;
  --color-primary-300: #93c5fd;
  --color-primary-400: #60a5fa;
  --color-primary-500: #3b82f6;
  --color-primary-600: #2563eb;
  --color-primary-700: #1d4ed8;
  --color-primary-800: #1e40af;
  --color-primary-900: #4169E1;
  --color-primary-950: #2b4bb1;
}

@layer base {
  body {
    @apply bg-gray-50 text-gray-900 antialiased;
    font-family: 'Inter', system-ui, sans-serif;
  }
}
```

---

### Task 2: Port Auth Service & User Registry

**Files:**
- Create: `src/types/auth.ts`
- Create: `src/services/authService.ts`
- Create: `src/services/mockRegistry.ts`

- [ ] **Step 1: Define TypeScript Interfaces**
Create `src/types/auth.ts` based on JSDoc in `src/services/authService.js`.

- [ ] **Step 2: Migrate Registry Data**
Port `window.USER_REGISTRY` to a typed constant in `src/services/mockRegistry.ts`.

- [ ] **Step 3: Implement AuthService Class**
Rewrite `AuthEngine` as a singleton class in `src/services/authService.ts` with full type safety.

---

### Task 3: Auth Context & Guarded Routing

**Files:**
- Create: `src/context/AuthContext.tsx`
- Create: `src/components/ProtectedRoute.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create AuthProvider**
Implement `useAuth` hook and `AuthProvider` component to manage `currentUser` state.

- [ ] **Step 2: Implement ProtectedRoute**
Create a wrapper that checks roles and redirects to `/login` if unauthenticated.

- [ ] **Step 3: Configure Router**
Set up `BrowserRouter` in `src/App.tsx` with routes for `/login`, `/admin/*`, `/student/*`, and `/org/*`.

---

### Task 4: Layout & Shared Components

**Files:**
- Create: `src/layouts/DashboardLayout.tsx`
- Create: `src/components/Navbar.tsx`
- Create: `src/components/Sidebar.tsx`

- [ ] **Step 1: Port Navbar to React**
Use `flowbite-react` `Navbar` component. Map existing logic for user dropdown and logo.

- [ ] **Step 2: Port Sidebar to React**
Use `flowbite-react` `Sidebar`. Implement `data-view` logic using `NavLink` from `react-router-dom`.

- [ ] **Step 3: Assemble DashboardLayout**
Create a responsive shell with `Sidebar` and `Navbar` containing an `<Outlet />`.

---

### Task 5: View Migration (Admin Dashboard)

**Files:**
- Create: `src/views/admin/Overview.tsx`
- Create: `src/views/admin/StudentManagement.tsx`
- Create: `src/views/admin/OrgManagement.tsx`

- [ ] **Step 1: Port Overview Statistics**
Create the cards grid with 2026 design standards.

- [ ] **Step 2: Port Student Table**
Use `flowbite-react` `Table`. Implement search and filter logic using `useState` and `useMemo`.

- [ ] **Step 3: Port Org Table**
Implement the organization listing with management actions.

---

### Task 6: Cleanup & Final Validation

- [ ] **Step 1: Remove Legacy Files**
Delete `.html` files in root, `src/*.js` files once fully ported.

- [ ] **Step 2: Run Lint & Type Check**
Run `npm run lint` and `npx tsc` to verify zero errors.

- [ ] **Step 3: Verify Build**
Run `npm run build` to ensure the Vite 7 production bundle generates correctly.
