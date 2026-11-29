import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Unauthorized from './pages/Auth/Unauthorized';
import SuperAdminDashboard from './pages/Dashboard/SuperAdminDashboard';
import UserManagement from './pages/Users/UserManagement';
import DepartmentsManagement from './pages/Departments/DepartmentsManagement';
import AssetInventory from './pages/Assets/AssetInventory';
import QRTracking from './pages/QRTracking/QRTracking';
import AssetAssignments from './pages/Assignments/AssetAssignments';
import MaintenanceManagement from './pages/Maintenance/MaintenanceManagement';
import AssetHistory from './pages/History/AssetHistory';
import NoticeManagement from './pages/Notices/NoticeManagement';
import DisplayScreens from './pages/DisplayScreens/DisplayScreens';
import Notifications from './pages/Notifications/Notifications';
import AnalyticsReports from './pages/Analytics/AnalyticsReports';
import AIAssistant from './pages/AIAssistant/AIAssistant';
import SystemSettings from './pages/Settings/SystemSettings';
import StudentProfile from './pages/Students/StudentProfile';
import StudentDirectory from './pages/Students/StudentDirectory';
import PlacementPortal from './pages/Placements/PlacementPortal';

function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Authentication Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/unauthorized" element={<Unauthorized />} />

            {/* Protected Campus Workspace */}
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<DashboardLayout />}>
                <Route index element={<SuperAdminDashboard />} />

                <Route element={<ProtectedRoute allowedRoles={['Super Admin', 'Department Admin']} />}>
                  <Route path="users" element={<UserManagement />} />
                  <Route path="departments" element={<DepartmentsManagement />} />
                  <Route path="display-screens" element={<DisplayScreens />} />
                  <Route path="analytics" element={<AnalyticsReports />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute allowedRoles={['Super Admin', 'Department Admin', 'Faculty']} />
                  }
                >
                  <Route path="maintenance" element={<MaintenanceManagement />} />
                  <Route path="asset-history" element={<AssetHistory />} />
                  <Route path="students" element={<StudentDirectory />} />
                  <Route path="students/:id" element={<StudentProfile />} />
                </Route>

                <Route path="student-profile" element={<StudentProfile />} />
                <Route path="placements" element={<PlacementPortal />} />

                <Route path="assets" element={<AssetInventory />} />
                <Route path="qr-tracking" element={<QRTracking />} />
                <Route path="assignments" element={<AssetAssignments />} />
                <Route path="notices" element={<NoticeManagement />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="ai-assistant" element={<AIAssistant />} />
                <Route path="settings" element={<SystemSettings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ToastProvider>
  );
}

export default App;
