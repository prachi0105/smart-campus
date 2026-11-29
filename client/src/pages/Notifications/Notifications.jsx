import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  getNotificationCategoryMeta,
} from '../../utils/notificationHelpers';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import NotificationComposerModal from '../../components/modals/NotificationComposerModal';
import notificationService from '../../services/notificationService';

const PAGE_SIZE = 6;
const PRIORITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };

/**
 * Notifications page recreated from notifications.html, connected to live
 * AppContext notifications and user preferences.
 */
export default function Notifications() {
  const {
    currentUser,
    departments,
    users,
    globalSearch,
    notifications,
    unreadNotifications,
    notificationPreferences,
    setNotificationPreferences,
    createNotification,
    toggleNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
  } = useAppState();
  const toast = useToast();

  const canCreateNotification =
    currentUser?.role === 'Super Admin' ||
    currentUser?.role === 'Department Admin' ||
    currentUser?.role === 'Faculty';

  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [detailsItem, setDetailsItem] = useState(null);
  const [recipientStats, setRecipientStats] = useState(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const openDetails = async (item) => {
    setDetailsItem(item);
    setRecipientStats(null);
    if (
      canCreateNotification &&
      (currentUser?.role === 'Super Admin' ||
        String(item.senderId || '') === String(currentUser?._id || currentUser?.id || ''))
    ) {
      try {
        const res = await notificationService.getRecipientStats(item.id || item._id);
        setRecipientStats(res?.data || null);
      } catch {
        setRecipientStats(null);
      }
    }
  };

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const kpis = useMemo(() => {
    const total = notifications.length;
    const unread = unreadNotifications;
    const read = total - unread;
    const highPriority = notifications.filter(
      (n) => n.priority === 'High' || n.priority === 'Critical'
    ).length;
    return { total, unread, read, highPriority };
  }, [notifications, unreadNotifications]);

  const filteredNotifications = useMemo(() => {
    const list = notifications.filter((n) => {
      const tabMatch =
        activeTab === 'all' ||
        (activeTab === 'unread' && !n.read) ||
        (activeTab === 'read' && n.read) ||
        (activeTab === 'urgent' && (n.priority === 'High' || n.priority === 'Critical' || n.category === 'Urgent Alert')) ||
        (activeTab === 'academic' && ['Academic', 'Examination', 'Attendance'].includes(n.category)) ||
        (activeTab === 'department' && ['Department Announcement', 'Notice Updates'].includes(n.category)) ||
        (activeTab === 'placement' && n.category === 'Placement & Internship') ||
        (activeTab === 'general' && ['General', 'Events & Workshops', 'System Alerts'].includes(n.category));

      const queryMatch =
        !effectiveQuery ||
        n.title.toLowerCase().includes(effectiveQuery) ||
        n.desc.toLowerCase().includes(effectiveQuery) ||
        (n.relatedId || '').toLowerCase().includes(effectiveQuery);

      const catMatch = categoryFilter === 'all' || n.category === categoryFilter;
      const prioMatch = priorityFilter === 'all' || n.priority === priorityFilter;

      return tabMatch && queryMatch && catMatch && prioMatch;
    });

    if (sortBy === 'priority') {
      return [...list].sort(
        (a, b) => (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0)
      );
    }
    return list;
  }, [notifications, activeTab, effectiveQuery, categoryFilter, priorityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredNotifications.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedNotifications = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredNotifications.slice(start, start + PAGE_SIZE);
  }, [filteredNotifications, safePage]);

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setPriorityFilter('all');
    setActiveTab('all');
    setCurrentPage(1);
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to mark notifications read');
    }
  };

  const handleConfirmClearAll = async () => {
    try {
      await clearAllNotifications();
      setClearConfirmOpen(false);
      toast.success('Cleared all permitted notifications from your feed.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to clear notifications');
    }
  };

  const handlePrefToggle = (key, label) => {
    setNotificationPreferences((prev) => {
      const next = !prev[key];
      toast.info(`${label} ${next ? 'enabled' : 'disabled'}.`);
      return { ...prev, [key]: next };
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant mb-1"
          >
            <Link to="/" className="hover:text-light-primary transition-colors">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-light-on-surface font-medium">Notifications</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Notifications
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Monitor campus alerts, system updates and important activities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canCreateNotification && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-9 px-3.5 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary inline-flex items-center gap-1.5 font-label text-label-lg transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_alert
              </span>
              <span>Add Notification</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              done_all
            </span>
            <span>Mark All as Read</span>
          </button>
          <button
            type="button"
            disabled={notifications.length === 0}
            onClick={() => setClearConfirmOpen(true)}
            className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-error-container/30 text-light-error disabled:opacity-40 inline-flex items-center gap-1.5 font-label text-label-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              delete_sweep
            </span>
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Notifications"
          value={kpis.total}
          icon="notifications"
          iconTone="primary"
          metaText="Campus alert feed"
        />
        <StatCard
          title="Unread"
          value={kpis.unread}
          icon="mark_email_unread"
          iconTone="info"
          metaText="Needs review"
        />
        <StatCard
          title="Read"
          value={kpis.read}
          icon="mark_email_read"
          iconTone="success"
          metaText="Acknowledged"
          metaTone="success"
        />
        <StatCard
          title="High Priority"
          value={kpis.highPriority}
          icon="priority_high"
          iconTone="error"
          metaText="Urgent & critical"
          metaTone="error"
        />
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Notification Feed */}
        <section className="xl:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-4">
          {/* Quick Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
            <div role="tablist" aria-label="Notification status filter" className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: 'All' },
                { key: 'unread', label: 'Unread' },
                { key: 'read', label: 'Read' },
                { key: 'urgent', label: 'Urgent' },
                { key: 'academic', label: 'Academic' },
                { key: 'department', label: 'Department' },
                { key: 'placement', label: 'Placement' },
                { key: 'general', label: 'General' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  onClick={() => {
                    setActiveTab(tab.key);
                    setCurrentPage(1);
                  }}
                  className={`h-8 px-3 rounded-md font-label text-label-md transition-colors ${
                    activeTab === tab.key
                      ? 'bg-light-primary text-light-on-primary'
                      : 'border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort notifications"
              className="h-8 px-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="priority">Sort: Highest Priority</option>
            </select>
          </div>

          {/* Search + Category & Priority Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex-1">
              <SearchBar
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setCurrentPage(1);
                }}
                placeholder="Search notifications by title, message, or ID..."
                ariaLabel="Search notifications"
              />
            </div>

            <FilterDropdown
              label="Category"
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Categories' },
                ...NOTIFICATION_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />

            <FilterDropdown
              label="Priority"
              value={priorityFilter}
              onChange={(val) => {
                setPriorityFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Priorities' },
                ...NOTIFICATION_PRIORITIES.map((p) => ({ value: p, label: p })),
              ]}
            />
          </div>

          {/* Notification List */}
          {filteredNotifications.length === 0 ? (
            <EmptyState
              icon="notifications_off"
              title="No notifications match your filters"
              description="Try resetting your filters or check back later for new campus alerts."
              action={
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="space-y-2.5">
                {pagedNotifications.map((n) => {
                  const meta = getNotificationCategoryMeta(n.category);
                  return (
                    <article
                      key={n.id}
                      className={`p-4 rounded-md border transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                        n.read
                          ? 'bg-light-surface-container-lowest border-light-outline-variant'
                          : 'bg-light-primary-container/15 border-light-primary/30'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded flex items-center justify-center shrink-0 ${meta.cls}`}
                        >
                          <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                            {meta.icon}
                          </span>
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openDetails(n)}
                              className="font-title text-title-sm text-light-on-surface hover:text-light-primary text-left"
                            >
                              {n.title}
                            </button>
                            <StatusBadge
                              label={n.read ? 'Read' : 'Unread'}
                              tone={n.read ? 'neutral' : 'primary'}
                            />
                            <StatusBadge label={n.priority} />
                          </div>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {n.desc}
                          </p>
                          <p className="font-label text-label-sm text-light-outline">
                            {n.category} · {n.time}
                            {n.relatedId ? ` · Ref: ${n.relatedId}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                        <button
                          type="button"
                          onClick={() => {
                            toggleNotificationRead(n.id);
                            toast.info(
                              n.read ? 'Marked as unread.' : 'Marked as read.'
                            );
                          }}
                          className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-on-surface transition-colors"
                        >
                          {n.read ? 'Unread' : 'Mark Read'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteNotification(n.id);
                            toast.success('Notification deleted.');
                          }}
                          aria-label={`Delete notification ${n.id}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <Pagination
                currentPage={safePage}
                totalPages={totalPages}
                totalItems={filteredNotifications.length}
                pageSize={PAGE_SIZE}
                itemLabel="notifications"
                onPageChange={setCurrentPage}
              />
            </>
          )}
        </section>

        {/* Right Column: Notification Preferences Panel */}
        <aside className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-light-outline-variant">
            <div className="w-8 h-8 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                tune
              </span>
            </div>
            <div>
              <h2 className="font-title text-title-md text-light-on-surface">
                Notification Preferences
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Manage delivery channels &amp; alerts
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Delivery Channels
            </p>
            {[
              {
                key: 'email',
                icon: 'mail',
                title: 'Email Notifications',
                desc: 'Receive alerts via campus email',
              },
              {
                key: 'inApp',
                icon: 'notifications_active',
                title: 'In-App Alerts',
                desc: 'Show live dashboard badges & toasts',
              },
              {
                key: 'push',
                icon: 'phonelink_ring',
                title: 'Push Notifications',
                desc: 'Browser push for high-priority events',
              },
            ].map((channel) => (
              <label
                key={channel.key}
                className="flex items-center justify-between gap-3 p-3 rounded bg-light-surface-container-low border border-light-outline-variant cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-[18px] text-light-primary shrink-0">
                    {channel.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface">
                      {channel.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {channel.desc}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(notificationPreferences[channel.key])}
                  onChange={() => handlePrefToggle(channel.key, channel.title)}
                  className="w-4 h-4 rounded border-light-outline text-light-primary focus:ring-light-primary shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="space-y-2.5 pt-2 border-t border-light-outline-variant">
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Alert Topics
            </p>
            {[
              { key: 'criticalMaintenance', label: 'Critical Asset & Maintenance Alerts' },
              { key: 'overdueAssignments', label: 'Overdue Assignment Reminders' },
              { key: 'screenOffline', label: 'Display Screen Offline Warnings' },
              { key: 'dailyDigest', label: 'Daily Campus Activity Digest' },
            ].map((topic) => (
              <label
                key={topic.key}
                className="flex items-center justify-between gap-2 py-1.5 cursor-pointer"
              >
                <span className="font-body text-body-sm text-light-on-surface">
                  {topic.label}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(notificationPreferences[topic.key])}
                  onChange={() => handlePrefToggle(topic.key, topic.label)}
                  className="w-4 h-4 rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={() => toast.success('Notification preferences saved successfully.')}
            className="w-full h-10 px-4 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary/90 font-label text-label-lg transition-colors"
          >
            Save Preferences
          </button>
        </aside>
      </div>

      {/* Notification Details Modal */}
      <Modal
        isOpen={Boolean(detailsItem)}
        onClose={() => setDetailsItem(null)}
        title="Notification Details"
        subtitle={detailsItem?.id}
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetailsItem(null)}
              className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
            >
              Close
            </button>
            {detailsItem?.relatedRoute && (
              <Link
                to={detailsItem.relatedRoute}
                onClick={() => setDetailsItem(null)}
                className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center"
              >
                Open Related Module
              </Link>
            )}
          </>
        }
      >
        {detailsItem && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={detailsItem.priority} />
              <StatusBadge label={detailsItem.category} tone="primary" />
              <StatusBadge
                label={detailsItem.read ? 'Read' : 'Unread'}
                tone={detailsItem.read ? 'neutral' : 'info'}
              />
            </div>
            <h3 className="font-title text-title-md text-light-on-surface">
              {detailsItem.title}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {detailsItem.desc}
            </p>
            <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-wrap justify-between gap-2 font-mono text-mono-sm text-light-on-surface-variant">
              <span>Timestamp: {detailsItem.time}</span>
              {detailsItem.senderName && (
                <span>
                  From: {detailsItem.senderName} ({detailsItem.senderRole || 'System'})
                </span>
              )}
            </div>
            {detailsItem.attachmentUrl && (
              <a
                href={detailsItem.attachmentUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[16px]">attach_file</span>
                <span>View Attachment</span>
              </a>
            )}
            {recipientStats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-lg bg-slate-50 border border-light-outline-variant text-center">
                <div>
                  <p className="text-[11px] text-light-on-surface-variant">Intended</p>
                  <p className="font-semibold text-sm">{recipientStats.totalIntended}</p>
                </div>
                <div>
                  <p className="text-[11px] text-light-on-surface-variant">Delivered</p>
                  <p className="font-semibold text-sm text-blue-700">{recipientStats.deliveredCount}</p>
                </div>
                <div>
                  <p className="text-[11px] text-light-on-surface-variant">Read</p>
                  <p className="font-semibold text-sm text-emerald-700">{recipientStats.readCount}</p>
                </div>
                <div>
                  <p className="text-[11px] text-light-on-surface-variant">Unread</p>
                  <p className="font-semibold text-sm text-amber-700">{recipientStats.unreadCount}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <NotificationComposerModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
      />

      {/* Clear All Confirmation */}
      <ConfirmationDialog
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleConfirmClearAll}
        title="Clear All Notifications"
        message="Are you sure you want to clear all notifications from your inbox? This action cannot be undone."
        confirmLabel="Clear All"
        variant="danger"
      />
    </div>
  );
}
