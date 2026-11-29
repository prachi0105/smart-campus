import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  GraduationCap,
  Megaphone,
  QrCode,
  Settings,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import placementService from '../../services/placementService';
import { isNoticeDisplayable } from '../../utils/noticeHelpers';
import StatusBadge from '../common/StatusBadge';
import UserAvatar from '../common/UserAvatar';
import Modal from '../common/Modal';

const SRIT_CAMPUS_IMAGE = 'https://sritgroup.net/wp-content/uploads/2021/07/sr-2-scaled.jpg';

const QUICK_ACCESS_ITEMS = [
  { label: 'Asset Inventory', desc: 'Browse campus equipment', path: '/assets', icon: BookOpen },
  { label: 'QR Tracking', desc: 'Scan asset QR labels', path: '/qr-tracking', icon: QrCode },
  { label: 'My Assignments', desc: 'View issued items', path: '/assignments', icon: ClipboardList },
  { label: 'Campus Notices', desc: 'Official notice board', path: '/notices', icon: Megaphone },
  { label: 'AI Assistant', desc: 'Ask Campus AI', path: '/ai-assistant', icon: Sparkles },
  { label: 'My Student Profile', desc: 'Academic & guardian info', path: '/student-profile', icon: GraduationCap },
  { label: 'Settings', desc: 'Account & preferences', path: '/settings', icon: Settings },
];

/**
 * Redesigned SRIT Student Portal Dashboard.
 * Strictly uses live AppContext & SIS data without fabricating missing metrics.
 */
export default function StudentDashboardView() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    currentUser,
    myStudentProfile,
    assignments,
    notices,
    notifications,
    unreadNotifications,
    toggleNotificationRead,
    dataLoading,
  } = useAppState();

  const [imgError, setImgError] = useState(false);
  const [detailModal, setDetailModal] = useState(null);
  const [eligibleDrives, setEligibleDrives] = useState([]);

  useEffect(() => {
    placementService
      .getEligible()
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setEligibleDrives(res.data.filter((d) => d.eligible && d.status === 'Published'));
        }
      })
      .catch(() => {});
  }, []);

  const firstName = (currentUser?.name || 'Student').trim().split(/\s+/)[0];
  const personal = myStudentProfile?.personal || {};
  const academic = myStudentProfile?.academic || {};
  const dept = academic.department || {};
  const deptCode = dept?.code || currentUser?.dept || '';
  const deptName = dept?.name || '';

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  const publishedNotices = useMemo(
    () => notices.filter((n) => isNoticeDisplayable(n)),
    [notices]
  );

  const departmentNotices = useMemo(
    () =>
      publishedNotices.filter(
        (n) =>
          !n.dept ||
          n.dept === 'All Campus' ||
          (deptCode && String(n.dept).toLowerCase() === String(deptCode).toLowerCase())
      ),
    [publishedNotices, deptCode]
  );

  const examNotices = useMemo(
    () => departmentNotices.filter((n) => n.category === 'Examination'),
    [departmentNotices]
  );

  const placementItems = useMemo(() => {
    const fromDrives = eligibleDrives.map((d) => ({
      id: d._id,
      title: `${d.companyName} — ${d.jobRole}`,
      description: d.description,
      audience: d.opportunityType,
      dept: (d.eligibleDepartments || []).map((dep) => dep.code).join(', ') || 'All Eligible',
      deadline: d.deadline ? new Date(d.deadline).toLocaleDateString('en-GB') : null,
      priority: d.myApplication ? d.myApplication.registrationStatus : 'Eligible',
      source: d.salary || d.stipend || 'Training & Placement Cell',
      isPortalDrive: true,
    }));

    const fromNotices = departmentNotices
      .filter((n) => {
        const txt = `${n.category || ''} ${n.title || ''}`.toLowerCase();
        return n.category === 'Placement' || txt.includes('placement') || txt.includes('internship') || txt.includes('drive');
      })
      .map((n) => ({
        id: n.id,
        title: n.title,
        description: n.description,
        audience: n.audience || 'Students',
        dept: n.dept || 'All Campus',
        deadline: n.expiryDate,
        priority: n.priority || 'Important',
        source: 'Training & Placement Cell',
      }));

    const fromNotifs = notifications
      .filter((n) => n.category === 'Placement & Internship')
      .map((n) => ({
        id: n.id,
        title: n.title,
        description: n.desc || n.message,
        audience: 'Students',
        dept: deptCode || 'Campus',
        deadline: n.expiresAt ? new Date(n.expiresAt).toLocaleDateString('en-GB') : null,
        priority: n.priority || 'Normal',
        source: n.senderName || 'Placement Cell',
        actionUrl: n.actionUrl && /^https?:\/\//i.test(n.actionUrl) ? n.actionUrl : '',
      }));

    return [...fromDrives, ...fromNotices, ...fromNotifs];
  }, [eligibleDrives, departmentNotices, notifications, deptCode]);

  const eventItems = useMemo(() => {
    const fromNotices = departmentNotices
      .filter((n) => n.category === 'Events')
      .map((n) => ({
        id: n.id,
        title: n.title,
        description: n.description,
        date: n.publishDate,
        deadline: n.expiryDate,
        organizer: n.createdBy || 'Campus Events',
      }));

    const fromNotifs = notifications
      .filter((n) => n.category === 'Events & Workshops')
      .map((n) => ({
        id: n.id,
        title: n.title,
        description: n.desc || n.message,
        date: n.time,
        deadline: n.expiresAt ? new Date(n.expiresAt).toLocaleDateString('en-GB') : null,
        organizer: n.senderName || 'Campus Events',
      }));

    return [...fromNotices, ...fromNotifs];
  }, [departmentNotices, notifications]);

  const facultyNotifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.senderRole === 'Faculty' ||
          ['Academic', 'Examination', 'Attendance'].includes(n.category)
      ),
    [notifications]
  );

  const deptNotifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          ['HOD', 'Department Admin'].includes(n.senderRole) ||
          n.category === 'Department Announcement'
      ),
    [notifications]
  );

  const pendingAssignmentsCount = useMemo(
    () =>
      assignments.filter(
        (a) =>
          currentUser?.name &&
          String(a.assignedTo || '').toLowerCase() === String(currentUser.name).toLowerCase() &&
          a.status !== 'Returned'
      ).length,
    [assignments, currentUser?.name]
  );

  const handleMarkRead = async (id) => {
    try {
      await toggleNotificationRead(id);
      toast.success('Notification marked as read.');
    } catch {
      toast.error('Unable to update notification status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* A. SRIT Campus Welcome Hero (Text Left, SRIT Image Right) */}
      <section className="rounded-2xl overflow-hidden shadow-md border border-slate-200/80 bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Content */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/25 border border-blue-300/30 text-sky-200 font-label text-xs">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>SRIT Student Portal</span>
                </span>
                <span className="font-label text-xs text-slate-300">{todayFormatted}</span>
              </div>

              <div className="flex items-center gap-3.5">
                <UserAvatar
                  name={currentUser?.name}
                  avatarUrl={currentUser?.avatarUrl}
                  sizeClass="w-12 h-12 ring-2 ring-white/30"
                  textClass="text-lg"
                />
                <div>
                  <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-white">
                    Welcome back, {firstName}!
                  </h1>
                  <p className="font-body text-sm text-slate-200 mt-0.5">
                    Your academic journey, campus activities and opportunities — all in one place.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-200 pt-1">
                <span>Enrollment: <strong className="text-white font-mono">{personal.enrollmentNumber || currentUser?.userCode || '—'}</strong></span>
                <span>Branch: <strong className="text-white">{academic.branch || deptName || '—'}</strong></span>
                <span>Semester: <strong className="text-white">{academic.currentSemester || '—'}</strong></span>
                <span>Session: <strong className="text-white">{academic.academicSession || academic.academicYear || '—'}</strong></span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/student-profile"
                className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-label text-xs inline-flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <span>My Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/notices"
                className="h-9 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-label text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Campus Notices</span>
              </Link>
              <Link
                to="/notifications"
                className="h-9 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-label text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Notifications ({unreadNotifications})</span>
              </Link>
            </div>
          </div>

          {/* Right Side SRIT Campus Image */}
          <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-[240px] bg-slate-900 overflow-hidden">
            {!imgError ? (
              <img
                src={SRIT_CAMPUS_IMAGE}
                alt="SRIT Campus"
                onError={() => setImgError(true)}
                className="w-full h-56 sm:h-64 lg:h-full lg:absolute lg:inset-0 object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-900 to-indigo-950 text-white p-6">
                <GraduationCap className="w-12 h-12 text-sky-300" />
                <span className="font-title text-sm mt-2">SRIT Campus</span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-indigo-950/90 to-transparent"
            />
          </div>
        </div>
      </section>

      {/* B. Academic Overview Cards (5 Cards) */}
      <section aria-label="Academic Overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-4 rounded-xl bg-white border border-light-outline-variant shadow-xs hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="font-label text-xs text-light-on-surface-variant">Attendance</span>
              <UserCheck className="w-4 h-4 text-slate-400" />
            </div>
            <p className="font-title text-lg font-semibold text-light-on-surface mt-2">Not configured</p>
            <p className="font-body text-xs text-light-on-surface-variant mt-0.5">Attendance module pending</p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/student-profile')}
            className="text-left p-4 rounded-xl bg-white border border-light-outline-variant shadow-xs hover:shadow-md hover:border-blue-300 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-xs text-light-on-surface-variant">Current Semester</span>
              <GraduationCap className="w-4 h-4 text-blue-600" />
            </div>
            <p className="font-title text-2xl font-semibold text-blue-700 mt-1.5">
              {academic.currentSemester || '—'}
            </p>
            <p className="font-body text-xs text-light-on-surface-variant mt-0.5">
              {academic.degree || 'Program'} · Sec {academic.section || '—'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/notices')}
            className="text-left p-4 rounded-xl bg-white border border-light-outline-variant shadow-xs hover:shadow-md hover:border-indigo-300 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-xs text-light-on-surface-variant">Upcoming Exams</span>
              <Calendar className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="font-title text-2xl font-semibold text-indigo-700 mt-1.5 tabular-nums">
              {examNotices.length}
            </p>
            <p className="font-body text-xs text-light-on-surface-variant mt-0.5">Published exam notices</p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/assignments')}
            className="text-left p-4 rounded-xl bg-white border border-light-outline-variant shadow-xs hover:shadow-md hover:border-blue-300 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-xs text-light-on-surface-variant">Pending Assignments</span>
              <ClipboardList className="w-4 h-4 text-sky-600" />
            </div>
            <p className="font-title text-2xl font-semibold text-light-on-surface mt-1.5 tabular-nums">
              {pendingAssignmentsCount}
            </p>
            <p className="font-body text-xs text-light-on-surface-variant mt-0.5">Active equipment custody</p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="text-left p-4 rounded-xl bg-white border border-light-outline-variant shadow-xs hover:shadow-md hover:border-amber-300 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-xs text-light-on-surface-variant">Unread Notifications</span>
              <Bell className="w-4 h-4 text-amber-600" />
            </div>
            <p className="font-title text-2xl font-semibold text-amber-700 mt-1.5 tabular-nums">
              {unreadNotifications}
            </p>
            <p className="font-body text-xs text-light-on-surface-variant mt-0.5">Live inbox alerts</p>
          </button>
        </div>
      </section>

      {/* Main 3-Column Portal Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* D. Department Announcements */}
          <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-4">
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-blue-600" />
                <h2 className="font-title text-title-md text-light-on-surface">
                  Department Announcements
                </h2>
              </div>
              <Link to="/notices" className="font-label text-xs text-blue-600 hover:underline">
                View All
              </Link>
            </header>

            {dataLoading ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-16 rounded-lg bg-slate-100" />
                <div className="h-16 rounded-lg bg-slate-100" />
              </div>
            ) : departmentNotices.length === 0 && deptNotifications.length === 0 ? (
              <p className="font-body text-sm text-light-on-surface-variant py-3">
                No department announcements posted right now.
              </p>
            ) : (
              <div className="space-y-3">
                {deptNotifications.slice(0, 2).map((n) => {
                  const isUrgent = n.priority === 'Critical' || n.priority === 'High' || n.category === 'Urgent Alert';
                  return (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                        isUrgent
                          ? 'bg-red-50/70 border-red-200'
                          : 'bg-slate-50/70 border-light-outline-variant'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {isUrgent && <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />}
                          <p className="font-title text-sm text-light-on-surface">{n.title}</p>
                          <StatusBadge label={n.priority || 'Normal'} />
                          {!n.read && <StatusBadge label="Unread" tone="info" />}
                        </div>
                        <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">
                          {n.desc || n.message}
                        </p>
                        <p className="font-label text-[11px] text-light-outline">
                          {n.senderName || 'Department'} ({n.senderRole || 'Admin'}) · {n.time}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailModal({ title: n.title, body: n.desc || n.message, meta: `${n.senderName || 'Department'} · ${n.time}` })}
                        className="h-8 px-2.5 rounded-lg border border-light-outline-variant bg-white text-xs font-label shrink-0 hover:border-blue-300"
                      >
                        View
                      </button>
                    </div>
                  );
                })}

                {departmentNotices.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    className="p-3.5 rounded-xl border border-light-outline-variant bg-slate-50/60 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-title text-sm text-light-on-surface">{n.title}</p>
                        <StatusBadge label={n.priority || 'Normal'} />
                      </div>
                      <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">
                        {n.description}
                      </p>
                      <p className="font-label text-[11px] text-light-outline">
                        {n.createdBy} · {n.dept || 'All Campus'} · {n.publishDate}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailModal({ title: n.title, body: n.description, meta: `${n.createdBy} · ${n.dept || 'All Campus'} · Exp ${n.expiryDate}` })}
                      className="h-8 px-2.5 rounded-lg border border-light-outline-variant bg-white text-xs font-label shrink-0 hover:border-blue-300"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* E. Placement & Career Opportunities */}
          <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-4">
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-600" />
                <h2 className="font-title text-title-md text-light-on-surface">
                  Placement & Career Opportunities
                </h2>
              </div>
              <Link to="/placements" className="font-label text-xs text-blue-600 hover:underline">
                All Drives
              </Link>
            </header>

            {placementItems.length === 0 ? (
              <p className="font-body text-sm text-light-on-surface-variant py-3">
                No active placement or internship opportunities published right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {placementItems.slice(0, 4).map((opp) => (
                  <div
                    key={opp.id}
                    className="p-4 rounded-xl border border-light-outline-variant bg-slate-50/70 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-title text-sm text-light-on-surface">{opp.title}</h3>
                        <StatusBadge label={opp.priority} tone="primary" />
                      </div>
                      <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">
                        {opp.description}
                      </p>
                      <p className="font-label text-[11px] text-light-outline">
                        {opp.source} · Eligible: {opp.dept} {opp.deadline ? `· Deadline: ${opp.deadline}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setDetailModal({ title: opp.title, body: opp.description, meta: `${opp.source} · Eligible: ${opp.dept}` })}
                        className="h-8 px-3 rounded-lg border border-light-outline-variant bg-white text-xs font-label hover:border-blue-300"
                      >
                        View Details
                      </button>
                      {opp.actionUrl && (
                        <a
                          href={opp.actionUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-label inline-flex items-center gap-1"
                        >
                          <span>Apply / Register</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* F & G. Faculty Notifications + Upcoming Events */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-3">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-title-sm text-light-on-surface">
                  Faculty Notifications & Updates
                </h2>
                <Link to="/notifications" className="font-label text-xs text-blue-600 hover:underline">
                  Inbox
                </Link>
              </header>
              {facultyNotifications.length === 0 ? (
                <p className="font-body text-xs text-light-on-surface-variant py-3">
                  No faculty academic updates yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {facultyNotifications.slice(0, 3).map((n) => (
                    <div key={n.id} className="p-3 rounded-lg bg-slate-50 border border-light-outline-variant space-y-1">
                      <p className="font-title text-xs text-light-on-surface">{n.title}</p>
                      <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">{n.desc || n.message}</p>
                      <p className="font-label text-[11px] text-light-outline">
                        {n.senderName || 'Faculty'} · {n.category} · {n.time}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-3">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-title-sm text-light-on-surface">
                  Upcoming Events & Workshops
                </h2>
                <Link to="/notices" className="font-label text-xs text-blue-600 hover:underline">
                  Calendar
                </Link>
              </header>
              {eventItems.length === 0 ? (
                <p className="font-body text-xs text-light-on-surface-variant py-3">
                  No upcoming events or workshops scheduled.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {eventItems.slice(0, 3).map((ev) => (
                    <div key={ev.id} className="p-3 rounded-lg bg-slate-50 border border-light-outline-variant space-y-1">
                      <p className="font-title text-xs text-light-on-surface">{ev.title}</p>
                      <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">{ev.description}</p>
                      <p className="font-label text-[11px] text-light-outline">
                        {ev.organizer} · {ev.date} {ev.deadline ? `· Reg by ${ev.deadline}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* C. My Academic Information */}
          <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-4">
            <header className="flex items-center justify-between pb-2 border-b border-light-outline-variant">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-blue-600" />
                <h2 className="font-title text-title-md text-light-on-surface">My Academic Info</h2>
              </div>
              <Link to="/student-profile" className="font-label text-xs text-blue-600 hover:underline">
                View Full Profile
              </Link>
            </header>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-light-on-surface-variant">Student Name</p>
                <p className="font-medium text-light-on-surface">{currentUser?.name}</p>
              </div>
              <div>
                <p className="text-light-on-surface-variant">Enrollment No.</p>
                <p className="font-mono font-medium text-light-on-surface">{personal.enrollmentNumber || currentUser?.userCode || '—'}</p>
              </div>
              <div>
                <p className="text-light-on-surface-variant">Roll Number</p>
                <p className="font-mono font-medium text-light-on-surface">{academic.rollNumber || '—'}</p>
              </div>
              <div>
                <p className="text-light-on-surface-variant">Course / Dept</p>
                <p className="font-medium text-light-on-surface">{academic.degree || 'B.Tech'} · {deptCode || '—'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-light-on-surface-variant">Branch</p>
                <p className="font-medium text-light-on-surface">{academic.branch || deptName || '—'}</p>
              </div>
              <div>
                <p className="text-light-on-surface-variant">Semester / Sec</p>
                <p className="font-medium text-light-on-surface">{academic.currentSemester || '—'} · {academic.section || '—'}</p>
              </div>
              <div>
                <p className="text-light-on-surface-variant">Batch / Year</p>
                <p className="font-medium text-light-on-surface">{academic.batch || academic.academicYear || '—'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-light-on-surface-variant">Class Teacher / Faculty</p>
                <p className="font-medium text-light-on-surface">{academic.classTeacher || 'Not assigned'}</p>
              </div>
            </div>
          </article>

          {/* H. Campus Notifications Preview */}
          <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-3">
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-600" />
                <h2 className="font-title text-title-sm text-light-on-surface">
                  Campus Notifications ({unreadNotifications})
                </h2>
              </div>
              <Link to="/notifications" className="font-label text-xs text-blue-600 hover:underline">
                View All
              </Link>
            </header>

            {notifications.length === 0 ? (
              <p className="font-body text-xs text-light-on-surface-variant py-3">
                You’re all caught up!
              </p>
            ) : (
              <div className="space-y-2">
                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-lg border space-y-1 ${
                      n.read ? 'bg-slate-50/50 border-light-outline-variant' : 'bg-blue-50/50 border-blue-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-title text-xs text-light-on-surface">{n.title}</p>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.id)}
                          title="Mark as read"
                          className="text-[11px] text-blue-600 hover:underline shrink-0 inline-flex items-center gap-0.5"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Read</span>
                        </button>
                      )}
                    </div>
                    <p className="font-label text-[11px] text-light-outline">
                      {n.category} · {n.time}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* I. Campus Quick Access */}
          <article className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-3">
            <h2 className="font-title text-title-sm text-light-on-surface">Campus Quick Access</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {QUICK_ACCESS_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="p-2.5 rounded-lg border border-light-outline-variant hover:border-blue-300 hover:bg-blue-50/40 flex items-center gap-3 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-label text-xs font-medium text-light-on-surface">{item.label}</p>
                      <p className="font-body text-[11px] text-light-on-surface-variant truncate">{item.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </article>
        </div>
      </div>

      {/* Details Modal */}
      <Modal
        isOpen={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal?.title || 'Details'}
        subtitle={detailModal?.meta || ''}
        maxWidth="max-w-lg"
      >
        <p className="font-body text-sm text-light-on-surface whitespace-pre-line">
          {detailModal?.body || 'No additional details available.'}
        </p>
      </Modal>
    </div>
  );
}
