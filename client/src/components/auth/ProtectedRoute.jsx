import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import LoadingSpinner from '../common/LoadingSpinner';

/**
 * Route guard that waits for session hydration, enforces authentication,
 * and checks role-based permissions before rendering protected routes.
 */
export default function ProtectedRoute({ allowedRoles, requiredPermission, children }) {
  const { currentUser, isAuthenticated, authLoading, hasPermission } = useAppState();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen campus-grid-bg flex flex-col items-center justify-center p-6">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl px-8 py-7 shadow-sm flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-600/25 flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              school
            </span>
          </div>
          <LoadingSpinner label="Verifying campus session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (currentUser.role !== 'Super Admin') {
    if (Array.isArray(allowedRoles) && !allowedRoles.includes(currentUser.role)) {
      return <Navigate to="/unauthorized" replace />;
    }
    if (requiredPermission && !hasPermission(requiredPermission)) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children || <Outlet />;
}
