# OMSCSync Data Flow Diagrams — Creation & Explanation Guide

**File:** `docs/diagrams/dfd-0-1-2.drawio`
**App:** [draw.io](https://app.diagrams.net) (File → Open → pick the .drawio file)
**Format:** 3-page draw.io diagram with tabs at the bottom

---

## 1. What is a Data Flow Diagram (DFD)?

A DFD visualizes **how data moves through a system**: where it comes from, what processes transform it, where it is stored, and where it goes. It has four basic symbols:

| Symbol | Shape | Meaning |
|--------|-------|---------|
| **External Entity** | Rectangle | A person or system outside our system that sends/receives data |
| **Process** | Circle / Ellipse | A transformation — data goes in, gets changed, comes out |
| **Data Store** | Open rectangle (Couch-ear) | Data at rest — a file, database, or registry |
| **Data Flow** | Arrow with label | The data itself moving between elements |

Our diagrams use three levels of detail:

- **L0 (Context):** One big process box. Shows the whole system as a black box.
- **L1 (Decomposition):** The black box is broken into 5 sub-processes. Data stores appear.
- **L2 (Flow Matrix):** A table cataloging every distinct data flow with source → transform → destination.

---

## 2. How the Diagrams Were Built

### Step 1 — Codebase Analysis

Every element in the DFD was traced to actual source code. Here is the exact mapping:

#### External Entities → Code

| DFD Entity | Source File | Evidence |
|------------|-------------|----------|
| **Student** | `types/auth.ts` | `UserRole = "Student"`, login uses `studentId` |
| **Organization Personnel** | `mockRegistry.ts` | 5 org accounts: SSG, PADC, OM, FM, BEeD |
| **Admin / SuperAdmin** | `App.tsx` | Routes under `<ProtectedRoute allowedRoles={["Admin"]}>` |
| **External Data Sources** | `dataMocks.ts` | Mock data representing CSV/XLSX imports |

#### Processes → Routes

| DFD Process | Code Routes / Files | What It Does |
|-------------|--------------------|--------------|
| **1.0 — Data Ingestion & Normalization** | `dataMocks.ts`, `mockRegistry.ts` | Seeds student profiles, org data, requirement records |
| **2.0 — Authentication & RBAC** | `authService.ts`, `ProtectedRoute.tsx`, `AuthContext` | Logs in via mock registry, enforces role-based access |
| **3.0 — Rule-Based Validation Engine** | `RequirementsMonitoring.tsx`, `OrgRequirements.tsx`, `StudentRequirements.tsx` | Checks student requirements against org rules |
| **4.0 — Operational Analytics & Visualization** | `Overview.tsx`, `StudentDashboard.tsx`, `OrgDashboard.tsx` | Computes KPIs, progress bars, activity feeds |
| **5.0 — Reporting & Document Generation** | `Report.tsx`, `OrgReports.tsx` | Generates PDF/CSV clearance documents and reports |

#### Data Stores → Data

| DFD Store | Code Evidence | Contents |
|-----------|---------------|----------|
| **D1 — Unified Student Registry** | `mockRegistry.ts: USER_REGISTRY` | 4 students with IDs, courses, orgs, campuses |
| **D2 — Requirements Tracking Store** | `dataMocks.ts: REQUIREMENTS_RECORDS` | Per-student requirement state (Completed / In Progress / Needs Attention) |
| **D3 — Organizational Ledger** | `mockRegistry.ts` (orgs), `OrgManagement.tsx` | Dues, memberships, affiliations (SSG, PADC, OM, FM, BEeD) |
| **D4 — Immutable Activity Logs** | `dataMocks.ts: BACKUP_HISTORY`, `DatabaseBackup.tsx` | Timestamped backup records with checksums |

#### Color-Coding Convention

| Color | Purpose | Direction |
|-------|---------|-----------|
| Orange (#E65100) | Input flows | Data entering a process |
| Green (#2E7D32) | Output flows | Data leaving a process to a user |
| Purple (#4A148C) | Store flows | Solid = write, Dashed = read |
| Red (#C62828) | Audit flows | Always dashed, always to D4 |

---

## 3. Page-by-Page Breakdown

### Page 1: L0 — Context Diagram (The Big Picture)

**Goal:** Show the entire system as a single process and identify all external parties that exchange data with it.

**Layout:**
```
  [Student]          [Admin / SuperAdmin]
       \                  /
        \                /
    (Clearance & Requirements
        Processing System)
        /                \
       /                  \
  [Org Personnel]    [External Data Sources]
```

**Elements:**
- **System boundary** — A dashed rounded rectangle labeled "Student Clearance & Requirements System". Everything inside is our system.
- **One central ellipse** — Represents the entire system as a black box.
- **4 external entities** around it:
  - **Student** (left-top) — sends School ID/Password, receives Clearance Status
  - **Organization Personnel** (left-bottom) — sends Student Rosters/Dues
  - **Admin / SuperAdmin** (right-top) — sends Validation Rules/Config, receives Analytics/Reports
  - **External Data Sources** (right-bottom) — sends Legacy Records (CSV/XLSX)

**Why this layout?**
- Left side = data providers (input-heavy)
- Right side = data consumers (output-heavy)
- Entities at top = human actors, ones at bottom = non-human systems

**Fixes applied from legacy diagrams:**
- Canvas widened from 1169px to 1400px to prevent element clipping
- "SAS Admin" label changed to "Admin / SuperAdmin" to match `auth.ts: UserRole`
- Re-centered system boundary and central process for visual balance

---

### Page 2: L1 — Functional Decomposition (The Inner Workings)

**Goal:** Open the black box and show the 5 sub-processes, 4 data stores, and how data flows between them.

**Row Layout (top to bottom):**

```
  Row 1: [External Entities] — who sends data in
  Row 2: [Processes 1.0–5.0] — what transforms data
  Row 3: [Data Stores D1–D4] — where data lives at rest
  Row 4: [Output Actors] — who receives results
```

**The 5 Processes:**

| # | Name | What it maps to in code |
|---|------|------------------------|
| 1.0 | **Data Ingestion & Normalization** | `mockRegistry.ts` / `dataMocks.ts` — parses seed data into structured records |
| 2.0 | **Authentication & Access Control (RBAC)** | `authService.ts` + `ProtectedRoute.tsx` — validates credentials, assigns role-based permissions |
| 3.0 | **Rule-Based Validation Engine** | `RequirementsMonitoring.tsx` — the core hub: reads student profiles, applies org rules, updates requirement states |
| 4.0 | **Operational Analytics & Visualization** | `Overview.tsx` — aggregates requirement statuses, computes KPI metrics, renders charts |
| 5.0 | **Reporting & Document Generation Service** | `Report.tsx`, `OrgReports.tsx` — generates PDF clearance slips and CSV exports |

**Why ellipses instead of rounded rectangles?**
Standard DFD notation (Yourdon/DeMarco) uses circles/ellipses for processes. The legacy diagrams used rounded rectangles (Gane-Sarson style). We chose ellipses for broader compatibility with DFD literature and textbook standards.

**Inter-process flows (new in this version):**
One major gap in the legacy diagrams was the absence of serial data flow between processes:
- `1.0 → 2.0` — Normalized Student Data feeds into authentication
- `2.0 → 3.0` — Authenticated Session/Profile is passed to the rule engine
- `3.0 → 4.0` — Computed Validation Status is fed to analytics
- `3.0 → 5.0` — Clearance Results are sent to reporting

This creates a data pipeline: **Ingest → Auth → Validate → Analyze → Report**

**Data Store connections:**
- D1 (Student Registry) is written by 1.0, read by 2.0 and 3.0
- D2 (Requirements Store) is written by 3.0, read by 4.0 and 5.0
- D3 (Org Ledger) is written by 3.0
- D4 (Activity Logs) is appended-to by all 5 processes (separate audit arrows for each)

**Why separate audit arrows per process instead of one combined arrow?**
The legacy diagram merged all audit flows into a single dashed arrow. We split them so each process's logging responsibility is explicit — important for audit compliance tracing.

---

### Page 3: L2 — Detailed Data Flow Matrix (The Complete Catalog)

**Goal:** A structured table listing every atomic data flow in the system, with 5 columns:

| Data Flow | Source | Process / Transform | Destination | Flow Type |
|-----------|--------|-------------------|-------------|-----------|
| *What data* | *Who sends it* | *How it's transformed* | *Where it goes* | *Read/Write/Generate* |

**The 11 Rows:**

| # | Flow | Why it exists |
|---|------|---------------|
| 1 | Legacy Records Import | External CSV/XLSX parsed by 1.0 into D1 — the data entry point |
| 2 | School ID / Password Login | Student provides credentials, 2.0 verifies against D1 — authentication gate |
| 3 | Student Profile Fetch | 3.0 reads D1 to get the student's department, course, orgs — needed for rule evaluation |
| 4 | Dues & Roster Submission | Org Personnel submits dues data, 3.0 validates and writes to D2 |
| 5 | Validation Rules Config | Admin configures rules, 3.0 stores them in D2 — drives what "cleared" means |
| 6 | Organizational Ledger Update | After validation, 3.0 writes membership status to D3 |
| 7 | Clearance Status Notification | D2 data read by 5.0, formatted into a clearance slip for the Student |
| 8 | KPI Data Pull | 4.0 reads D2, computes aggregate metrics, pushes to Admin Dashboard |
| 9 | Report Generation | Admin triggers 5.0, which reads D2 and outputs PDF/CSV |
| 10 | Audit Trail Recording | Every process (1.0–5.0) appends an event record to D4 |
| 11 | Automated Backup | All data stores (D1/D2/D3) exported to backup archive — system reliability |

**Design rationale for the matrix format:**
- A traditional L2 diagram with 11 separate flows would be visually chaotic (arrow spaghetti)
- The table format makes every flow explicit, unambiguous, and easy to reference in documentation
- Each row corresponds to a real user action or automated system process that can be traced in code

---

## 4. Design Decisions and Trade-offs

### Decision 1: Ellipse vs. Rounded Rectangle for Processes
- **Chose:** Ellipse
- **Rationale:** The initial `dfd-level-1.drawio` used ellipses. The intermediate `dfd_architecture_complete-r1.drawio` used rounded rectangles. We reverted to ellipses because they are the DFD standard (Yourdon/DeMarco notation) and produce cleaner diagrams when many processes are on one page.
- **Trade-off:** Slightly less space for text inside the shape.

### Decision 2: Color-Coded Flows
- **Chose:** Orange (input), Green (output), Purple (store), Red (audit)
- **Rationale:** At a glance, you can tell whether data is entering the system, leaving it, being stored, or being logged. This is critical for security reviews.
- **Trade-off:** More colors means a slightly steeper learn curve. Mitigated by the legend.

### Decision 3: Matrix Format for L2 Instead of a Traditional Diagram
- **Chose:** Matrix table
- **Rationale:** With 11+ flows across 5 processes and 4 stores, a traditional arrow-based L2 diagram would have dozens of crossing lines. The matrix is unambiguous and fits on one page.
- **Trade-off:** Less visual/spatial. Better for reference, worse for presentation.

### Decision 4: Separate Audit Arrows (L1)
- **Chose:** One arrow per process to D4
- **Rationale:** The legacy diagram had one merged arrow labeled "Audit Trails (all processes)". This obscures which processes log what. Separate arrows make the logging contract explicit.
- **Trade-off:** More arrows on the page. Worth it for audit clarity.

### Decision 5: "Admin / SuperAdmin" Instead of "SAS Admin"
- **Chose:** Admin / SuperAdmin
- **Rationale:** The code (`auth.ts`) defines roles as `"Admin" | "SuperAdmin"`. "SAS Admin" was an extraneous label not found in code.
- **Trade-off:** None — this is simply correcting a mismatch.

---

## 5. How to Use the draw.io File

### Opening
1. Go to https://app.diagrams.net
2. Click **File → Open From → Device**
3. Select `docs/diagrams/dfd-0-1-2.drawio`
4. Use the **tab bar at the bottom** to switch between L0, L1, and L2

### Editing
- **Move elements:** Click and drag
- **Add a flow:** Drag an arrow connector from one shape to another
- **Change a label:** Double-click the text
- **Add a new process:** Copy an existing ellipse (Ctrl+C / Ctrl+V)

### Exporting
- **PNG:** File → Export As → PNG (check "Transparent Background" if needed)
- **PDF:** File → Export As → PDF
- **SVG:** File → Export As → SVG

### Re-importing changes
If you edit the file locally:
1. Save in draw.io (downloads to your computer)
2. Replace the file at `docs/diagrams/dfd-0-1-2.drawio` with the downloaded version
3. Commit the change

---

## 6. Verification Checklist

Each DFD level was verified against source code:

- [x] All 4 external entities exist as user roles or data sources in code
- [x] All 5 processes correspond to view/route groupings in `App.tsx`
- [x] All 4 data stores map to mock data arrays or localStorage entries
- [x] Input flows match the data that each role actually sends
- [x] Output flows match the data that each role actually receives
- [x] Audit logging to D4 is confirmed in backup views
- [x] RBAC enforcement is confirmed via `ProtectedRoute.tsx`

---

## 7. Legacy File History

| Old File | Action |
|----------|--------|
| `docs/diagrams/dfd-level-1.drawio` | Renamed → `dfd-level-1-superseded.drawio` |
| `docs/DFD/dfd_architecture_complete.drawio` | Renamed → `dfd_architecture_complete-superseded.drawio` |
| `docs/DFD/dfd_architecture_complete-r1.drawio` | Renamed → `dfd_architecture_complete-r1-superseded.drawio` |
| **`docs/diagrams/dfd-0-1-2.drawio`** | ✅ **Canonical file (use this one)** |

The canonical file consolidates the best elements from all three legacy diagrams, fixes their inconsistencies, and verifies every element against the actual source code.
