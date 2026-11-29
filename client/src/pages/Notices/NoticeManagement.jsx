import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  NOTICE_AUDIENCES,
  NOTICE_CATEGORIES,
  NOTICE_STATUSES,
  getEffectiveNoticeStatus,
} from '../../utils/noticeHelpers';
import { exportToCsv } from '../../utils/exportCsv';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataTable from '../../components/tables/DataTable';
import NoticeFormModal from '../../components/modals/NoticeFormModal';

const PAGE_SIZE = 6;

/**
 * Notice Management page recreated from notice_management.html,
 * synchronized with Display Screens via AppContext.
 */
export default function NoticeManagement() {
  const {
    currentUser,
    departments,
    globalSearch,
    notices,
    displayScreens,
    createNotice,
    updateNotice,
    toggleNoticePublish,
    deleteNotice,
  } = useAppState();
  const toast = useToast();

  const isSuperAdmin = currentUser?.role === 'Super Admin';
  const isHod = departments.some(
    (d) => String(d.hod?._id || d.hod || '') === String(currentUser?._id || currentUser?.id || '')
  );
  const canManageNotices =
    isSuperAdmin || currentUser?.role === 'Department Admin' || isHod;

  const canModifyNotice = (notice) => {
    if (isSuperAdmin) return true;
    if (!canManageNotices) return false;
    // HOD / Department Admin cannot modify All-Campus or Super Admin notices
    if (!notice.dept || notice.dept === 'All Campus') return false;
    return true;
  };

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('publishDate');
  const [sortDir, setSortDir] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [previewNoticeId, setPreviewNoticeId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(
    effectiveQuery ||
      categoryFilter !== 'all' ||
      audienceFilter !== 'all' ||
      statusFilter !== 'all'
  );

  const enrichedNotices = useMemo(
    () =>
      notices.map((n) => ({
        ...n,
        effectiveStatus: getEffectiveNoticeStatus(n),
      })),
    [notices]
  );

  const kpis = useMemo(() => {
    const total = enrichedNotices.length;
    const published = enrichedNotices.filter((n) => n.effectiveStatus === 'Published').length;
    const scheduled = enrichedNotices.filter((n) => n.effectiveStatus === 'Scheduled').length;
    const drafts = enrichedNotices.filter((n) => n.effectiveStatus === 'Draft').length;
    return { total, published, scheduled, drafts };
  }, [enrichedNotices]);

  const filteredNotices = useMemo(() => {
    const filtered = enrichedNotices.filter((n) => {
      const matchesQuery =
        !effectiveQuery ||
        n.title.toLowerCase().includes(effectiveQuery) ||
        n.createdBy.toLowerCase().includes(effectiveQuery) ||
        n.id.toLowerCase().includes(effectiveQuery);
      const matchesCat = categoryFilter === 'all' || n.category === categoryFilter;
      const matchesAud = audienceFilter === 'all' || n.audience === audienceFilter;
      const matchesStatus = statusFilter === 'all' || n.effectiveStatus === statusFilter;
      return matchesQuery && matchesCat && matchesAud && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      const cmp = String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    enrichedNotices,
    effectiveQuery,
    categoryFilter,
    audienceFilter,
    statusFilter,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredNotices.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedNotices = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredNotices.slice(start, start + PAGE_SIZE);
  }, [filteredNotices, safePage]);

  const previewNotice = useMemo(
    () => enrichedNotices.find((n) => n.id === previewNoticeId) || null,
    [enrichedNotices, previewNoticeId]
  );

  const previewAssignedScreens = useMemo(() => {
    if (!previewNotice) return [];
    return displayScreens.filter((scr) =>
      (scr.assignedNotices || []).some((a) => a.noticeId === previewNotice.id)
    );
  }, [displayScreens, previewNotice]);

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortDir('asc');
    }
  };

  const handleClearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setAudienceFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const handleSaveNotice = async (payload) => {
    try {
      if (editingNotice) {
        await updateNotice(editingNotice._id || editingNotice.id, payload);
        toast.success(`Updated notice "${payload.title}" (${payload.status}).`);
      } else {
        const created = await createNotice(payload);
        toast.success(`Created notice "${created?.title || payload.title}" (${created?.status || payload.status}).`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to save notice');
    }
    setFormOpen(false);
    setEditingNotice(null);
    setCurrentPage(1);
  };

  const handleTogglePin = async (notice) => {
    try {
      await updateNotice(notice._id || notice.id, { pinned: !notice.pinned });
      toast.success(`${notice.pinned ? 'Unpinned' : 'Pinned'} "${notice.title}".`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to toggle pin');
    }
  };

  const handleTogglePublish = async (notice) => {
    try {
      await toggleNoticePublish(notice._id || notice.id);
      const next = notice.status === 'Published' ? 'Draft (unpublished)' : 'Published';
      toast.success(`"${notice.title}" marked ${next}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to toggle publish status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteNotice(deleteTarget._id || deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.title}" and removed it from display screens.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to delete notice');
    }
    setDeleteTarget(null);
  };

  const handleExportCsv = () => {
    exportToCsv({
      filename: 'campus-notices.csv',
      headers: [
        'Notice ID',
        'Title',
        'Category',
        'Audience',
        'Department',
        'Created By',
        'Publish Date',
        'Expiry Date',
        'Priority',
        'Status',
      ],
      rows: filteredNotices.map((n) => [
        n.id,
        n.title,
        n.category,
        n.audience,
        n.dept,
        n.createdBy,
        n.publishDate,
        n.expiryDate,
        n.priority,
        n.effectiveStatus,
      ]),
    });
    toast.success(`Exported ${filteredNotices.length} notice(s) to CSV.`);
  };

  const columns = [
    {
      key: 'title',
      label: 'Notice Title',
      sortable: true,
      render: (n) => (
        <div className="flex items-center gap-1.5 max-w-[230px]">
          {n.pinned && (
            <span
              className="material-symbols-outlined text-[15px] text-light-primary shrink-0"
              title="Pinned notice"
            >
              push_pin
            </span>
          )}
          <span title={n.title} className="font-title text-title-sm text-light-on-surface truncate">
            {n.title}
          </span>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      render: (n) => (
        <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
          {n.category}
        </span>
      ),
    },
    {
      key: 'audience',
      label: 'Audience',
      render: (n) => (
        <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
          {n.audience}
        </span>
      ),
    },
    {
      key: 'dept',
      label: 'Dept',
      render: (n) => (
        <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
          {n.dept}
        </span>
      ),
    },
    {
      key: 'createdBy',
      label: 'Created By',
      render: (n) => (
        <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
          {n.createdBy}
        </span>
      ),
    },
    {
      key: 'publishDate',
      label: 'Publish',
      sortable: true,
      render: (n) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
          {n.publishDate}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Expiry',
      sortable: true,
      render: (n) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
          {n.expiryDate}
        </span>
      ),
    },
    {
      key: 'effectiveStatus',
      label: 'Status',
      sortable: true,
      render: (n) => <StatusBadge label={n.effectiveStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (n) => (
        <div className="inline-flex items-center gap-1">
          {canModifyNotice(n) && (
            <>
              <button
                type="button"
                onClick={() => handleTogglePin(n)}
                aria-label={`Pin or unpin ${n.title}`}
                title={n.pinned ? 'Unpin notice' : 'Pin notice'}
                className={`p-1.5 rounded border border-light-outline-variant transition-colors ${
                  n.pinned
                    ? 'text-light-primary bg-light-primary-container/30'
                    : 'text-light-on-surface-variant hover:text-light-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  push_pin
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleTogglePublish(n)}
                aria-label={n.status === 'Published' ? `Unpublish ${n.title}` : `Publish ${n.title}`}
                title={n.status === 'Published' ? 'Unpublish (move to Draft)' : 'Publish notice'}
                className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {n.status === 'Published' ? 'unpublished' : 'publish'}
                </span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setPreviewNoticeId(n.id)}
            aria-label={`Preview ${n.title}`}
            title="Preview notice"
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              visibility
            </span>
          </button>
          {canModifyNotice(n) && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingNotice(n);
                  setFormOpen(true);
                }}
                aria-label={`Edit ${n.title}`}
                title="Edit notice"
                className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  edit
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(n)}
                aria-label={`Delete ${n.title}`}
                title="Delete notice"
                className="p-1.5 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  delete
                </span>
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Breadcrumb */}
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
            <span className="text-light-on-surface font-medium">Notice Management</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Notice Management
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Create, schedule and publish important campus announcements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>
          {canManageNotices && (
            <button
              type="button"
              onClick={() => {
                setEditingNotice(null);
                setFormOpen(true);
              }}
              className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary inline-flex items-center gap-1.5 font-label text-label-lg transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span>Create Notice</span>
            </button>
          )}
        </div>
      </div>

      {/* Overview Cards (4 KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Notices"
          value={kpis.total}
          icon="campaign"
          iconTone="primary"
          metaText="All categories"
        />
        <StatCard
          title="Published"
          value={kpis.published}
          icon="public"
          iconTone="success"
          metaText="Live on screens"
          metaTone="success"
        />
        <StatCard
          title="Scheduled"
          value={kpis.scheduled}
          icon="schedule_send"
          iconTone="info"
          metaText="Queued"
        />
        <StatCard
          title="Drafts"
          value={kpis.drafts}
          icon="edit_document"
          iconTone="warning"
          metaText="Unpublished"
        />
      </div>

      {/* Notices Directory & Filters */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-xs overflow-hidden">
        <div className="p-4 border-b border-light-outline-variant flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="w-full xl:max-w-sm">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              placeholder="Search by notice title or creator..."
              ariaLabel="Search notices"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterDropdown
              label="Category"
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Categories' },
                ...NOTICE_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
            <FilterDropdown
              label="Audience"
              value={audienceFilter}
              onChange={(val) => {
                setAudienceFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Audiences' },
                ...NOTICE_AUDIENCES.map((a) => ({ value: a, label: a })),
              ]}
            />
            <FilterDropdown
              label="Status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Status' },
                ...NOTICE_STATUSES.map((s) => ({ value: s, label: s })),
              ]}
            />
            {isFiltered && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="h-9 px-3 rounded-md text-light-primary hover:bg-light-primary-container/30 font-label text-label-md transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {filteredNotices.length === 0 ? (
          <EmptyState
            icon="campaign"
            title="No notices match your filters"
            description="Try adjusting your search or filter selections, or create a new campus notice."
            action={
              isFiltered ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Clear Filters
                </button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <DataTable
                columns={columns}
                rows={pagedNotices}
                keyExtractor={(n) => n.id}
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
            </div>

            <div className="md:hidden p-4 space-y-3">
              {pagedNotices.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface">{n.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {n.category} · {n.audience} · {n.dept}
                      </p>
                    </div>
                    <StatusBadge label={n.effectiveStatus} />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      Expires: {n.expiryDate}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(n)}
                        aria-label="Toggle publish"
                        className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          {n.status === 'Published' ? 'unpublished' : 'publish'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewNoticeId(n.id)}
                        aria-label="Preview"
                        className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          visibility
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNotice(n);
                          setFormOpen(true);
                        }}
                        aria-label="Edit"
                        className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          edit
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(n)}
                        aria-label="Delete"
                        className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredNotices.length}
              pageSize={PAGE_SIZE}
              itemLabel="notices"
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </section>

      {/* Create / Edit Modal */}
      <NoticeFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingNotice(null);
        }}
        initialNotice={editingNotice}
        onSave={handleSaveNotice}
      />

      {/* Preview Notice Modal */}
      <Modal
        isOpen={Boolean(previewNotice)}
        onClose={() => setPreviewNoticeId(null)}
        title="Notice Preview"
        subtitle={previewNotice?.id}
        maxWidth="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setPreviewNoticeId(null)}
            className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface"
          >
            Close
          </button>
        }
      >
        {previewNotice && (
          <div className="space-y-4">
            <div className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge label={previewNotice.category} tone="primary" />
                <StatusBadge label={previewNotice.priority} />
              </div>
              <h3 className="font-title text-title-md text-light-on-surface">
                {previewNotice.title}
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant whitespace-pre-line">
                {previewNotice.desc}
              </p>
              {previewNotice.attachmentName && (
                <p className="font-mono text-mono-sm text-light-primary">
                  Attachment: {previewNotice.attachmentName}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-light-on-surface-variant">
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider">Target Audience</p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {previewNotice.audience} ({previewNotice.dept})
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider">Status</p>
                <div className="mt-1">
                  <StatusBadge label={previewNotice.effectiveStatus} />
                </div>
              </div>
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider">Publish Date</p>
                <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
                  {previewNotice.publishDate}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider">Expiry Date</p>
                <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
                  {previewNotice.expiryDate}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant">
              <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant mb-1">
                Assigned Display Screens ({previewAssignedScreens.length})
              </p>
              {previewAssignedScreens.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Not assigned to any display screen yet.
                </p>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface">
                  {previewAssignedScreens.map((s) => `${s.name} (${s.id})`).join(', ')}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Notice"
        message={
          deleteTarget
            ? `Are you sure you want to remove "${deleteTarget.title}"? This will immediately remove it from all campus display screens.`
            : ''
        }
        confirmLabel="Delete Notice"
        variant="danger"
      />
    </div>
  );
}
