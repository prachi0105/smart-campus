import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
const COLLEGE_BANNER_URL = 'https://sritgroup.net/wp-content/uploads/2021/07/sr-2-scaled.jpg';

const ALL_QUICK_ACTIONS = [
  { label: 'Add New Asset', icon: 'add_circle', path: '/assets', primary: true, roles: ['Super Admin', 'Department Admin'] },
  { label: 'Browse Assets', icon: 'inventory_2', path: '/assets', primary: true, roles: ['Faculty', 'Student'] },
  { label: 'Add User', icon: 'person_add', path: '/users', primary: false, roles: ['Super Admin', 'Department Admin'] },
  { label: 'Create Notice', icon: 'edit_notifications', path: '/notices', primary: false, roles: ['Super Admin', 'Department Admin', 'Faculty'] },
  { label: 'QR Scanner', icon: 'qr_code_scanner', path: '/qr-tracking', primary: false, roles: ['Faculty', 'Student'] },
  { label: 'View Reports', icon: 'assessment', path: '/analytics', primary: false, roles: ['Super Admin', 'Department Admin'] },
  { label: 'Campus Notices', icon: 'campaign', path: '/notices', primary: false, roles: ['Student'] },
];

/**
 * Top welcome banner with formatted date, role-aware quick actions, and architectural image.
 */
export default function WelcomeBanner() {
  const navigate = useNavigate();
  const { currentUser } = useAppState();
  const [bannerError, setBannerError] = useState(false);

  const userRole = currentUser?.role || 'Student';
  const displayName = currentUser?.name || 'Campus User';

  const quickActions = useMemo(
    () => ALL_QUICK_ACTIONS.filter((a) => a.roles.includes(userRole)),
    [userRole]
  );

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  return (
    <section
      aria-label="Welcome and Campus Overview"
      className="relative bg-light-surface-container-lowest border border-light-outline-variant/90 rounded-xl shadow-sm overflow-hidden animate-fade-up"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="relative lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-gutter-md bg-gradient-to-br from-blue-50/60 via-white to-indigo-50/30">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-primary-container/70 text-light-on-primary-container border border-light-primary/15 font-label text-label-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-light-primary animate-pulse" />
                {userRole} Portal
              </span>
              <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant font-label text-label-md">
                <span className="material-symbols-outlined text-[15px] text-light-primary" aria-hidden="true">
                  calendar_today
                </span>
                {formattedDate}
              </span>
            </div>
            <h2 className="font-headline text-headline-lg sm:text-[26px] text-light-on-surface text-balance tracking-tight">
              {greeting}, {displayName}!
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty max-w-prose">
              {userRole === 'Super Admin' || userRole === 'Department Admin'
                ? 'Real-time overview of campus assets, department allocations, maintenance queues, and notices.'
                : 'Overview of your authorized campus assets, assignments, and official notices.'}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            {quickActions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => navigate(action.path)}
                className={
                  action.primary
                    ? 'inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-light-on-primary shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-all duration-200 ease-out'
                    : 'inline-flex items-center justify-center gap-gutter-sm px-3.5 py-2.5 rounded-lg bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary/40 hover:bg-light-surface-container-low hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-200 ease-out'
                }
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    action.primary ? '' : 'text-light-primary'
                  }`}
                  aria-hidden="true"
                >
                  {action.icon}
                </span>
                <span className="font-label text-label-lg">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-[225px] bg-sidebar overflow-hidden">
          {!bannerError ? (
            <img
              src={COLLEGE_BANNER_URL}
              alt="SRIT Campus building and courtyard"
              onError={() => setBannerError(true)}
              className="w-full h-52 sm:h-60 lg:h-full lg:absolute lg:inset-0 object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-900 to-indigo-950 text-white p-6">
              <span className="material-symbols-outlined text-[48px]" aria-hidden="true">
                domain
              </span>
              <span className="font-title text-title-md mt-2">Smart Campus Engineering Block</span>
            </div>
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/35 to-blue-950/20"
          />

          <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-slate-950/70 backdrop-blur-md border border-white/15 text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="font-label text-label-sm">Campus Health: 97.2%</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-950/70 backdrop-blur-md border border-white/15 text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-sky-300" aria-hidden="true">
                apartment
              </span>
              <span className="font-label text-label-sm">6 Academic Blocks</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
