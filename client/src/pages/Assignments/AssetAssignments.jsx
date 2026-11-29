import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ASSET_DEPARTMENTS } from '../../utils/assetHelpers';
import { INITIAL_ASSIGNMENTS } from '../../utils/assignmentHelpers';
import { INITIAL_USERS } from '../../utils/userHelpers';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import DataTable from '../../components/tables/DataTable';
import AssignmentFormModal from '../../components/modals/AssignmentFormModal';

const PAGE_SIZE = 6;

const STATUS_TABS = [
  { key: 'all', label: 'All Assignments' },
  { key: 'Active', label: 'Active' },
  { key: 'Pending', label: 'Pending' },
  { key: 'Returned', label: 'Returned' },
  { key: 'Overdue', label: 'Overdue' },
];

/**
 * Asset Assignments page accurately recreated from asset_assignments.html.
 */
export default function AssetAssignments() {
  const {
    globalSearch,
    assets: assetsState,
    setAssets: setAssetsState,
    assignments,
    setAssignments,
    createAssignment,
    returnAsset,
    updateAssignment,
    logAssetEvent,
  } = useAppState();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [detailsAssignment, setDetailsAssignment] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferUser, setTransferUser] = useState('');
  const [transferDept, setTransferDept] = useState('CSE');
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnDate, setReturnDate] = useState('2026-11-25');
  const [returnCondition, setReturnCondition] = useState('Good');

  const activeAssetIds = useMemo(
    () => new Set(assignments.filter((a) => a.status !== 'Returned').map((a) => a.assetId)),
    [assignments]
  );

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(effectiveQuery || deptFilter !== 'all' || typeFilter !== 'all');

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const matchesTab = activeTab === 'all' || a.status === activeTab;
      const matchesQuery =
        !effectiveQuery ||
        [a.id, a.assetName, a.assetId, a.assignedTo, a.userId, a.purpose]
          .join(' ')
          .toLowerCase()
          .includes(effectiveQuery);
      const matchesDept = deptFilter === 'all' || a.dept === deptFilter;
      const matchesType = typeFilter === 'all' || a.assignType === typeFilter;
      return matchesTab && matchesQuery && matchesDept && matchesType;
    });
  }, [assignments, activeTab, effectiveQuery, deptFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAssignments.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedAssignments = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAssignments.slice(start, start + PAGE_SIZE);
  }, [filteredAssignments, safePage]);

  const kpis = useMemo(() => {
    const total = 520 + (assignments.length - INITIAL_ASSIGNMENTS.length);
    const activeDelta =
      assignments.filter((a) => a.status === 'Active').length -
      INITIAL_ASSIGNMENTS.filter((a) => a.status === 'Active').length;
    const pendingDelta =
      assignments.filter((a) => a.status === 'Pending').length -
      INITIAL_ASSIGNMENTS.filter((a) => a.status === 'Pending').length;
    const overdueDelta =
      assignments.filter((a) => a.status === 'Overdue').length -
      INITIAL_ASSIGNMENTS.filter((a) => a.status === 'Overdue').length;

    const currentlyAssigned = 380 + activeDelta;
    const pendingReturns = 85 + pendingDelta;
    const overdueReturns = 55 + overdueDelta;

    return {
      total,
      currentlyAssigned,
      activePct: total ? ((currentlyAssigned / total) * 100).toFixed(1) : '0.0',
      pendingReturns,
      overdueReturns,
    };
  }, [assignments]);

  const clearFilters = () => {
    setSearch('');
    setDeptFilter('all');
    setTypeFilter('all');
    setCurrentPage(1);
  };

  const handleSubmitForm = async (data) => {
    if (editingAssignment) {
      try {
        const targetId = editingAssignment._id || editingAssignment.id;
        if (updateAssignment) {
          await updateAssignment(targetId, data);
        } else {
          setAssignments((prev) =>
            prev.map((a) => (a.id === editingAssignment.id ? { ...a, ...data } : a))
          );
        }
        toast.success(`Updated assignment ${editingAssignment.id} (${data.assetId}).`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to update assignment');
      }
    } else {
      try {
        if (createAssignment) {
          await createAssignment(data);
        } else {
          const nextNum =
            assignments.reduce((max, a) => {
              const n = Number(a.id.replace(/\D/g, '')) || 500;
              return Math.max(max, n);
            }, 501) + 1;
          const newRecord = {
            id: `ASN-${nextNum}`,
            ...data,
            status: 'Active',
            notes: data.notes || 'Assigned via Campus Portal.',
          };
          setAssignments((prev) => [newRecord, ...prev]);
          setAssetsState((prev) =>
            prev.map((asset) =>
              asset.id === data.assetId ? { ...asset, status: 'Assigned' } : asset
            )
          );
        }
        logAssetEvent({
          assetId: data.assetId,
          assetName: data.assetName,
          type: 'Asset Assigned',
          description: data.purpose || `Assigned to ${data.assignedTo}.`,
          prevValue: 'Available',
          newValue: `Assigned (${data.assignedTo})`,
          dept: data.dept,
          relatedId: data.id,
        });
        setCurrentPage(1);
        toast.success(`Assigned ${data.assetName} (${data.assetId}) to ${data.assignedTo}.`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to create assignment');
      }
    }
    setFormOpen(false);
    setEditingAssignment(null);
  };

  const openTransfer = (record) => {
    setTransferTarget(record);
    setTransferUser('');
    setTransferDept(record.dept);
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!transferTarget || !transferUser.trim()) return;
    try {
      const targetId = transferTarget._id || transferTarget.id;
      if (updateAssignment) {
        await updateAssignment(targetId, {
          assignedTo: transferUser.trim(),
          department: transferDept,
        });
      } else {
        setAssignments((prev) =>
          prev.map((a) =>
            a.id === transferTarget.id
              ? { ...a, assignedTo: transferUser.trim(), dept: transferDept, status: 'Active' }
              : a
          )
        );
      }
      logAssetEvent({
        assetId: transferTarget.assetId,
        assetName: transferTarget.assetName,
        type: 'Asset Transferred',
        description: `Reassigned from ${transferTarget.assignedTo} (${transferTarget.dept}) to ${transferUser.trim()} (${transferDept}).`,
        prevValue: `${transferTarget.assignedTo} (${transferTarget.dept})`,
        newValue: `${transferUser.trim()} (${transferDept})`,
        dept: transferDept,
        relatedId: transferTarget.id,
      });
      toast.success(
        `Transferred ${transferTarget.assetId} to ${transferUser.trim()} (${transferDept}).`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to transfer asset');
    }
    setTransferTarget(null);
  };

  const openReturn = (record) => {
    setReturnTarget(record);
    setReturnDate(new Date().toISOString().slice(0, 10));
    setReturnCondition('Good');
  };

  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (!returnTarget) return;
    try {
      const targetId = returnTarget._id || returnTarget.id;
      if (returnAsset) {
        await returnAsset(targetId, { returnDate, returnCondition });
      } else {
        setAssignments((prev) =>
          prev.map((a) =>
            a.id === returnTarget.id
              ? {
                  ...a,
                  status: 'Returned',
                  notes: `Returned on ${returnDate} in ${returnCondition} condition.`,
                }
              : a
          )
        );
        setAssetsState((prev) =>
          prev.map((asset) =>
            asset.id === returnTarget.assetId
              ? {
                  ...asset,
                  status: returnCondition === 'Needs Repair' ? 'Under Maintenance' : 'Available',
                  condition: returnCondition,
                }
              : asset
          )
        );
      }
      logAssetEvent({
        assetId: returnTarget.assetId,
        assetName: returnTarget.assetName,
        type: 'Asset Returned',
        description: `Checked back in by ${returnTarget.assignedTo}. Condition: ${returnCondition}.`,
        prevValue: `Assigned (${returnTarget.assignedTo})`,
        newValue: returnCondition === 'Needs Repair' ? 'Under Maintenance' : 'Available',
        dept: returnTarget.dept,
        relatedId: returnTarget.id,
      });
      toast.success(
        `Asset ${returnTarget.assetId} returned. Condition recorded as ${returnCondition}.`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to return asset');
    }
    setReturnTarget(null);
  };

  const columns = [
    {
      key: 'id',
      label: 'ID',
      render: (a) => <span className="font-mono text-mono-sm text-light-on-surface">{a.id}</span>,
    },
    {
      key: 'assetName',
      label: 'Asset Name',
      render: (a) => (
        <span className="font-title text-title-sm text-light-on-surface">{a.assetName}</span>
      ),
    },
    {
      key: 'assetId',
      label: 'Asset ID',
      render: (a) => (
        <span className="font-mono text-mono-sm text-light-on-surface-variant">{a.assetId}</span>
      ),
    },
    {
      key: 'assignedTo',
      label: 'Assigned To',
      render: (a) => (
        <div>
          <p className="font-title text-title-sm text-light-on-surface">{a.assignedTo}</p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {a.assignType} · {a.userId}
          </p>
        </div>
      ),
    },
    {
      key: 'dept',
      label: 'Dept',
      render: (a) => <span className="font-body text-body-sm text-light-on-surface">{a.dept}</span>,
    },
    {
      key: 'assignedDate',
      label: 'Assigned',
      render: (a) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {a.assignedDate}
        </span>
      ),
    },
    {
      key: 'expectedReturn',
      label: 'Expected Return',
      render: (a) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {a.expectedReturn}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => (
        <StatusBadge label={a.status} tone={a.status === 'Active' ? 'primary' : undefined} />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (a) => {
        const isReturned = a.status === 'Returned';
        return (
          <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailsAssignment(a)}
              aria-label={`View ${a.id}`}
              className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                visibility
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingAssignment(a);
                setFormOpen(true);
              }}
              aria-label={`Edit ${a.id}`}
              className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                edit
              </span>
            </button>
            <button
              type="button"
              disabled={isReturned}
              onClick={() => openTransfer(a)}
              aria-label={`Transfer ${a.id}`}
              className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                swap_horiz
              </span>
            </button>
            <button
              type="button"
              disabled={isReturned}
              onClick={() => openReturn(a)}
              aria-label={`Return ${a.id}`}
              className="p-1.5 rounded border border-light-outline-variant text-success hover:bg-success-container/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                assignment_return
              </span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-light-on-surface-variant">
            <Link to="/" className="hover:text-light-primary transition-colors duration-state-change">
              <span className="font-label text-label-md">Dashboard</span>
            </Link>
            <span className="font-label text-label-md text-light-outline">/</span>
            <span className="font-label text-label-md text-light-primary">Assignments</span>
          </nav>
          <h2 className="font-headline text-headline-lg text-light-on-surface">Asset Assignments</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage asset allocation, transfers and returns across campus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingAssignment(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">New Assignment</span>
          </button>
        </div>
      </section>

      {/* Overview Cards (4 KPIs) */}
      <section aria-label="Assignment Overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <StatCard
            title="Total Assignments"
            value={kpis.total.toLocaleString()}
            icon="assignment"
            iconTone="primary"
            metaText="This semester"
            metaTone="muted"
          />
          <StatCard
            title="Currently Assigned"
            value={kpis.currentlyAssigned.toLocaleString()}
            icon="assignment_ind"
            iconTone="info"
            metaText={`${kpis.activePct}% active`}
            metaTone="primary"
          />
          <StatCard
            title="Pending Returns"
            value={kpis.pendingReturns.toLocaleString()}
            icon="schedule"
            iconTone="warning"
            metaText="Due this week"
            metaTone="on-warning"
          />
          <StatCard
            title="Overdue Returns"
            value={kpis.overdueReturns.toLocaleString()}
            icon="assignment_late"
            iconTone="error"
            metaText="Action needed"
            metaTone="error"
          />
        </div>
      </section>

      {/* Assignments Tabs, Filters & Table */}
      <section aria-label="Asset Assignments Directory">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          {/* Status Tabs */}
          <div
            role="tablist"
            aria-label="Assignment status filter tabs"
            className="flex flex-wrap items-center gap-1.5 border-b border-light-outline-variant pb-3"
          >
            {STATUS_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(tab.key);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="font-label text-label-md">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <SearchBar
              id="assign-search"
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              ariaLabel="Search assignments by ID, asset, or assignee"
              placeholder="Search by assignment ID, asset, or assignee..."
              className="flex-1 max-w-md"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <FilterDropdown
                id="assign-dept-filter"
                value={deptFilter}
                onChange={(val) => {
                  setDeptFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Departments"
                options={ASSET_DEPARTMENTS}
              />
              <FilterDropdown
                id="assign-type-filter"
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Assignee Types"
                options={['Faculty', 'Student', 'Department']}
              />
              {isFiltered ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-3 py-2 rounded border border-light-outline-variant text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
                >
                  <span className="font-label text-label-md">Clear Filters</span>
                </button>
              ) : null}
            </div>
          </div>

          {pagedAssignments.length === 0 ? (
            <EmptyState
              icon="assignment_late"
              title="No assignments match your filters"
              description="Try adjusting your search query or switching status tabs."
              actionLabel="Clear Filters"
              onAction={() => {
                setActiveTab('all');
                clearFilters();
              }}
            />
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="md:hidden flex flex-col gap-3">
                {pagedAssignments.map((a) => {
                  const isReturned = a.status === 'Returned';
                  return (
                    <div
                      key={a.id}
                      className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-title text-title-sm text-light-on-surface truncate">
                            {a.assetName}
                          </p>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant">
                            {a.id} · {a.assetId}
                          </p>
                        </div>
                        <StatusBadge
                          label={a.status}
                          tone={a.status === 'Active' ? 'primary' : undefined}
                        />
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface">
                        Assigned to: <span className="font-title">{a.assignedTo}</span> ({a.dept})
                      </p>
                      <div className="flex items-center justify-between gap-2 text-body-sm text-light-on-surface-variant pt-1 border-t border-light-outline-variant">
                        <span className="tabular-nums">Due: {a.expectedReturn}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailsAssignment(a)}
                            className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                            aria-label={`View ${a.id}`}
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              visibility
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isReturned}
                            onClick={() => openReturn(a)}
                            className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-success disabled:opacity-40"
                            aria-label={`Return ${a.id}`}
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              assignment_return
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop/Tablet Assignments Table (>= md) */}
              <div className="hidden md:block">
                <DataTable
                  columns={columns}
                  rows={pagedAssignments}
                  minWidthClass="min-w-[920px]"
                  onRowClick={(a) => setDetailsAssignment(a)}
                />
              </div>
            </>
          )}

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredAssignments.length}
            pageSize={PAGE_SIZE}
            itemLabel="assignments"
            onPageChange={setCurrentPage}
          />
        </article>
      </section>

      {/* New / Edit Assignment Modal */}
      <AssignmentFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingAssignment(null);
        }}
        onSubmit={handleSubmitForm}
        assets={assetsState}
        activeAssetIds={activeAssetIds}
        initialAssignment={editingAssignment}
      />

      {/* Assignment Details Modal */}
      <Modal
        isOpen={Boolean(detailsAssignment)}
        onClose={() => setDetailsAssignment(null)}
        title="Assignment Details"
        subtitle={detailsAssignment?.id}
        footer={
          detailsAssignment ? (
            <>
              <button
                type="button"
                onClick={() => setDetailsAssignment(null)}
                className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low"
              >
                <span className="font-label text-label-md">Close</span>
              </button>
              {detailsAssignment.status !== 'Returned' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailsAssignment;
                      setDetailsAssignment(null);
                      openTransfer(target);
                    }}
                    className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-primary-container/30"
                  >
                    <span className="font-label text-label-md">Transfer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailsAssignment;
                      setDetailsAssignment(null);
                      openReturn(target);
                    }}
                    className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95"
                  >
                    <span className="font-label text-label-md">Return Asset</span>
                  </button>
                </>
              ) : null}
            </>
          ) : null
        }
      >
        {detailsAssignment ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Asset
                </p>
                <p className="font-title text-title-sm text-light-on-surface mt-0.5">
                  {detailsAssignment.assetName} ({detailsAssignment.assetId})
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Status
                </p>
                <div className="mt-1">
                  <StatusBadge
                    label={detailsAssignment.status}
                    tone={detailsAssignment.status === 'Active' ? 'primary' : undefined}
                  />
                </div>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Assigned To
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {detailsAssignment.assignedTo} ({detailsAssignment.assignType} ·{' '}
                  {detailsAssignment.userId})
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Department
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {detailsAssignment.dept}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Assigned Date
                </p>
                <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
                  {detailsAssignment.assignedDate}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Expected Return
                </p>
                <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
                  {detailsAssignment.expectedReturn}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
              <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                Purpose &amp; Notes
              </p>
              <p className="font-title text-title-sm text-light-on-surface mt-1">
                {detailsAssignment.purpose}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                {detailsAssignment.notes}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Transfer Asset Modal */}
      <Modal
        isOpen={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        size="sm"
        title="Transfer Asset"
        footer={
          <>
            <button
              type="button"
              onClick={() => setTransferTarget(null)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-md">Cancel</span>
            </button>
            <button
              type="submit"
              form="transfer-form"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95"
            >
              <span className="font-label text-label-md">Confirm Transfer</span>
            </button>
          </>
        }
      >
        {transferTarget ? (
          <form id="transfer-form" onSubmit={handleConfirmTransfer} className="flex flex-col gap-4">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Reassign {transferTarget.assetName} ({transferTarget.assetId}) from{' '}
              {transferTarget.assignedTo}.
            </p>
            <div>
              <label htmlFor="transfer-new-user" className="block font-label text-label-md text-light-on-surface mb-1.5">
                New Assignee Name
              </label>
              <select
                id="transfer-new-user"
                required
                value={transferUser}
                onChange={(e) => setTransferUser(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                <option value="">Select new assignee</option>
                {INITIAL_USERS.filter((u) => u.status === 'Active').map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.name} ({u.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="transfer-new-dept" className="block font-label text-label-md text-light-on-surface mb-1.5">
                Target Department
              </label>
              <select
                id="transfer-new-dept"
                value={transferDept}
                onChange={(e) => setTransferDept(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                {ASSET_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Return Asset Modal */}
      <Modal
        isOpen={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        size="sm"
        title="Return Asset"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReturnTarget(null)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-md">Cancel</span>
            </button>
            <button
              type="submit"
              form="return-form"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95"
            >
              <span className="font-label text-label-md">Confirm Return</span>
            </button>
          </>
        }
      >
        {returnTarget ? (
          <form id="return-form" onSubmit={handleConfirmReturn} className="flex flex-col gap-4">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Confirm return for {returnTarget.assetName} ({returnTarget.assetId}) assigned to{' '}
              {returnTarget.assignedTo}.
            </p>
            <div>
              <label htmlFor="return-date" className="block font-label text-label-md text-light-on-surface mb-1.5">
                Return Date
              </label>
              <input
                id="return-date"
                type="date"
                required
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
            </div>
            <div>
              <label htmlFor="return-condition" className="block font-label text-label-md text-light-on-surface mb-1.5">
                Condition on Return
              </label>
              <select
                id="return-condition"
                value={returnCondition}
                onChange={(e) => setReturnCondition(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Needs Repair">Needs Repair</option>
              </select>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
