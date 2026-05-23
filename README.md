# OMSC Sync

OMSC Sync is a professional management and synchronization hub designed for Occidental Mindoro State College. The platform facilitates seamless coordination, secure access control, and efficient communication channels between students, student organizations, and administrative supervisors.

## Features

- **Role-Based Access Control (RBAC)**: Secure access tailored to Students, Organizations, and Administrative staff.
- **Mock Authentication Engine**: Real-time mock session validation using local storage and simulated JSON Web Tokens (JWT).
- **Interactive Admin Dashboard**: A sidebar-driven supervisor portal featuring statistics cards and data tables to oversee student accounts and organization events.
- **Responsive Layout**: Designed with a deep royal blue and white theme optimized for seamless use across both desktop and mobile viewports.

## Tech Stack

- **Core**: Vanilla HTML5, Vanilla CSS3, and JavaScript (ES Modules).
- **Styling**: Tailwind CSS & Flowbite Components (delivered via optimized CDN resources).
- **Session Layer**: LocalStorage-backed state persistence for robust simulated auth.

## Project Structure

```text
OMSCSync/
│
├── index.html                  # Secure Login interface
├── admin.html                  # Administrative Dashboard
│
├── src/
│   ├── app.js                  # Main controller for the authentication flow
│   ├── admin.js                # View router and authorization controller for the Admin Dashboard
│   ├── authEngine.js           # Session handling, authentication logic, and RBAC utility
│   └── mockRegistry.js         # User registry representing mock database schema and permissions
│
├── conductor/                  # Implementation plans, roadmap documentation, and specs
│   ├── admin-dashboard-plan.md
│   └── rbac-plan.md
│
└── AGENTS.md                   # AI Agent coordination guidelines and developer workflows
```

## User Registry and Roles

The system is configured with pre-defined mock accounts representing different organizational roles:

| Account ID | Password | Role | Description |
| :--- | :--- | :--- | :--- |
| `ST903ABC123` | `password123` | Student | Access to personal sync data and user profile. |
| `ORG777SYNC` | `password456` | Organization | Management of group profile and specific events. |
| `ADM555SUPV` | `password789` | Admin | Supervisory dashboard access for student and org oversight. |

Permissions are mapped according to roles:
- **Student**: `read:events`, `write:profile`
- **Organization**: `read:events`, `write:own_events`, `read:org_analytics`
- **Admin**: `read:events`, `write:all_events`, `read:all_users`, `write:flag_user`

## Developer Workflow

### Task Management

This project uses the `td` CLI for developer task tracking. The primary task commands are:

- Check task list: `td list`
- Start working on a task: `td start <id>`
- Check active task status: `td status`
- Log task progress: `td log "<message>"`
- Submit task for review: `td review <id>`

## Getting Started

Since the application leverages a CDN-based architecture with modern native ES Modules:

1. Clone or open the project folder on your local system.
2. Launch a local web server (e.g., Live Server in VS Code, or python's `http.server`) to serve files correctly over `http://` protocols (required for JavaScript ES Module security constraints).
3. Access `index.html` in your web browser.
