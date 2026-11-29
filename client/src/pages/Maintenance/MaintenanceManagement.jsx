import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ASSET_DEPARTMENTS } from '../../utils/assetHelpers';
import {
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
} from '../../utils/maintenanceHelpers';
import { exportToCsv } from '../../utils/exportCsv';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import DataTable from '../../components/tables/DataTable';
import MaintenanceCreateModal from '../../components/modals/MaintenanceCreateModal';
import MaintenanceDetailsModal from '../../components/modals/MaintenanceDetailsModal';

const PAGE_SIZE = 6;

const PRIORITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

/**
 * Maintenance Management page recreated from maintenance_management.html
 * with synchronized cross-module asset status updates.
 */
export default function MaintenanceManagement() {
  const {
    globalSearch,
    assets,
    maintenanceRequests,
    preventiveSchedules,
    createMaintenanceRequest,
    updateMaintenanceRequest,
    logPreventiveCheck,
  } = useAppState();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('reportedDate');
  const [sortDir, setSortDir] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailsRequestId, setDetailsRequestId] = useState(null);
  const [historyAssetId, setHistoryAssetId] = useState(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(
    effectiveQuery ||
      deptFilter !== 'all' ||
      priorityFilter !== 'all' ||
      statusFilter !== 'all'
  );

  const kpis = useMemo(() => {
    const total = maintenanceRequests.length;
    const pending = maintenanceRequests.filter(
      (r) => r.status === 'Pending' || r.status === 'Approved'
    ).length;
    const inProgress = maintenanceRequests.filter((r) => r.status === 'In Progress').length;
    const completed = maintenanceRequests.filter((r) => r.status === 'Completed').length;
    return { total, pending, inProgress, completed };
  }, [maintenanceRequests]);

  const filteredRequests = useMemo(() => {
    const filtered = maintenanceRequests.filter((r) => {
      const q = effectiveQuery;
      const matchesQuery =
        !q ||
        String(r.id || '').toLowerCase().includes(q) ||
        String(r.ticketCode || '').toLowerCase().includes(q) ||
        String(r.assetName || '').toLowerCase().includes(q) ||
        String(r.assetId || '').toLowerCase().includes(q) ||
        String(r.issue || '').toLowerCase().includes(q) ||
        String(r.technician || '').toLowerCase().includes(q);
      const matchesDept = deptFilter === 'all' || r.dept === deptFilter;
      const matchesPriority = priorityFilter === 'all' || r.priority === priorityFilter;
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      return matchesQuery && matchesDept && matchesPriority && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'priority') {
        cmp = (PRIORITY_RANK[a.priority] || 0) - (PRIORITY_RANK[b.priority] || 0);
      } else {
        cmp = String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    maintenanceRequests,
    effectiveQuery,
    deptFilter,
    priorityFilter,
    statusFilter,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRequests = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRequests.slice(start, start + PAGE_SIZE);
  }, [filteredRequests, safePage]);

  const activeDetailsRequest = useMemo(
    () => maintenanceRequests.find((r) => r.id === detailsRequestId) || null,
    [maintenanceRequests, detailsRequestId]
  );

  const activeDetailsAsset = useMemo(
    () =>
      activeDetailsRequest
        ? assets.find((a) => a.id === activeDetailsRequest.assetId) || null
        : null,
    [assets, activeDetailsRequest]
  );

  const historyAsset = useMemo(
    () => (historyAssetId ? assets.find((a) => a.id === historyAssetId) || null : null),
    [assets, historyAssetId]
  );

  const historyRequests = useMemo(
    () =>
      historyAssetId
        ? maintenanceRequests.filter((r) => r.assetId === historyAssetId)
        : [],
    [maintenanceRequests, historyAssetId]
  );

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
    setDeptFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const handleCreateSubmit = async (payload) => {
    try {
      const result = await createMaintenanceRequest(payload);
      if (!result?.ok) {
        toast.error(result?.error || 'Failed to create maintenance request');
        return;
      }
      setCreateOpen(false);
      setCurrentPage(1);
      toast.success(
        `Request ${result.request.id} created. ${result.request.assetId} marked Under Maintenance.`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to create request');
    }
  };

  const handleUpdateSubmit = async (id, updates) => {
    try {
      const result = await updateMaintenanceRequest(id, updates);
      if (!result?.ok) {
        toast.error(result?.error || 'Failed to update maintenance request');
        return;
      }
      setDetailsRequestId(null);
      toast.success(`Request ${id} updated (${result.request.status}).`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update request');
    }
  };

  const handleExportCsv = () => {
    exportToCsv({
      filename: 'maintenance-requests.csv',
      headers: [
        'Request ID',
        'Asset Name',
        'Asset ID',
        'Department',
        'Type',
        'Issue',
        'Reported Date',
        'Scheduled Date',
        'Priority',
        'Technician',
        'Status',
        'Cost',
        'Completion Date',
      ],
      rows: filteredRequests.map((r) => [
        r.id,
        r.assetName,
        r.assetId,
        r.dept,
        r.type || 'Corrective',
        r.issue,
        r.reportedDate,
        r.scheduledDate || '',
        r.priority,
        r.technician,
        r.status,
        r.cost || '—',
        r.completionDate || '',
      ]),
    });
    toast.success(`Exported ${filteredRequests.length} maintenance report(s).`);
  };

  const handleLogPreventive = async (schedule) => {
    try {
      await logPreventiveCheck(schedule._id || schedule.id);
      toast.success(`Logged preventive check for ${schedule.title}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to log preventive check');
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Request ID',
      sortable: true,
      render: (r) => (
        <span className="font-mono text-mono-sm text-light-on-surface whitespace-nowrap">
          {r.id}
        </span>
      ),
    },
    {
      key: 'assetName',
      label: 'Asset Name',
      sortable: true,
      render: (r) => (
        <span className="font-title text-title-sm text-light-on-surface whitespace-nowrap">
          {r.assetName}
        </span>
      ),
    },
    {
      key: 'assetId',
      label: 'Asset ID',
      render: (r) => (
        <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
          {r.assetId}
        </span>
      ),
    },
    {
      key: 'dept',
      label: 'Dept',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
          {r.dept}
        </span>
      ),
    },
    {
      key: 'issue',
      label: 'Issue',
      render: (r) => (
        <span
          title={r.issue}
          className="block max-w-[180px] truncate font-body text-body-sm text-light-on-surface"
        >
          {r.issue}
        </span>
      ),
    },
    {
      key: 'reportedDate',
      label: 'Reported Date',
      sortable: true,
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
          {r.reportedDate}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      render: (r) => <StatusBadge label={r.priority} />,
    },
    {
      key: 'technician',
      label: 'Technician',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
          {r.technician}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDetailsRequestId(r.id)}
            aria-label={`Manage request ${r.id}`}
            title="View & Update Request"
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit_note
            </span>
          </button>
          <button
            type="button"
            onClick={() => setHistoryAssetId(r.assetId)}
            aria-label={`View history for ${r.assetId}`}
            title="Asset Maintenance History"
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              history
            </span>
          </button>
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
            <span className="text-light-on-surface font-medium">Maintenance</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Maintenance Management
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Track repair requests, technician assignments, and preventive service schedules.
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
            <span>Export Reports</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary inline-flex items-center gap-1.5 font-label text-label-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>New Request</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Requests"
          value={kpis.total}
          icon="build"
          iconTone="primary"
          metaText="All logged service tickets"
        />
        <StatCard
          title="Pending Requests"
          value={kpis.pending}
          icon="pending_actions"
          iconTone="warning"
          metaText="Pending & approved queue"
        />
        <StatCard
          title="In Progress"
          value={kpis.inProgress}
          icon="engineering"
          iconTone="info"
          metaText="Active technician repairs"
        />
        <StatCard
          title="Completed"
          value={kpis.completed}
          icon="task_alt"
          iconTone="success"
          metaText="Verified & closed tickets"
        />
      </div>

      {/* Requests Table Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-xs">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              placeholder="Search ticket ID, asset, or technician..."
              ariaLabel="Search maintenance requests"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <FilterDropdown
              label="Department"
              value={deptFilter}
              onChange={(val) => {
                setDeptFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Departments' },
                ...ASSET_DEPARTMENTS.map((d) => ({ value: d, label: d })),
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
                ...MAINTENANCE_PRIORITIES.map((p) => ({ value: p, label: p })),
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
                ...MAINTENANCE_STATUSES.map((s) => ({ value: s, label: s })),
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

        {/* Desktop Table & Mobile Cards */}
        {filteredRequests.length === 0 ? (
          <EmptyState
            icon="build_circle"
            title="No matching maintenance requests"
            description="Try adjusting your search or filter selections, or create a new maintenance ticket."
            action={
              isFiltered ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface"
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
                rows={pagedRequests}
                keyExtractor={(r) => r.id}
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
              />
            </div>

            <div className="md:hidden p-4 space-y-3">
              {pagedRequests.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface truncate">
                        {r.assetName} ({r.assetId})
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                        {r.issue}
                      </p>
                    </div>
                    <StatusBadge label={r.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        {r.id}
                      </span>
                      <StatusBadge label={r.priority} />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailsRequestId(r.id)}
                        aria-label={`Manage ${r.id}`}
                        className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          edit_note
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryAssetId(r.assetId)}
                        aria-label={`History ${r.assetId}`}
                        className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          history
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
              totalItems={filteredRequests.length}
              pageSize={PAGE_SIZE}
              itemLabel="requests"
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </section>

      {/* Upcoming Preventive Maintenance Schedules */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Upcoming Preventive Maintenance Schedules
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Recurring campus infrastructure and laboratory equipment inspections.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {preventiveSchedules.map((schedule) => (
            <div
              key={schedule.id}
              className="p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-title text-title-sm text-light-on-surface">
                    {schedule.title}
                  </h3>
                  <StatusBadge label={schedule.badge} tone={schedule.badgeTone} />
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {schedule.dept}
                </p>
                <p className="font-body text-body-sm text-light-on-surface">
                  {schedule.frequency}
                </p>
              </div>

              <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                    {schedule.technician}
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant">
                    Last: {schedule.lastChecked}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleLogPreventive(schedule)}
                  className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-low hover:bg-light-primary-container/30 hover:text-light-primary font-label text-label-md text-light-on-surface transition-colors shrink-0"
                >
                  Log Check
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Modals */}
      <MaintenanceCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        assets={assets}
        onSubmit={handleCreateSubmit}
      />

      <MaintenanceDetailsModal
        isOpen={Boolean(activeDetailsRequest)}
        onClose={() => setDetailsRequestId(null)}
        request={activeDetailsRequest}
        asset={activeDetailsAsset}
        onUpdate={handleUpdateSubmit}
      />

      {/* Asset Maintenance History Modal */}
      <Modal
        isOpen={Boolean(historyAssetId)}
        onClose={() => setHistoryAssetId(null)}
        title={`Maintenance History • ${historyAssetId || ''}`}
        subtitle={
          historyAsset
            ? `${historyAsset.name} • ${historyAsset.dept} • Current Status: ${historyAsset.status}`
            : 'Service timeline and historical repair logs'
        }
        maxWidth="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setHistoryAssetId(null)}
            className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface"
          >
            Close
          </button>
        }
      >
        {historyRequests.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            No maintenance records found for this asset.
          </p>
        ) : (
          <div className="space-y-4">
            {historyRequests.map((req) => (
              <div
                key={req.id}
                className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-mono-sm text-light-on-surface font-medium">
                      {req.id}
                    </span>
                    <StatusBadge label={req.status} />
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Cost: {req.cost || '—'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface">{req.issue}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Technician: {req.technician}
                  {req.completionDate ? ` • Completed: ${req.completionDate}` : ''}
                </p>
                {req.history && req.history.length > 0 && (
                  <ul className="pt-2 border-t border-light-outline-variant space-y-1">
                    {req.history.map((entry, idx) => (
                      <li
                        key={idx}
                        className="font-body text-body-sm text-light-on-surface-variant flex items-start gap-2"
                      >
                        <span className="text-light-primary mt-1 text-[8px]">●</span>
                        <span>{entry}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
