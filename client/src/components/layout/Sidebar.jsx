import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { NAV_ITEMS } from '../../utils/navigationConfig';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import ConfirmationDialog from '../common/ConfirmationDialog';

/**
 * Fixed dark navy left navigation sidebar matching the Stitch design system.
 */
export default function Sidebar({ isOpen, onClose }) {
  const { currentUser, rbac, logoutUser, maintenanceCount, unreadNotifications } = useAppState();
  const toast = useToast();
  const navigate = useNavigate();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const badgeValues = {
    maintenanceCount,
    unreadNotifications,
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (currentUser?.role && item.roles.includes(currentUser.role))
  );

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false);
    await logoutUser();
    toast.info('You have been signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      {isOpen ? (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 bg-light-scrim/50 z-40 lg:hidden"
        />
      ) : null}

      <aside
        id="app-sidebar"
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-on-sidebar border-r border-sidebar-border flex flex-col justify-between h-screen overflow-hidden transform transition-transform duration-surface-enter ease-surface-enter lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          {/* Brand Header */}
          <div className="px-5 py-5 border-b border-sidebar-border bg-gradient-to-b from-blue-600/15 via-indigo-600/5 to-transparent flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-on-sidebar-active shadow-lg shadow-blue-600/30 ring-1 ring-white/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[21px]" aria-hidden="true">
                  school
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-sidebar leading-tight truncate">
                  Smart Campus
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <p className="font-label text-[11px] text-sidebar-muted truncate">
                    Command &amp; Assets
                  </p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-hover shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 py-4 flex flex-col gap-1">
            {visibleItems.map((item) => {
              const badgeCount = item.badgeKey ? badgeValues[item.badgeKey] : null;
              const hasBadge = typeof badgeCount === 'number' && badgeCount > 0;

              return (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => {
                    if (window.innerWidth < 1024) onClose?.();
                  }}
                  className={({ isActive }) =>
                    `group flex items-center ${
                      hasBadge ? 'justify-between gap-2' : 'gap-3'
                    } px-3 ${
                      isActive
                        ? 'py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-on-sidebar-active shadow-md shadow-blue-950/50 ring-1 ring-white/10'
                        : 'py-2 text-sidebar-muted hover:bg-sidebar-hover/80 hover:text-on-sidebar hover:translate-x-0.5'
                    } rounded-lg transition-all duration-state-change ease-state-change`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className="material-symbols-outlined text-[20px]"
                          style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span className="font-label text-label-lg truncate">{item.label}</span>
                      </span>

                      {hasBadge ? (
                        <span
                          role="status"
                          className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full tabular-nums ${
                            item.badgeVariant === 'error'
                              ? isActive
                                ? 'bg-sidebar text-on-sidebar'
                                : 'bg-light-error text-light-on-error'
                              : 'bg-sidebar-hover text-on-sidebar'
                          }`}
                        >
                          <span className="font-label text-label-sm">{badgeCount}</span>
                        </span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Logout at Bottom */}
        <div className="p-3 border-t border-sidebar-border">
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar transition-colors duration-state-change ease-state-change text-left"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              logout
            </span>
            <span className="font-label text-label-lg">Logout</span>
          </button>
        </div>
      </aside>

      <ConfirmationDialog
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out"
        message="Are you sure you want to end your current Smart Campus management session?"
        confirmLabel="Logout"
        variant="danger"
      />
    </>
  );
}
