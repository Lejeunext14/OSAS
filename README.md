# OMSCSync

**A Web-Based Data Integration and Rule-Based Validation Support System with Analytics Dashboard for the Student Affairs and Services Office**

---

## ⚠️ Development Mode Notice
This project is currently in **DEVELOPMENT MODE**. 
- Authentication is handled via a mock registry.
- All data is currently stored in local state and does not persist across sessions.
- **Security:** Do not enter real sensitive data. Hardcoded credentials are for testing purposes only.

### 🔑 Test Credentials
For local testing and demonstration, please refer to the [cred.txt](./cred.txt) file in the root directory. It contains Account IDs and Passwords for:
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
