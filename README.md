# Smart Campus & Asset Management System

A full-stack campus operations, asset lifecycle, QR tracking, maintenance, digital notice board, and analytics web application built for university/college administration.

All **14 frontend modules** are implemented with responsive layouts, shared UI components, and synchronized cross-module client state, paired with a Node/Express + MongoDB backend skeleton ready for API wiring.

---

## Tech Stack

### Frontend (`client/`)
- **Framework**: React 18 + Vite 6
- **Routing**: React Router DOM v6
- **Styling**: Tailwind CSS 3 (`@tailwindcss/forms`) + custom semantic design tokens
- **Forms**: React Hook Form
- **Charts**: Recharts
- **QR Generation & Scanning**: `qrcode.react` (`QRCodeCanvas` / `QRCodeSVG`) + `html5-qrcode`
- **Exports & Networking**: CSV export utility, `jspdf` + `jspdf-autotable`, Axios, Socket.IO client

### Backend (`server/`)
- **Runtime & Framework**: Node.js (ESM) + Express 4
- **Database**: MongoDB + Mongoose 8
- **Auth & Uploads**: JWT (`jsonwebtoken`), `bcryptjs`, `multer`, Cloudinary
- **AI & Real-Time**: `@google/genai`, `socket.io`

---

## Prerequisites

- **Node.js** v18+ (LTS recommended) and **npm**
- **MongoDB** (local instance at `mongodb://127.0.0.1:27017/smart_campus_ams` or MongoDB Atlas URI)

---

## Installation

Clone or open the repository root (`d:\projects\Smart Campus & Asset Management System`), then install dependencies for both `client` and `server`.

### 1. Frontend Setup

```powershell
npm --prefix client install
```

Create `client/.env` from `client/.env.example`:

```env
VITE_API_BASE_URL=/api
VITE_SOCKET_URL=http://localhost:5000
```

### 2. Backend Setup

```powershell
npm --prefix server install
```

Create `server/.env` from `server/.env.example`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/smart_campus_ams
JWT_SECRET=replace_with_a_strong_random_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

---

## Running the Application

> **Windows Note:** Because the workspace folder name contains `&` (`Smart Campus & Asset Management System`), `client/package.json` invokes `node ./node_modules/vite/bin/vite.js` directly instead of `.bin/vite.cmd` to avoid `cmd.exe` path splitting. Use the `npm --prefix` commands below from the project root.

### Run Frontend Development Server (http://localhost:5173)

```powershell
npm --prefix client run dev
```

### Run Backend API Server (http://localhost:5000)

```powershell
npm --prefix server run dev
```

Vite automatically proxies `/api`, `/uploads`, and `/socket.io` requests to `http://127.0.0.1:5000` (configured in `client/vite.config.js`).

### Build Frontend for Production

```powershell
npm --prefix client run build
```

---

## Available Frontend Routes (All 14 Modules)

| Route | Module | Component |
| :--- | :--- | :--- |
| `/` | Super Admin Dashboard | `client/src/pages/Dashboard/SuperAdminDashboard.jsx` |
| `/users` | User Management | `client/src/pages/Users/UserManagement.jsx` |
| `/departments` | Departments Management | `client/src/pages/Departments/DepartmentsManagement.jsx` |
| `/assets` | Asset Inventory | `client/src/pages/Assets/AssetInventory.jsx` |
| `/qr-tracking` | QR Code Tracking | `client/src/pages/QRTracking/QRTracking.jsx` |
| `/assignments` | Asset Assignments | `client/src/pages/Assignments/AssetAssignments.jsx` |
| `/maintenance` | Maintenance Management | `client/src/pages/Maintenance/MaintenanceManagement.jsx` |
| `/asset-history` | Asset History | `client/src/pages/History/AssetHistory.jsx` |
| `/notices` | Notice Management | `client/src/pages/Notices/NoticeManagement.jsx` |
| `/display-screens` | Display Screens | `client/src/pages/DisplayScreens/DisplayScreens.jsx` |
| `/notifications` | Notifications | `client/src/pages/Notifications/Notifications.jsx` |
| `/analytics` | Analytics & Reports | `client/src/pages/Analytics/AnalyticsReports.jsx` |
| `/ai-assistant` | Campus AI Assistant | `client/src/pages/AIAssistant/AIAssistant.jsx` |
| `/settings` | System Settings | `client/src/pages/Settings/SystemSettings.jsx` |

---

## Current Implementation Status

- **Phase 1 (Workspace & Backend Skeleton)**: Complete (`Express` app, MongoDB connector, `/api/health`, error middleware, Axios base client).
- **Phase 2 (Design System & Core Shell)**: Complete (`DashboardLayout`, `Sidebar`, `Navbar`, Tailwind design tokens, reusable UI primitives, Super Admin Dashboard).
- **Phase 3 (All 14 Frontend Modules)**: Complete with interactive CRUD, filtering, CSV export, QR generation/scanning, Recharts analytics, and synchronized cross-module state in `AppContext`.
- **Phase 4+ (Backend REST API, JWT Auth & Live Socket Sync)**: Planned next; see `PROJECT_STRUCTURE.md` and `CONTRIBUTING.md` before adding backend modules.
