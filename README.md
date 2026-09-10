# OMSCSync

**A Web-Based Data Integration and Rule-Based Validation Support System with Analytics Dashboard for the Student Affairs and Services Office**

---

## Status: Testing + Production

This project is deployed and live on **Vercel**. The system is in **Testing and Production** status.
- Authentication is JWT-based with a real Neon PostgreSQL database (production branch).
- All data persists to the live database.
- **Security:** Do not enter real sensitive data outside of authorized test accounts. Credentials in `cred.txt` are for authorized testing only.

### Test Credentials
For testing and demonstration, refer to [cred.txt](./cred.txt) in the root directory. It contains Account IDs and Passwords for:
- **Admin** (Supervisory Access)
- **Organization** (SSG, PADC, OM, FM, BEeD)
- **Student** (Standard Resident Access)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation
1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Development
Start the Vite development server:
```bash
npm run dev
```

### Production Build
Compile and minify for production:
```bash
npm run build
```

---

## 🛠️ Tech Stack
- **Frontend:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS 4 + Flowbite React
- **Icons:** Lucide React
- **Routing:** React Router 7

---

## 🏗️ Architecture
The system implements a robust **Role-Based Access Control (RBAC)** model and a professional, data-dense administrative dashboard designed for high-signal operational monitoring and decision support.

### 📊 System Diagrams
- **Data Flow Diagrams (Levels 0–2):** Available at [docs/diagrams/dfd-0-1-2.drawio](./docs/diagrams/dfd-0-1-2.drawio). A 3-page draw.io file containing:
  - **Page 1 — L0 Context Diagram:** System boundary with all 4 external entities and top-level data flows
  - **Page 2 — L1 Functional Decomposition:** 5 processes (1.0–5.0), 4 data stores (D1–D4), inter-process flows, and audit trails
  - **Page 3 — L2 Detailed Flow Matrix:** 11-row catalog of every data flow with source, transform, destination, and flow type
  
  Import into [draw.io](https://app.diagrams.net) and use the tab bar at the bottom to switch between levels.

