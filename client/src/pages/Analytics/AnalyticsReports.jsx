import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ASSET_CATEGORIES, ASSET_DEPARTMENTS } from '../../utils/assetHelpers';
import { exportToCsv } from '../../utils/exportCsv';
import StatCard from '../../components/common/StatCard';
import Modal from '../../components/common/Modal';
import DataTable from '../../components/tables/DataTable';

const CHART_COLORS = ['#1D4ED8', '#0EA5E9', '#10B981', '#F59E0B', '#64748B', '#8B5CF6'];
const CONDITION_COLORS = {
  New: '#10B981',
  Good: '#1D4ED8',
  Fair: '#F59E0B',
  'Needs Repair': '#EF4444',
};

const INITIAL_REPORTS = [
  {
    name: 'Q4 Department-wise Asset Audit',
    type: 'Department-wise Asset Report',
    date: '2026-11-24',
    by: 'Super Admin',
  },
  {
    name: 'Monthly Maintenance Cost Summary — Nov',
    type: 'Maintenance Cost Report',
    date: '2026-11-22',
    by: 'Super Admin',
  },
  {
    name: 'Campus Laptop Utilization Review',
    type: 'Asset Utilization Report',
    date: '2026-11-18',
    by: 'Dr. Ananya Kulkarni',
  },
  {
    name: 'Overdue Assignments & Custody Log',
    type: 'Asset Assignment Report',
    date: '2026-11-15',
    by: 'Prof. Vikram Nair',
  },
  {
    name: 'Annual Lab Equipment Condition Grade',
    type: 'Asset Condition Report',
    date: '2026-11-10',
    by: 'Dr. Meera Iyer',
  },
];

const REPORT_TEMPLATES = [
  {
    title: 'Department-wise Asset Report',
    desc: 'Allocation & value by dept',
    icon: 'domain',
    iconBg: 'bg-light-primary-container text-light-on-primary-container',
  },
  {
    title: 'Asset Utilization Report',
    desc: 'Active vs idle ratios',
    icon: 'donut_large',
    iconBg: 'bg-info-container text-on-info-container',
  },
  {
    title: 'Maintenance Cost Report',
    desc: 'Repair spend & SLA',
    icon: 'payments',
    iconBg: 'bg-warning-container text-on-warning-container',
  },
  {
    title: 'Asset Assignment Report',
    desc: 'Custody & overdue returns',
    icon: 'assignment_ind',
    iconBg: 'bg-success-container text-on-success-container',
  },
  {
    title: 'Asset Condition Report',
    desc: 'Audit grades & retirement',
    icon: 'verified',
    iconBg: 'bg-light-error-container text-light-on-error-container',
  },
];

/**
 * Analytics & Reports page recreated from analytics_reports.html using Recharts
 * and live AppContext datasets.
 */
export default function AnalyticsReports() {
  const { assets, assignments, maintenanceRequests, departments, currentUser } = useAppState();
  const toast = useToast();

  const [dateRange, setDateRange] = useState('1y');
  const [deptFilter, setDeptFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [recentReports, setRecentReports] = useState([]);
  const [previewReportTitle, setPreviewReportTitle] = useState(null);

  const deptCodes = useMemo(
    () => departments.map((d) => d.code).filter(Boolean),
    [departments]
  );

  const filteredAssets = useMemo(() => {
    const cutoff =
      dateRange === '30d'
        ? new Date(Date.now() - 30 * 86400000)
        : dateRange === '90d'
          ? new Date(Date.now() - 90 * 86400000)
          : new Date(Date.now() - 365 * 86400000);

    return assets.filter((a) => {
      const matchesDept = deptFilter === 'all' || a.dept === deptFilter;
      const matchesCat = categoryFilter === 'all' || a.category === categoryFilter;
      const d = new Date(a.purchaseDate || a.createdAt || Date.now());
      const matchesDate = Number.isNaN(d.getTime()) || d >= cutoff;
      return matchesDept && matchesCat && matchesDate;
    });
  }, [assets, deptFilter, categoryFilter, dateRange]);

  const filteredAssignments = useMemo(() => {
    const assetIds = new Set(filteredAssets.map((a) => a.id));
    return assignments.filter(
      (a) =>
        (deptFilter === 'all' || a.dept === deptFilter) &&
        (categoryFilter === 'all' || assetIds.has(a.assetId))
    );
  }, [assignments, filteredAssets, deptFilter, categoryFilter]);

  const filteredMaintenance = useMemo(() => {
    const assetIds = new Set(filteredAssets.map((a) => a.id));
    return maintenanceRequests.filter(
      (r) =>
        (deptFilter === 'all' || r.dept === deptFilter) &&
        (categoryFilter === 'all' || assetIds.has(r.assetId))
    );
  }, [maintenanceRequests, filteredAssets, deptFilter, categoryFilter]);

  const kpis = useMemo(() => {
    const totalAssets = filteredAssets.length;
    const assignedCount = filteredAssets.filter((a) => a.status === 'Assigned').length;
    const availableCount = filteredAssets.filter((a) => a.status === 'Available').length;
    const utilization = totalAssets ? Math.round((assignedCount / totalAssets) * 100) : 0;

    const totalCost = filteredMaintenance.reduce((sum, r) => {
      const numeric = Number(String(r.repairCost ?? r.actualCost ?? r.estimatedCost ?? r.cost ?? '0').replace(/[^\d.]/g, '')) || 0;
      return sum + numeric;
    }, 0);

    return {
      totalAssets,
      utilization: `${utilization}%`,
      totalCost: `₹${totalCost.toLocaleString('en-IN')}`,
      availableCount,
    };
  }, [filteredAssets, filteredMaintenance]);

  const categoryChartData = useMemo(() => {
    const map = {};
    filteredAssets.forEach((a) => {
      map[a.category] = (map[a.category] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredAssets]);

  const deptChartData = useMemo(() => {
    const map = {};
    filteredAssets.forEach((a) => {
      const code = a.dept || 'OTHER';
      map[code] = (map[code] || 0) + 1;
    });
    return Object.entries(map).map(([dept, assetsCount]) => ({
      dept,
      assets: assetsCount,
    }));
  }, [filteredAssets]);

  const acquisitionTrendData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const map = {};
    filteredAssets.forEach((a) => {
      const d = new Date(a.purchaseDate || a.createdAt || Date.now());
      const label = Number.isNaN(d.getTime())
        ? 'Current'
        : `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      map[label] = (map[label] || 0) + 1;
    });
    const entries = Object.entries(map);
    return entries.length > 0
      ? entries.map(([month, added]) => ({ month, added }))
      : [{ month: 'Current', added: 0 }];
  }, [filteredAssets]);

  const conditionChartData = useMemo(() => {
    const map = {};
    filteredAssets.forEach((a) => {
      map[a.condition] = (map[a.condition] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredAssets]);

  const maintenanceTrendData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const map = {};
    filteredMaintenance.forEach((r) => {
      const d = new Date(r.reportedDate || r.createdAt || Date.now());
      const label = Number.isNaN(d.getTime())
        ? 'Current'
        : `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      if (!map[label]) map[label] = { month: label, reported: 0, completed: 0 };
      map[label].reported += 1;
      if (r.status === 'Completed') map[label].completed += 1;
    });
    const values = Object.values(map);
    return values.length > 0 ? values : [{ month: 'Current', reported: 0, completed: 0 }];
  }, [filteredMaintenance]);

  const assignmentStatusData = useMemo(() => {
    return [
      {
        status: 'Active',
        count: filteredAssignments.filter((a) => a.status === 'Active').length,
      },
      {
        status: 'Pending',
        count: filteredAssignments.filter((a) => a.status === 'Pending').length,
      },
      {
        status: 'Returned',
        count: filteredAssignments.filter((a) => a.status === 'Returned').length,
      },
      {
        status: 'Overdue',
        count: filteredAssignments.filter((a) => a.status === 'Overdue').length,
      },
    ];
  }, [filteredAssignments]);

  const departmentSummaryRows = useMemo(() => {
    const activeDeptCodes = deptCodes.length > 0 ? deptCodes : Array.from(new Set(filteredAssets.map((a) => a.dept).filter(Boolean)));
    return activeDeptCodes.filter((d) => deptFilter === 'all' || d === deptFilter).map((dept) => {
      const deptAssets = filteredAssets.filter((a) => a.dept === dept);
      const assigned = deptAssets.filter((a) => a.status === 'Assigned').length;
      const util = deptAssets.length ? Math.round((assigned / deptAssets.length) * 100) : 0;
      const maintCost = filteredMaintenance
        .filter((r) => r.dept === dept)
        .reduce((sum, r) => {
          const val = Number(String(r.repairCost ?? r.actualCost ?? r.estimatedCost ?? r.cost ?? '0').replace(/[^\d.]/g, '')) || 0;
          return sum + val;
        }, 0);
      return {
        dept,
        assets: deptAssets.length,
        utilization: `${util}%`,
        maintCost: `₹${maintCost.toLocaleString('en-IN')}`,
      };
    });
  }, [deptCodes, filteredAssets, filteredMaintenance, deptFilter]);

  const handleGenerateCustomReport = () => {
    const scope = deptFilter === 'all' ? 'Campus-Wide' : deptFilter;
    const newReport = {
      name: `${scope} Summary Report`,
      type: 'Department-wise Asset Report',
      date: new Date().toISOString().slice(0, 10),
      by: currentUser?.name || 'Administrator',
    };
    setRecentReports((prev) => [newReport, ...prev]);
    setPreviewReportTitle(newReport.name);
    toast.success(`Generated "${newReport.name}".`);
  };

  const handleExportReportCsv = (reportName) => {
    exportToCsv({
      filename: `${String(reportName || 'campus-analytics')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}.csv`,
      headers: ['Department', 'Assets', 'Utilization', 'Maintenance Cost'],
      rows: departmentSummaryRows.map((r) => [r.dept, r.assets, r.utilization, r.maintCost]),
    });
    toast.success(`Exported CSV for "${reportName}".`);
  };

  const reportColumns = [
    {
      key: 'name',
      label: 'Report Name',
      render: (r) => <span className="font-title text-title-sm text-light-on-surface">{r.name}</span>,
    },
    {
      key: 'type',
      label: 'Report Type',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
          {r.type}
        </span>
      ),
    },
    {
      key: 'date',
      label: 'Generated Date',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
          {r.date}
        </span>
      ),
    },
    {
      key: 'by',
      label: 'Generated By',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">{r.by}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPreviewReportTitle(r.name)}
            aria-label={`Preview ${r.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              visibility
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleExportReportCsv(r.name)}
            aria-label={`Export ${r.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.print) window.print();
              toast.info(`Prepared print view for "${r.name}".`);
            }}
            aria-label={`Print ${r.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              print
            </span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Filter Bar */}
      <section className="space-y-4">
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
              <span className="text-light-on-surface font-medium">Analytics &amp; Reports</span>
            </nav>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Analytics &amp; Reports
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Actionable insights into campus assets, departments, assignments, and maintenance spend.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateCustomReport}
            className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary inline-flex items-center gap-1.5 font-label text-label-lg shrink-0 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              summarize
            </span>
            <span>Generate Report</span>
          </button>
        </div>

        {/* Global Analytics Filter Bar */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-xs flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label
              htmlFor="filter-date-range"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Date Range:
            </label>
            <select
              id="filter-date-range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="6m">Last 6 Months</option>
              <option value="1y">Academic Year 2026</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="filter-department"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Department:
            </label>
            <select
              id="filter-department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              <option value="all">All Departments</option>
              {(deptCodes.length > 0 ? deptCodes : ASSET_DEPARTMENTS).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="filter-category"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Asset Category:
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              <option value="all">All Categories</option>
              {ASSET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Assets"
          value={kpis.totalAssets}
          icon="inventory_2"
          iconTone="primary"
          metaText="Filtered inventory"
        />
        <StatCard
          title="Asset Utilization"
          value={kpis.utilization}
          icon="donut_large"
          iconTone="info"
          metaText="Assigned ratio"
        />
        <StatCard
          title="Maintenance Cost"
          value={kpis.totalCost}
          icon="payments"
          iconTone="warning"
          metaText="Service spend"
        />
        <StatCard
          title="Available Assets"
          value={kpis.availableCount}
          icon="check_circle"
          iconTone="success"
          metaText="Ready to assign"
          metaTone="success"
        />
      </div>

      {/* 6 Interactive Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Asset Distribution by Category */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              Asset Distribution by Category
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Share of {filteredAssets.length} tracked campus assets
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryChartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {categoryChartData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 2: Department-wise Assets */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              Department-wise Assets
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Asset allocation across academic &amp; central units
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="dept" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="assets" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 3: Monthly Asset Acquisition */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              Monthly Asset Acquisition
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Equipment onboarding trend in 2026
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={acquisitionTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="added"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 4: Asset Condition Overview */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              Asset Condition Overview
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Physical health breakdown from latest audits
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={conditionChartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {conditionChartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={CONDITION_COLORS[entry.name] || CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 5: Maintenance Requests Trend */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              Maintenance Requests Trend
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Monthly reported vs resolved service tickets
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={maintenanceTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="reported"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 6: Assignment Status */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              Assignment Status
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Active, pending return, returned, and overdue counts
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={assignmentStatusData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="status" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {assignmentStatusData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* Standard Report Sections */}
      <section className="space-y-3">
        <div>
          <h2 className="font-title text-title-lg text-light-on-surface">
            Standard Report Sections
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Click any report template to preview live metrics, export CSV, or open print view.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REPORT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => setPreviewReportTitle(tpl.title)}
              className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-xs hover:shadow-md hover:border-light-primary/50 transition-all space-y-2"
            >
              <div className={`w-8 h-8 rounded flex items-center justify-center ${tpl.iconBg}`}>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {tpl.icon}
                </span>
              </div>
              <p className="font-title text-title-sm text-light-on-surface">{tpl.title}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">{tpl.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Reports Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-title text-title-lg text-light-on-surface">Recent Reports</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Generated campus audit, cost, and utilization exports.
          </p>
        </div>

        <div className="hidden md:block">
          <DataTable
            columns={reportColumns}
            data={recentReports}
            keyExtractor={(r, idx) => `${r.name}-${idx}`}
          />
        </div>

        <div className="md:hidden space-y-3">
          {recentReports.map((r, idx) => (
            <div
              key={`${r.name}-${idx}`}
              className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant space-y-2"
            >
              <p className="font-title text-title-sm text-light-on-surface">{r.name}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {r.type} · {r.date}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {r.by}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewReportTitle(r.name)}
                    aria-label="Preview"
                    className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest"
                  >
                    <span className="material-symbols-outlined text-[16px]">visibility</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportReportCsv(r.name)}
                    aria-label="Export"
                    className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Report Preview Modal */}
      <Modal
        isOpen={Boolean(previewReportTitle)}
        onClose={() => setPreviewReportTitle(null)}
        title={previewReportTitle || 'Report Preview'}
        subtitle={`Generated 2026-11-25 • Scope: ${deptFilter === 'all' ? 'All Departments' : deptFilter}`}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.print) window.print();
                toast.info('Print view opened.');
              }}
              className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              <span>Print View</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportReportCsv(previewReportTitle)}
              className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary inline-flex items-center gap-1.5 font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Export CSV</span>
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">Total Assets</p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums">
                {kpis.totalAssets}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">Utilization</p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums">
                {kpis.utilization}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Maintenance Spend
              </p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums">
                {kpis.totalCost}
              </p>
            </div>
          </div>

          <div className="rounded-md border border-light-outline-variant overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Department
                  </th>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Assets
                  </th>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Utilization
                  </th>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Maint. Cost
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                {departmentSummaryRows.map((row) => (
                  <tr key={row.dept}>
                    <td className="px-3 py-2">{row.dept}</td>
                    <td className="px-3 py-2 tabular-nums">{row.assets}</td>
                    <td className="px-3 py-2 tabular-nums">{row.utilization}</td>
                    <td className="px-3 py-2 tabular-nums">{row.maintCost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </div>
  );
}
