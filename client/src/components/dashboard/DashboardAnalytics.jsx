import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppState } from '../../context/AppContext';

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#0F172A',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
};

/**
 * Three-column analytics visualizations derived from live MongoDB AppContext collections.
 */
export default function DashboardAnalytics() {
  const { assets, maintenanceRequests } = useAppState();

  const totalAssets = assets.length;

  const statusChartData = useMemo(() => {
    const counts = {
      Available: assets.filter((a) => a.status === 'Available').length,
      Assigned: assets.filter((a) => a.status === 'Assigned').length,
      Maint: assets.filter((a) => a.status === 'Under Maintenance').length,
      Damaged: assets.filter((a) => a.status === 'Damaged' || a.condition === 'Needs Repair').length,
    };
    const pct = (n) => (totalAssets > 0 ? Math.round((n / totalAssets) * 100) : 0);

    return [
      {
        name: 'Available',
        value: counts.Available,
        legendText: `${counts.Available} (${pct(counts.Available)}%)`,
        color: '#15803D',
        dotClass: 'bg-success',
      },
      {
        name: 'Assigned',
        value: counts.Assigned,
        legendText: `${counts.Assigned} (${pct(counts.Assigned)}%)`,
        color: '#1D4ED8',
        dotClass: 'bg-light-primary',
      },
      {
        name: 'Maint.',
        value: counts.Maint,
        legendText: `${counts.Maint} (${pct(counts.Maint)}%)`,
        color: '#B45309',
        dotClass: 'bg-warning',
      },
      {
        name: 'Damaged',
        value: counts.Damaged,
        legendText: `${counts.Damaged} (${pct(counts.Damaged)}%)`,
        color: '#B91C1C',
        dotClass: 'bg-light-error',
      },
    ];
  }, [assets, totalAssets]);

  const deptChartData = useMemo(() => {
    const counts = {};
    assets.forEach((a) => {
      const code = a.dept || 'OTHER';
      counts[code] = (counts[code] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) return [{ dept: 'None', count: 0, opacity: 0.4 }];
    return sorted.map(([dept, count], idx) => ({
      dept,
      count,
      opacity: Math.max(0.45, 1 - idx * 0.12),
    }));
  }, [assets]);

  const topDeptSummary = useMemo(() => {
    if (!deptChartData.length || deptChartData[0].count === 0) {
      return { label: 'No assets tracked', pct: '0%' };
    }
    const top = deptChartData[0];
    const pct = totalAssets > 0 ? ((top.count / totalAssets) * 100).toFixed(1) : '0';
    return { label: `Highest allocation: ${top.dept}`, pct: `${pct}%` };
  }, [deptChartData, totalAssets]);

  const expenditureData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const map = {};
    maintenanceRequests.forEach((r) => {
      const dateVal = r.completionDate || r.reportedDate || r.createdAt;
      const d = dateVal ? new Date(dateVal) : new Date();
      const label = Number.isNaN(d.getTime()) ? 'Current' : monthNames[d.getMonth()];
      const costNum =
        Number(String(r.repairCost ?? r.actualCost ?? r.estimatedCost ?? r.cost ?? 0).replace(/[^\d.]/g, '')) || 0;
      map[label] = (map[label] || 0) + costNum;
    });

    const entries = Object.entries(map);
    if (entries.length === 0) {
      return [{ month: 'Current', spend: 0, shortLabel: '₹0' }];
    }
    return entries.map(([month, spend]) => ({
      month,
      spend,
      shortLabel: spend >= 1000 ? `₹${(spend / 1000).toFixed(1)}k` : `₹${spend}`,
    }));
  }, [maintenanceRequests]);

  const totalSpend = useMemo(
    () => expenditureData.reduce((sum, item) => sum + item.spend, 0),
    [expenditureData]
  );

  const maxDeptCount = Math.max(4, ...deptChartData.map((d) => d.count));
  const maxSpend = Math.max(1000, ...expenditureData.map((e) => e.spend));

  return (
    <section aria-label="Asset Analytics">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
        {/* Chart 1: Donut Chart - Asset Distribution by Status */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant/90 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 ease-out flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface">
                Asset Status Distribution
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {totalAssets.toLocaleString()} total tracked campus assets
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-success-container/70 text-on-success-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                donut_large
              </span>
            </div>
          </header>

          <div className="flex items-center justify-center py-2">
            <div className="relative w-44 h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={76}
                    startAngle={90}
                    endAngle={-270}
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val, name) => [`${val} assets`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {totalAssets.toLocaleString()}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Assets
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3 border-t border-light-outline-variant">
            {statusChartData.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotClass}`} />
                  <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {item.name}
                  </span>
                </span>
                <span className="font-label text-label-sm text-light-on-surface tabular-nums whitespace-nowrap">
                  {item.legendText}
                </span>
              </div>
            ))}
          </div>
        </article>

        {/* Chart 2: Bar Chart - Assets by Department */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant/90 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 ease-out flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface">
                Assets by Department
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Distribution across academic blocks
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-light-primary-container/70 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                bar_chart
              </span>
            </div>
          </header>

          <div className="flex-1 flex flex-col justify-end pt-2 h-44 min-h-[176px]">
            <ResponsiveContainer width="100%" height={176}>
              <BarChart data={deptChartData} margin={{ top: 18, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dept"
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 10, fontWeight: 500 }}
                />
                <YAxis
                  domain={[0, Math.ceil(maxDeptCount * 1.2)]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 10 }}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(val) => [`${val} assets`, 'Allocated']}
                />
                <Bar dataKey="count" radius={[4, 4, 4, 4]} barSize={26} isAnimationActive={false}>
                  {deptChartData.map((entry) => (
                    <Cell key={entry.dept} fill="#1D4ED8" fillOpacity={entry.opacity} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    fill="#0F172A"
                    fontSize={10}
                    fontWeight={500}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between text-light-on-surface-variant">
            <span className="font-body text-body-sm">{topDeptSummary.label}</span>
            <span className="font-label text-label-md text-light-primary tabular-nums">
              {topDeptSummary.pct}
            </span>
          </div>
        </article>

        {/* Chart 3: Area/Line Chart - Monthly Maintenance Expenditure */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant/90 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 ease-out flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface">
                Maintenance Expenditure
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Logged service spend by month
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-info-container/70 text-on-info-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                show_chart
              </span>
            </div>
          </header>

          <div className="flex-1 flex flex-col justify-end pt-2 h-44 min-h-[176px]">
            <ResponsiveContainer width="100%" height={176}>
              <AreaChart data={expenditureData} margin={{ top: 18, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="maintSpendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1D4ED8" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#1D4ED8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 10, fontWeight: 500 }}
                />
                <YAxis
                  domain={[0, Math.ceil(maxSpend * 1.25)]}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v === 0 ? '₹0' : v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`)}
                  tick={{ fill: '#64748B', fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Expenditure']}
                />
                <Area
                  type="linear"
                  dataKey="spend"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  fill="url(#maintSpendGrad)"
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="shortLabel"
                    position="top"
                    offset={8}
                    fill="#475569"
                    fontSize={9}
                    fontWeight={500}
                  />
                </Area>
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between text-light-on-surface-variant">
            <span className="font-body text-body-sm">Total tracked spend</span>
            <span className="font-label text-label-md text-light-on-surface tabular-nums">
              ₹{totalSpend.toLocaleString('en-IN')}
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
