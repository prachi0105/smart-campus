import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ASSET_DEPARTMENTS } from '../../utils/assetHelpers';
import {
  HISTORY_EVENT_TYPES,
  getHistoryBadgeTone,
} from '../../utils/historyHelpers';
import { exportToCsv } from '../../utils/exportCsv';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import DataTable from '../../components/tables/DataTable';

const PAGE_SIZE = 8;

/**
 * Asset History page recreated from asset_history.html, powered by live cross-module
 * lifecycle events in AppContext.
 */
export default function AssetHistory() {
  const { globalSearch, assets, historyEvents } = useAppState();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedTimelineAssetId, setSelectedTimelineAssetId] = useState(
    assets[0]?.id || 'AST-2041'
  );
  const [detailsEventId, setDetailsEventId] = useState(null);
  const timelineRef = useRef(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(
    effectiveQuery ||
      typeFilter !== 'all' ||
      deptFilter !== 'all' ||
      userFilter !== 'all' ||
      dateFrom ||
      dateTo
  );

  const uniqueUsers = useMemo(() => {
    const set = new Set(historyEvents.map((e) => e.performedBy).filter(Boolean));
    return Array.from(set);
  }, [historyEvents]);

  const kpis = useMemo(() => {
    const total = historyEvents.length;
    const assigned = historyEvents.filter((e) => e.type === 'Asset Assigned').length;
    const transfers = historyEvents.filter((e) => e.type === 'Asset Transferred').length;
    const maintenance = historyEvents.filter((e) =>
      ['Maintenance Started', 'Maintenance Completed', 'Maintenance Rejected'].includes(e.type)
    ).length;
    return {
      total,
      assigned,
      assignedPct: total ? ((assigned / total) * 100).toFixed(1) : '0.0',
      transfers,
      maintenance,
    };
  }, [historyEvents]);

  const filteredEvents = useMemo(() => {
    return historyEvents.filter((ev) => {
      const matchesQuery =
        !effectiveQuery ||
        ev.id.toLowerCase().includes(effectiveQuery) ||
        ev.assetId.toLowerCase().includes(effectiveQuery) ||
        ev.assetName.toLowerCase().includes(effectiveQuery) ||
        ev.performedBy.toLowerCase().includes(effectiveQuery) ||
        (ev.description || '').toLowerCase().includes(effectiveQuery);
      const matchesType = typeFilter === 'all' || ev.type === typeFilter;
      const matchesDept = deptFilter === 'all' || ev.dept === deptFilter;
      const matchesUser = userFilter === 'all' || ev.performedBy === userFilter;
      const matchesFrom = !dateFrom || ev.date >= dateFrom;
      const matchesTo = !dateTo || ev.date <= dateTo;
      return (
        matchesQuery &&
        matchesType &&
        matchesDept &&
        matchesUser &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [historyEvents, effectiveQuery, typeFilter, deptFilter, userFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedEvents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredEvents.slice(start, start + PAGE_SIZE);
  }, [filteredEvents, safePage]);

  const selectedTimelineAsset = useMemo(
    () => assets.find((a) => a.id === selectedTimelineAssetId) || assets[0] || null,
    [assets, selectedTimelineAssetId]
  );

  const timelineEvents = useMemo(
    () => historyEvents.filter((ev) => ev.assetId === selectedTimelineAssetId),
    [historyEvents, selectedTimelineAssetId]
  );

  const detailsEvent = useMemo(
    () => historyEvents.find((ev) => ev.id === detailsEventId) || null,
    [historyEvents, detailsEventId]
  );

  const handleClearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setDeptFilter('all');
    setUserFilter('all');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  const handleSelectAssetTimeline = (assetId) => {
    setSelectedTimelineAssetId(assetId);
    timelineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleExportCsv = () => {
    exportToCsv({
      filename: 'asset-history-audit.csv',
      headers: [
        'Activity ID',
        'Asset ID',
        'Asset Name',
        'Activity Type',
        'Performed By',
        'Previous Value',
        'New Value',
        'Department',
        'Date & Time',
        'Related ID',
        'Description',
      ],
      rows: filteredEvents.map((ev) => [
        ev.id,
        ev.assetId,
        ev.assetName,
        ev.type,
        ev.performedBy,
        ev.prevValue,
        ev.newValue,
        ev.dept,
        ev.datetime,
        ev.relatedId || '',
        ev.description || '',
      ]),
    });
    toast.success(`Exported ${filteredEvents.length} audit history record(s).`);
  };

  const columns = [
    {
      key: 'id',
      label: 'Act ID',
      render: (ev) => (
        <span className="font-mono text-mono-sm text-light-on-surface whitespace-nowrap">
          {ev.id}
        </span>
      ),
    },
    {
      key: 'assetId',
      label: 'Asset ID',
      render: (ev) => (
        <button
          type="button"
          onClick={() => handleSelectAssetTimeline(ev.assetId)}
          className="font-mono text-mono-sm text-light-primary hover:underline whitespace-nowrap"
          title="Inspect asset timeline"
        >
          {ev.assetId}
        </button>
      ),
    },
    {
      key: 'assetName',
      label: 'Asset Name',
      render: (ev) => (
        <span className="font-title text-title-sm text-light-on-surface whitespace-nowrap">
          {ev.assetName}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'Activity Type',
      render: (ev) => <StatusBadge label={ev.type} tone={getHistoryBadgeTone(ev.type)} />,
    },
    {
      key: 'performedBy',
      label: 'Performed By',
      render: (ev) => (
        <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
          {ev.performedBy}
        </span>
      ),
    },
    {
      key: 'prevValue',
      label: 'Previous',
      render: (ev) => (
        <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
          {ev.prevValue}
        </span>
      ),
    },
    {
      key: 'newValue',
      label: 'New Value',
      render: (ev) => (
        <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
          {ev.newValue}
        </span>
      ),
    },
    {
      key: 'dept',
      label: 'Dept',
      render: (ev) => (
        <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
          {ev.dept}
        </span>
      ),
    },
    {
      key: 'datetime',
      label: 'Date & Time',
      render: (ev) => (
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
          {ev.datetime}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Details',
      align: 'right',
      render: (ev) => (
        <button
          type="button"
          onClick={() => setDetailsEventId(ev.id)}
          aria-label={`View details for ${ev.id}`}
          className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            visibility
          </span>
        </button>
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
            <span className="text-light-on-surface font-medium">Asset History</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Asset History
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Track every asset activity, movement and status change across campus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Export History (CSV)</span>
          </button>
        </div>
      </div>

      {/* Overview Cards (4 KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Activities"
          value={kpis.total}
          icon="history"
          iconTone="primary"
          metaText="Verified audit log"
        />
        <StatCard
          title="Assignments"
          value={kpis.assigned}
          icon="assignment_ind"
          iconTone="info"
          metaText={`${kpis.assignedPct}% of events`}
        />
        <StatCard
          title="Transfers"
          value={kpis.transfers}
          icon="swap_horiz"
          iconTone="success"
          metaText="Cross-dept & reassignments"
        />
        <StatCard
          title="Maintenance Events"
          value={kpis.maintenance}
          icon="build"
          iconTone="warning"
          metaText="Service lifecycle logs"
        />
      </div>

      {/* Audit Trail Table & Filters */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-xs overflow-hidden">
        <div className="p-4 border-b border-light-outline-variant flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="w-full lg:max-w-sm">
              <SearchBar
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setCurrentPage(1);
                }}
                placeholder="Search by Asset ID, Name, or User..."
                ariaLabel="Search asset history"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FilterDropdown
                label="Activity Type"
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'all', label: 'All Activity Types' },
                  ...HISTORY_EVENT_TYPES.map((t) => ({ value: t, label: t })),
                ]}
              />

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
                label="User"
                value={userFilter}
                onChange={(val) => {
                  setUserFilter(val);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'all', label: 'All Users' },
                  ...uniqueUsers.map((u) => ({ value: u, label: u })),
                ]}
              />

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter from date"
                className="h-9 px-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter to date"
                className="h-9 px-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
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
        </div>

        {filteredEvents.length === 0 ? (
          <EmptyState
            icon="history_toggle_off"
            title="No audit records match your filters"
            description="Try adjusting your search, activity type, department, or date range."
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
                rows={pagedEvents}
                keyExtractor={(ev) => ev.id}
              />
            </div>

            <div className="md:hidden p-4 space-y-3">
              {pagedEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => handleSelectAssetTimeline(ev.assetId)}
                        className="font-title text-title-sm text-light-on-surface hover:text-light-primary truncate text-left"
                      >
                        {ev.assetName} ({ev.assetId})
                      </button>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                        {ev.performedBy} · {ev.dept}
                      </p>
                    </div>
                    <StatusBadge label={ev.type} tone={getHistoryBadgeTone(ev.type)} />
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {ev.prevValue} → {ev.newValue}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      {ev.datetime}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailsEventId(ev.id)}
                      aria-label={`View details for ${ev.id}`}
                      className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        visibility
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredEvents.length}
              pageSize={PAGE_SIZE}
              itemLabel="activities"
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </section>

      {/* Interactive Asset Chronological Timeline */}
      <section
        ref={timelineRef}
        aria-label="Asset Chronological Timeline"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                timeline
              </span>
            </div>
            <div>
              <h2 className="font-title text-title-md text-light-on-surface">
                Asset Timeline — {selectedTimelineAssetId}
                {selectedTimelineAsset ? ` (${selectedTimelineAsset.name})` : ''}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Click any Asset ID in the audit table above or switch assets to inspect its lifecycle.
              </p>
            </div>
          </div>

          <select
            value={selectedTimelineAssetId}
            onChange={(e) => setSelectedTimelineAssetId(e.target.value)}
            aria-label="Select asset for timeline"
            className="h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
          >
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.id} — {asset.name}
              </option>
            ))}
          </select>
        </div>

        {selectedTimelineAsset && (
          <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-x-5 gap-y-1 font-body text-body-sm text-light-on-surface-variant">
              <span>
                <strong className="text-light-on-surface">Category:</strong> {selectedTimelineAsset.category}
              </span>
              <span>
                <strong className="text-light-on-surface">Department:</strong> {selectedTimelineAsset.dept}
              </span>
              <span>
                <strong className="text-light-on-surface">Location:</strong> {selectedTimelineAsset.location}
              </span>
              <span>
                <strong className="text-light-on-surface">Purchased:</strong> {selectedTimelineAsset.purchaseDate}
              </span>
            </div>
            <StatusBadge label={selectedTimelineAsset.status} />
          </div>
        )}

        {timelineEvents.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant py-4">
            No lifecycle events recorded yet for {selectedTimelineAssetId}. Actions taken in Inventory, Assignments, QR Tracking, or Maintenance will appear here automatically.
          </p>
        ) : (
          <ol className="relative border-l-2 border-light-outline-variant ml-3 pl-5 space-y-4">
            {timelineEvents.map((ev) => (
              <li key={ev.id} className="relative">
                <span className="absolute -left-[27px] top-2 w-3 h-3 rounded-full bg-light-primary ring-4 ring-light-surface-container-lowest" />
                <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge label={ev.type} tone={getHistoryBadgeTone(ev.type)} />
                      {ev.relatedId && (
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          Ref: {ev.relatedId}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {ev.datetime} · {ev.performedBy}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface">
                    {ev.description || `${ev.prevValue} → ${ev.newValue}`}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {ev.prevValue} → {ev.newValue}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Activity Details Modal */}
      <Modal
        isOpen={Boolean(detailsEvent)}
        onClose={() => setDetailsEventId(null)}
        title="Audit Activity Details"
        subtitle={detailsEvent?.id}
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetailsEventId(null)}
              className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                const targetId = detailsEvent?.assetId;
                setDetailsEventId(null);
                if (targetId) handleSelectAssetTimeline(targetId);
              }}
              className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary font-label text-label-lg"
            >
              View Asset Timeline
            </button>
          </>
        }
      >
        {detailsEvent && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Asset
                </p>
                <p className="font-title text-title-sm text-light-on-surface mt-0.5">
                  {detailsEvent.assetName} ({detailsEvent.assetId})
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Activity Type
                </p>
                <div className="mt-1">
                  <StatusBadge
                    label={detailsEvent.type}
                    tone={getHistoryBadgeTone(detailsEvent.type)}
                  />
                </div>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Performed By
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {detailsEvent.performedBy}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Department
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {detailsEvent.dept}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Previous Value
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  {detailsEvent.prevValue}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  New Value
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {detailsEvent.newValue}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Timestamp &amp; Audit Note
                </p>
                {detailsEvent.isSeed && (
                  <span className="px-2 py-0.5 rounded bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                    Sample Seed Record
                  </span>
                )}
              </div>
              <p className="font-mono text-mono-sm text-light-on-surface">
                {detailsEvent.datetime}
                {detailsEvent.relatedId ? ` • Ref: ${detailsEvent.relatedId}` : ''}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {detailsEvent.description}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
