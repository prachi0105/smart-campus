# Project Structure & Architecture Guide

This guide explains where every file lives, how modules connect, and where to place new code when extending the Smart Campus & Asset Management System.

---

## Complete Folder Tree

```text
Smart Campus & Asset Management System/
├── .gitignore                        # Ignored paths (node_modules, .env, dist, .vite, logs)
├── README.md                         # Setup, run scripts, routes, and project status
├── PROJECT_STRUCTURE.md              # Architecture guide (this file)
├── CONTRIBUTING.md                   # Coding standards & two-developer Git workflow
├── client/
│   ├── index.html                    # Vite HTML shell & Material Symbols / Google Fonts
│   ├── package.json                  # Frontend dependencies and build/dev scripts
│   ├── postcss.config.js             # PostCSS pipeline (Tailwind + Autoprefixer)
│   ├── tailwind.config.js            # Design tokens (light/sidebar/semantic colors, type scale)
│   ├── vite.config.js                # Dev server (:5173) & API/Socket proxy to :5000
│   ├── .env.example                  # Client environment template
│   ├── public/                       # Unhashed static files served at / (README.md)
│   └── src/
│       ├── main.jsx                  # React root mount + global CSS import
│       ├── App.jsx                   # React Router route definitions wrapped in Providers
│       ├── index.css                 # Tailwind directives, Material icon sizing, print rules
│       ├── assets/                   # Bundled images (admin-avatar.jpg, campus-banner.jpg)
│       ├── context/
│       │   ├── AppContext.jsx        # Shared cross-module state & synchronized lifecycle actions
│       │   └── ToastContext.jsx      # Global toast notification queue
│       ├── hooks/                    # Reserved for shared custom React hooks (README.md)
│       ├── services/
│       │   └── api.js                # Configured Axios instance + JWT interceptor
│       ├── utils/
│       │   ├── aiAssistantEngine.js  # Live campus query engine for /ai-assistant
│       │   ├── assetHelpers.js       # Asset constants, category icons, and seed data
│       │   ├── assignmentHelpers.js  # Initial asset assignment seed data
│       │   ├── displayScreenHelpers.js # Screen constants, playlists, and active-notice filter
│       │   ├── exportCsv.js          # Reusable CSV download helper
│       │   ├── historyHelpers.js     # Audit event types, badge tones, dedupe key, seed logs
│       │   ├── maintenanceHelpers.js # Maintenance transitions, statuses, cost formatter, seeds
│       │   ├── navigationConfig.js   # Sidebar NAV_ITEMS, role access, and navbar page metadata
│       │   ├── noticeHelpers.js      # Notice categories, expiry check, displayability helper
│       │   ├── notificationHelpers.js # Notification categories, icons, and seed alerts
│       │   └── userHelpers.js        # User roles, status options, and seed users
│       ├── components/
│       │   ├── common/               # App-wide reusable UI building blocks
│       │   │   ├── ConfirmationDialog.jsx
│       │   │   ├── EmptyState.jsx
│       │   │   ├── FilterDropdown.jsx
│       │   │   ├── LoadingSpinner.jsx
│       │   │   ├── Modal.jsx
│       │   │   ├── Pagination.jsx
│       │   │   ├── SearchBar.jsx
│       │   │   ├── StatCard.jsx
│       │   │   ├── StatusBadge.jsx
│       │   │   └── ToastNotifications.jsx
│       │   ├── dashboard/            # Sub-widgets composed inside SuperAdminDashboard
│       │   │   ├── AiAssistantWidget.jsx
│       │   │   ├── DashboardAnalytics.jsx
│       │   │   └── WelcomeBanner.jsx
│       │   ├── forms/                # Reserved for reusable form field primitives (README.md)
│       │   ├── layout/               # Persistent application chrome
│       │   │   ├── DashboardLayout.jsx
│       │   │   ├── Navbar.jsx
│       │   │   └── Sidebar.jsx
│       │   ├── modals/               # Domain create/edit/details modals
│       │   │   ├── AssetDetailsModal.jsx
│       │   │   ├── AssetFormModal.jsx
│       │   │   ├── AssignmentFormModal.jsx
│       │   │   ├── DepartmentDetailsModal.jsx
│       │   │   ├── DepartmentFormModal.jsx
│       │   │   ├── MaintenanceCreateModal.jsx
│       │   │   ├── MaintenanceDetailsModal.jsx
│       │   │   ├── NoticeFormModal.jsx
│       │   │   ├── UserDetailsModal.jsx
│       │   │   └── UserFormModal.jsx
│       │   └── tables/
│       │       └── DataTable.jsx     # Sortable, responsive table used across modules
│       └── pages/                    # Route-level page components (1 folder per feature)
│           ├── AIAssistant/AIAssistant.jsx
│           ├── Analytics/AnalyticsReports.jsx
│           ├── Assets/AssetInventory.jsx
│           ├── Assignments/AssetAssignments.jsx
│           ├── Auth/                 # Reserved for Phase 4+ Login/Reset pages (README.md)
│           ├── Dashboard/SuperAdminDashboard.jsx
│           ├── Departments/DepartmentsManagement.jsx
│           ├── DisplayScreens/DisplayScreens.jsx
│           ├── History/AssetHistory.jsx
│           ├── Maintenance/MaintenanceManagement.jsx
│           ├── Notices/NoticeManagement.jsx
│           ├── Notifications/Notifications.jsx
│           ├── QRTracking/QRTracking.jsx
│           ├── Settings/SystemSettings.jsx
│           └── Users/UserManagement.jsx
└── server/                           # Express + MongoDB backend
    ├── server.js                     # Express entry point, CORS, routes, DB boot
    ├── package.json                  # Backend scripts & dependencies
    ├── .env.example                  # Backend environment template
    ├── config/db.js                  # Mongoose connection helper
    ├── controllers/healthController.js
    ├── middleware/errorMiddleware.js
    ├── models/                       # Mongoose schemas (to be added in Phase 4+)
    ├── routes/healthRoutes.js        # Express route definitions
    ├── services/                     # Business/AI/storage services
    ├── uploads/                      # Local file upload fallback folder (.gitkeep)
    └── utils/                        # ApiError.js & ApiResponse.js
```

---

## Quick Decision Table: Where Should New Files Go?

| What you are creating | Put it in | Naming example |
| :--- | :--- | :--- |
| A new full-page route | `client/src/pages/<Domain>/` + register in `App.jsx` & `navigationConfig.js` | `client/src/pages/Vendors/VendorList.jsx` |
| A UI component reusable across multiple modules | `client/src/components/common/` | `DateRangeFilter.jsx` |
| A widget used only on the main Dashboard | `client/src/components/dashboard/` | `RecentAlertsWidget.jsx` |
| A form input primitive shared by multiple forms | `client/src/components/forms/` | `FormField.jsx` |
| A create / edit / inspect modal | `client/src/components/modals/` | `VendorFormModal.jsx` |
| A custom React hook (`use...`) | `client/src/hooks/` | `useDebounce.js` |
| Backend API wrapper functions (`axios`) | `client/src/services/` | `assetService.js` |
| Pure helper functions, seed arrays, constants | `client/src/utils/` | `vendorHelpers.js` |
| Cross-module shared React state/actions | `client/src/context/AppContext.jsx` | `createAsset()`, `logAssetEvent()` |
| Static unhashed files (`favicon.svg`, `robots.txt`) | `client/public/` | `client/public/favicon.svg` |
| Bundled images imported via JS (`import img from ...`) | `client/src/assets/` | `client/src/assets/logo.png` |

---

## Clarifying Similar Folder Names

- **`pages/Dashboard/` vs `components/dashboard/`**: `pages/Dashboard/SuperAdminDashboard.jsx` is the `/` route container. `components/dashboard/` holds the modular cards/charts rendered inside it so the page stays concise.
- **`components/common/`**: Contains all shared UI primitives (`Modal`, `StatCard`, `StatusBadge`, `SearchBar`, `FilterDropdown`, `Pagination`, `EmptyState`, `ConfirmationDialog`). Never create duplicate UI buttons/cards inside `pages/` when a `components/common/` component fits.
- **`pages/History/`**: Houses the `/asset-history` module (`AssetHistory.jsx`).

---

## How Modules Connect via `AppContext.jsx`

`AppContext.jsx` is the single source of truth so modules never maintain conflicting copies of data:

1. **Asset ↔ QR ↔ Assignments ↔ Maintenance ↔ History ↔ Notifications**
   - `AssetInventory`, `QRTracking`, `AssetAssignments`, `MaintenanceManagement`, and `AnalyticsReports` all read/write the shared `assets` and `assignments` arrays in `AppContext`.
   - Entering active maintenance (`Pending`, `Approved`, `In Progress`) sets the asset's status to `Under Maintenance` across Inventory, QR Tracking, and Assignments (preventing new assignment).
   - Completing maintenance checks `assignments` so an assigned asset returns to `Assigned` rather than blindly becoming `Available`.
   - Asset, assignment, QR, and maintenance actions call `logAssetEvent()` (with deduplication) for `/asset-history` and `addNotification()` for `/notifications` and the top navbar badge.
2. **Notices ↔ Display Screens**
   - `NoticeManagement` and `DisplayScreens` share `notices` and `displayScreens`.
   - Screens store references (`{ noticeId, durationSeconds, order }`), never copied notice text.
   - Draft, scheduled, unpublished, and expired (`expiryDate < TODAY_NOTICE_DATE`) notices are automatically excluded by `isNoticeDisplayable()` and `getActiveNoticesForScreen()`.
   - Deleting a notice automatically removes it from every screen's queue.
