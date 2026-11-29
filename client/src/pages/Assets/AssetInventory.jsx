import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { exportToCsv } from '../../utils/exportCsv';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  ASSET_DEPARTMENTS,
  ASSET_STATUSES,
  INITIAL_ASSETS,
  getCategoryIcon,
} from '../../utils/assetHelpers';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataTable from '../../components/tables/DataTable';
import AssetFormModal from '../../components/modals/AssetFormModal';
import AssetDetailsModal from '../../components/modals/AssetDetailsModal';

const PAGE_SIZE = 6;

/**
 * Asset Inventory page accurately recreated from asset_inventory.html.
 */
export default function AssetInventory() {
  const {
    globalSearch,
    assets,
    setAssets,
    createAsset,
    updateAsset,
    deleteAsset,
    logAssetEvent,
  } = useAppState();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [detailsAsset, setDetailsAsset] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(
    effectiveQuery ||
      categoryFilter !== 'all' ||
      deptFilter !== 'all' ||
      conditionFilter !== 'all' ||
      statusFilter !== 'all'
  );

  const nextAssetId = useMemo(() => {
    const maxNum = assets.reduce((max, a) => {
      const code = a.assetCode || a.id || '';
      const match = String(code).match(/^AST-(\d+)$/i);
      if (match) {
        const n = parseInt(match[1], 10);
        return Math.max(max, Number.isNaN(n) ? 2000 : n);
      }
      return max;
    }, 2041);
    return `AST-${maxNum + 1}`;
  }, [assets]);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      const matchesQuery =
        !effectiveQuery ||
        [a.id, a.name, a.serial, a.brand, a.model, a.location]
          .join(' ')
          .toLowerCase()
          .includes(effectiveQuery);
      const matchesCategory = categoryFilter === 'all' || a.category === categoryFilter;
      const matchesDept = deptFilter === 'all' || a.dept === deptFilter;
      const matchesCondition = conditionFilter === 'all' || a.condition === conditionFilter;
      const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
      return (
        matchesQuery &&
        matchesCategory &&
        matchesDept &&
        matchesCondition &&
        matchesStatus
      );
    });
  }, [assets, effectiveQuery, categoryFilter, deptFilter, conditionFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedAssets = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAssets.slice(start, start + PAGE_SIZE);
  }, [filteredAssets, safePage]);

  const kpis = useMemo(() => {
    const total = 2450 + (assets.length - INITIAL_ASSETS.length);
    const availDelta =
      assets.filter((a) => a.status === 'Available').length -
      INITIAL_ASSETS.filter((a) => a.status === 'Available').length;
    const assignedDelta =
      assets.filter((a) => a.status === 'Assigned').length -
      INITIAL_ASSETS.filter((a) => a.status === 'Assigned').length;
    const maintDelta =
      assets.filter((a) => a.status === 'Under Maintenance').length -
      INITIAL_ASSETS.filter((a) => a.status === 'Under Maintenance').length;

    const available = 1820 + availDelta;
    const assigned = 520 + assignedDelta;
    const maintenance = 110 + maintDelta;

    return {
      total,
      available,
      availablePct: total ? ((available / total) * 100).toFixed(1) : '0.0',
      assigned,
      assignedPct: total ? ((assigned / total) * 100).toFixed(1) : '0.0',
      maintenance,
      maintenancePct: total ? ((maintenance / total) * 100).toFixed(1) : '0.0',
    };
  }, [assets]);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setDeptFilter('all');
    setConditionFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const handleSubmitForm = async (data) => {
    const icon = getCategoryIcon(data.category);
    if (editingAsset) {
      try {
        const targetId = editingAsset._id || editingAsset.id;
        if (updateAsset) {
          await updateAsset(targetId, data);
        } else {
          setAssets((prev) =>
            prev.map((a) =>
              a.id === editingAsset.id
                ? {
                    ...a,
                    ...data,
                    icon,
                    imageName: data.imageName === 'No image attached' ? a.imageName : data.imageName,
                  }
                : a
            )
          );
        }

        if (editingAsset.status !== data.status && data.status === 'Retired') {
          logAssetEvent({
            assetId: editingAsset.id,
            assetName: data.name,
            type: 'Asset Retired',
            description: `Asset marked Retired (${data.condition}).`,
            prevValue: editingAsset.status,
            newValue: 'Retired',
            dept: data.dept,
          });
        } else if (editingAsset.dept !== data.dept || editingAsset.location !== data.location) {
          logAssetEvent({
            assetId: editingAsset.id,
            assetName: data.name,
            type: 'Asset Transferred',
            description: `Moved to ${data.dept} (${data.location}).`,
            prevValue: `${editingAsset.dept} (${editingAsset.location})`,
            newValue: `${data.dept} (${data.location})`,
            dept: data.dept,
          });
        } else {
          logAssetEvent({
            assetId: editingAsset.id,
            assetName: data.name,
            type: 'Asset Updated',
            description: `Updated asset metadata (${data.condition}, ${data.status}).`,
            prevValue: `${editingAsset.status} · ${editingAsset.condition}`,
            newValue: `${data.status} · ${data.condition}`,
            dept: data.dept,
          });
        }

        toast.success(`Updated asset "${data.name}" (${editingAsset.id}).`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to update asset');
      }
    } else {
      const duplicateSerial = assets.some(
        (a) => a.serial && a.serial.toLowerCase() === (data.serial || '').toLowerCase()
      );
      if (duplicateSerial) {
        toast.error(`Serial number ${data.serial} already exists in inventory.`);
        return;
      }
      try {
        let created = null;
        if (createAsset) {
          created = await createAsset({ ...data, icon });
        } else {
          const newAsset = { ...data, icon };
          setAssets((prev) => [newAsset, ...prev]);
        }
        logAssetEvent({
          assetId: data.id,
          assetName: data.name,
          type: 'Asset Created',
          description: `Registered ${data.brand} ${data.model} in ${data.dept} (${data.location}).`,
          prevValue: '—',
          newValue: `Registered (${data.status})`,
          dept: data.dept,
        });
        setCurrentPage(1);
        toast.success(`Registered "${data.name}" (${data.id}) in Asset Inventory.`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to create asset');
      }
    }
    setFormOpen(false);
    setEditingAsset(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteAsset) {
        await deleteAsset(deleteTarget._id || deleteTarget.id);
      } else {
        setAssets((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      }
      if (detailsAsset?.id === deleteTarget.id || detailsAsset?._id === deleteTarget._id) {
        setDetailsAsset(null);
      }
      toast.success(`Removed "${deleteTarget.name}" (${deleteTarget.id}) from Asset Inventory.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to delete asset');
    }
    setDeleteTarget(null);
  };

  const handleExportCsv = () => {
    exportToCsv({
      filename: 'campus-assets.csv',
      headers: [
        { key: 'id', label: 'Asset ID' },
        { key: 'name', label: 'Asset Name' },
        { key: 'category', label: 'Category' },
        { key: 'brand', label: 'Brand' },
        { key: 'model', label: 'Model' },
        { key: 'serial', label: 'Serial Number' },
        { key: 'dept', label: 'Department' },
        { key: 'location', label: 'Location' },
        { key: 'purchaseDate', label: 'Purchase Date' },
        { key: 'cost', label: 'Purchase Cost' },
        { key: 'warranty', label: 'Warranty Expiry' },
        { key: 'condition', label: 'Condition' },
        { key: 'status', label: 'Status' },
      ],
      rows: filteredAssets,
    });
    toast.success(`Exported ${filteredAssets.length} asset records to CSV.`);
  };

  const columns = [
    {
      key: 'id',
      label: 'Asset ID',
      render: (a) => <span className="font-mono text-mono-sm text-light-on-surface">{a.id}</span>,
    },
    {
      key: 'name',
      label: 'Asset Name',
      render: (a) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {a.icon}
            </span>
          </div>
          <div>
            <p className="font-title text-title-sm text-light-on-surface">{a.name}</p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">{a.serial}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (a) => (
        <span className="font-body text-body-sm text-light-on-surface-variant">{a.category}</span>
      ),
    },
    {
      key: 'dept',
      label: 'Dept',
      render: (a) => (
        <span className="font-body text-body-sm text-light-on-surface">{a.dept}</span>
      ),
    },
    {
      key: 'location',
      label: 'Location',
      render: (a) => (
        <span className="font-body text-body-sm text-light-on-surface-variant">{a.location}</span>
      ),
    },
    {
      key: 'purchaseDate',
      label: 'Purchased',
      render: (a) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {a.purchaseDate}
        </span>
      ),
    },
    {
      key: 'condition',
      label: 'Condition',
      render: (a) => <StatusBadge label={a.condition} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => <StatusBadge label={a.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setDetailsAsset(a)}
            aria-label={`View ${a.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              visibility
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAsset(a);
              setFormOpen(true);
            }}
            aria-label={`Edit ${a.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(a)}
            aria-label={`Delete ${a.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete
            </span>
          </button>
        </div>
      ),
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
            <span className="font-label text-label-md text-light-primary">Asset Inventory</span>
          </nav>
          <h2 className="font-headline text-headline-lg text-light-on-surface">Asset Inventory</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage, monitor and track all campus assets from one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              download
            </span>
            <span className="font-label text-label-lg">Export Assets</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingAsset(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">Add New Asset</span>
          </button>
        </div>
      </section>

      {/* Overview Cards (4 KPIs) */}
      <section aria-label="Asset Inventory Overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <StatCard
            title="Total Assets"
            value={kpis.total.toLocaleString()}
            icon="inventory_2"
            iconTone="primary"
            metaText="+42 this month"
            metaIcon="trending_up"
            metaTone="success"
          />
          <StatCard
            title="Available Assets"
            value={kpis.available.toLocaleString()}
            icon="check_circle"
            iconTone="success"
            metaText={`${kpis.availablePct}% ready`}
            metaTone="muted"
          />
          <StatCard
            title="Assigned Assets"
            value={kpis.assigned.toLocaleString()}
            icon="assignment_ind"
            iconTone="info"
            metaText={`${kpis.assignedPct}% in use`}
            metaTone="muted"
          />
          <StatCard
            title="Under Maintenance"
            value={kpis.maintenance.toLocaleString()}
            icon="build"
            iconTone="warning"
            metaText={`${kpis.maintenancePct}% active`}
            metaTone="muted"
          />
        </div>
      </section>

      {/* Asset Directory & Filters */}
      <section aria-label="Campus Asset Registry">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          {/* Toolbar */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            <SearchBar
              id="asset-search"
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              ariaLabel="Search by asset name, asset ID, or serial number"
              placeholder="Search by asset name, ID, or serial..."
              className="flex-1 max-w-md"
            />

            <div className="flex flex-wrap items-center gap-2">
              <FilterDropdown
                id="asset-category-filter"
                value={categoryFilter}
                onChange={(val) => {
                  setCategoryFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Categories"
                options={ASSET_CATEGORIES}
              />
              <FilterDropdown
                id="asset-dept-filter"
                value={deptFilter}
                onChange={(val) => {
                  setDeptFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Departments"
                options={ASSET_DEPARTMENTS}
              />
              <FilterDropdown
                id="asset-condition-filter"
                value={conditionFilter}
                onChange={(val) => {
                  setConditionFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Conditions"
                options={ASSET_CONDITIONS}
              />
              <FilterDropdown
                id="asset-status-filter"
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Status"
                options={ASSET_STATUSES}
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

          {pagedAssets.length === 0 ? (
            <EmptyState
              icon="inventory_2"
              title="No assets match your filters"
              description="Try adjusting your search query or clearing active filters."
              actionLabel="Clear Filters"
              onAction={clearFilters}
            />
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="md:hidden flex flex-col gap-3">
                {pagedAssets.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            {a.icon}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-title text-title-sm text-light-on-surface truncate">
                            {a.name}
                          </p>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                            {a.id} · {a.dept}
                          </p>
                        </div>
                      </div>
                      <StatusBadge label={a.status} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2 px-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-center">
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Category
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface truncate">
                          {a.category}
                        </p>
                      </div>
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Location
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface truncate">
                          {a.location}
                        </p>
                      </div>
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Condition
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface truncate">
                          {a.condition}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant">
                      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {a.purchaseDate}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailsAsset(a)}
                          aria-label={`View ${a.name}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            visibility
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAsset(a);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${a.name}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(a)}
                          aria-label={`Delete ${a.name}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container/40"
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

              {/* Desktop/Tablet Table (>= md) */}
              <div className="hidden md:block">
                <DataTable
                  columns={columns}
                  rows={pagedAssets}
                  minWidthClass="min-w-[920px]"
                  onRowClick={(a) => setDetailsAsset(a)}
                />
              </div>
            </>
          )}

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredAssets.length}
            pageSize={PAGE_SIZE}
            itemLabel="assets"
            onPageChange={setCurrentPage}
          />
        </article>
      </section>

      <AssetFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingAsset(null);
        }}
        onSubmit={handleSubmitForm}
        initialAsset={editingAsset}
        nextAssetId={nextAssetId}
      />

      <AssetDetailsModal
        asset={detailsAsset}
        onClose={() => setDetailsAsset(null)}
        onEdit={(a) => {
          setDetailsAsset(null);
          setEditingAsset(a);
          setFormOpen(true);
        }}
      />

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Asset"
        message={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.name} (${deleteTarget.id}) from the campus inventory?`
            : ''
        }
        confirmLabel="Delete Asset"
        variant="danger"
      />
    </>
  );
}
