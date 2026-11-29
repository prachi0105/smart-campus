import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PAGE_META } from '../../utils/navigationConfig';
import { useAppState } from '../../context/AppContext';
import SearchBar from '../common/SearchBar';
import UserAvatar from '../common/UserAvatar';

/**
 * Sticky top navigation bar matching the Stitch workspace shell.
 */
export default function Navbar({ onOpenSidebar }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    globalSearch,
    setGlobalSearch,
    unreadNotifications,
    headerAlerts,
    markAlertRead,
    markAllAlertsRead,
    currentUser,
  } = useAppState();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  const meta = PAGE_META[pathname] || PAGE_META['/'];

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setAlertsOpen(false);
      }
    };
    const handleKeyShortcuts = (e) => {
      if (e.key === 'Escape') setAlertsOpen(false);
      if (
        (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyShortcuts);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyShortcuts);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-light-outline-variant/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-4 sm:px-6 py-3.5">
      <div className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              menu
            </span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-md text-light-on-surface truncate">
                {meta.title}
              </h1>
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 font-label text-[11px] shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant hidden sm:block truncate">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <SearchBar
            inputRef={searchInputRef}
            value={globalSearch}
            onChange={setGlobalSearch}
            placeholder={meta.searchPlaceholder}
            ariaLabel={meta.searchAriaLabel || meta.searchPlaceholder}
            shortcutHint="/"
            className="hidden md:block w-64 lg:w-72"
          />

          {/* Notification Bell with Unread Indicator & Quick Popover */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setAlertsOpen((prev) => !prev)}
              aria-expanded={alertsOpen}
              aria-label={`Notifications (${unreadNotifications} unread)`}
              className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications
              </span>
            </button>
            {unreadNotifications > 0 ? (
              <span
                role="status"
                aria-hidden="true"
                className="absolute top-2 right-2.5 inline-block w-2.5 h-2.5 rounded-full bg-light-error ring-2 ring-light-surface-container-lowest pointer-events-none"
              />
            ) : null}

            {alertsOpen ? (
              <div
                role="region"
                aria-label="Recent notifications"
                className="absolute right-0 mt-2 w-80 sm:w-96 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg overflow-hidden z-40"
              >
                <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2">
                  <div>
                    <p className="font-title text-title-sm text-light-on-surface">
                      Notifications
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {unreadNotifications} unread campus alerts
                    </p>
                  </div>
                  {unreadNotifications > 0 ? (
                    <button
                      type="button"
                      onClick={markAllAlertsRead}
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>

                <div className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
                  {headerAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        markAlertRead(alert.id);
                        setAlertsOpen(false);
                        navigate(alert.path);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-light-surface-container-low transition-colors duration-state-change flex items-start gap-2.5 ${
                        alert.unread ? 'bg-light-primary-container/20' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                          alert.unread ? 'bg-light-primary' : 'bg-transparent'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-title-sm text-light-on-surface truncate">
                          {alert.title}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                          {alert.description}
                        </p>
                        <p className="font-label text-label-sm text-light-outline mt-1">
                          {alert.time}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="px-4 py-2.5 border-t border-light-outline-variant bg-light-surface-container-low text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      navigate('/notifications');
                    }}
                    className="font-label text-label-md text-light-primary hover:underline"
                  >
                    View all notifications
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* User Profile */}
          <button
            type="button"
            onClick={() => navigate('/settings')}
            aria-label="Open profile and system settings"
            className="flex items-center gap-2.5 pl-2 border-l border-light-outline-variant hover:opacity-90 transition-opacity duration-state-change text-left"
          >
            <UserAvatar
              name={currentUser?.name}
              avatarUrl={currentUser?.avatarUrl}
              sizeClass="w-9 h-9"
              textClass="text-title-sm"
            />
            <div className="hidden sm:block text-left">
              <p className="font-title text-title-sm text-light-on-surface leading-tight">
                {currentUser.name}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-tight">
                {currentUser.subtitle}
              </p>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
