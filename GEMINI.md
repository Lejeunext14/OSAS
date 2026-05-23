# OMSC Sync — Gemini Instructional Context

## 🌌 Project Overview
**OMSC Sync** is a professional management and synchronization hub for **Occidental Mindoro State College**. The platform facilitates coordination between students, organizations, and administrative supervisors.

### 🛠️ Tech Stack
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) & [Flowbite](https://flowbite.com/) (delivered via CDN).
- **Core Logic:** Vanilla JavaScript (ES Modules).
- **Architecture:** Modular implementation with a separation of concerns between authentication logic, data registry, and UI controllers.
- **Identity:** Alphanumeric **Account Identifiers** (e.g., `ST123456`, `ADM789XYZ`).

---

## 🏛️ System Architecture

### 1. Authentication & Security
- **Mock Auth Engine (`src/authEngine.js`):** A centralized singleton managing sessions, JWT simulations, and RBAC checks.
- **Mock Registry (`src/mockRegistry.js`):** The source of truth for user data and hierarchical permissions.
- **Security Gates:** Page-level guards in `src/admin.js` prevent unauthorized access to administrative routes.

### 2. Role-Based Access Control (RBAC)
| Role | Description |
| :--- | :--- |
| **Student** | Access to personal sync data and dashboard. |
| **Organization** | Management of group profiles and events. |
| **Admin** | Supervisory role; manages Students and Orgs. Restricted from System Core. |
| **SuperAdmin** | (Future) Full root access, system settings, and database control. |

---

## 📂 Directory Structure
- `index.html`: Entry point & Login interface.
- `admin.html`: Administrative Dashboard with collapsible sidebar.
- `src/`:
    - `app.js`: Main UI controller for the login flow.
    - `admin.js`: UI controller for the Admin Dashboard and view routing.
    - `authEngine.js`: Session and permission logic.
    - `mockRegistry.js`: Mock database of users and roles.
- `conductor/`: Implementation plans, architecture diagrams, and task-specific specifications.
- `.swarm/`, `.opencode/`, `.omg/`: Internal metadata and AI agent workflow state.

---

## 🚀 Development Workflow

### 📋 Task Management
- **MANDATORY:** Use `td` for tracking progress.
- Run `td usage --new-session` at the start of a conversation to sync with the project's current mission.

### 🛠️ Building & Running
Since the project currently uses CDN-based assets and Vanilla JS:
- **Running:** Simply open `index.html` in a modern web browser.
- **Deployment:** Standard static file hosting.
- **Future Build Step:** A transition to Vite/npm is planned for production scaling.

### ⚖️ Conventions & Standards
- **Naming:** `camelCase` for JavaScript variables/functions; `kebab-case` for file names and CSS classes.
- **Styling:** Prefer Tailwind utility classes over custom CSS. Use Flowbite components for high-fidelity UI elements.
- **Surgical Logic:** Maintain the modular structure of `src/`. Avoid placing heavy logic directly in HTML script tags.
- **Design Palette:**
    - **Primary:** Deep Royal Blue (`#0A2351`).
    - **Background:** Slate/Gray backgrounds (`bg-gray-50`) for dashboards.

---

## 🔮 Roadmap
- [ ] Two-Factor Authentication (2FA) implementation.
- [ ] Full Student Dashboard development.
- [ ] Organization Event Syncing engine.
- [ ] SuperAdmin System Core module.
