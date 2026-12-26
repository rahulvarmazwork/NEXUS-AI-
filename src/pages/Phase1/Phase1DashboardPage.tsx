import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Bookmark, CalendarClock, CheckSquare, FileText, X } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { formatInrShort, formatIsoDateOffset, getValueBucket } from '../../data/phase1SampleData';
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingSkeletonRows,
  Phase1Banner,
  SampleBadge,
} from '../../components/phase1/Phase1Primitives';

export function Phase1DashboardPage() {
  const { navigate } = useNexus();
  const { theme } = useTheme();
  const { tenders, savedTenderIds, projects, toggleSaveTender } = useWorkspacePhase1();

  const [deptFilter, setDeptFilter] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState<string | null>(null);
  const [valueFilter, setValueFilter] = useState<string | null>(null);
  const [viewState, setViewState] = useState<'ready' | 'loading' | 'error'>('ready');

  const isDark = theme === 'dark';
  const axisColor = isDark ? '#B5BECE' : '#68746E';
  const barColor = isDark ? '#FF5A4E' : '#0F5C45';
  const barSecondary = isDark ? '#38C98A' : '#F28C28';
  const donutColors = isDark
    ? ['#FF5A4E', '#38C98A', '#FFB454', '#76A9F5']
    : ['#0F5C45', '#168653', '#F28C28', '#3979B9'];
  const tooltipStyle = {
    backgroundColor: isDark ? '#24324A' : '#FFFFFF',
    borderColor: isDark ? '#354057' : '#E5EBE7',
    borderRadius: 12,
    fontSize: 12,
    color: isDark ? '#F4F1EA' : '#17251F',
  };

  const openCount = tenders.length;
  const closing7Count = tenders.filter((t) => t.closingInDays <= 7).length;
  const savedCount = savedTenderIds.length;
  const activeTasksCount = projects.reduce(
    (sum, p) => sum + p.checklist.filter((c) => !c.done).length,
    0
  );

  const byDept = useMemo(() => {
    const map = new Map<string, number>();
    tenders.forEach((t) => map.set(t.department, (map.get(t.department) || 0) + 1));
    return Array.from(map.entries()).map(([name, count]) => ({
      name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
      fullName: name,
      count,
    }));
  }, [tenders]);

  const byState = useMemo(() => {
    const map = new Map<string, number>();
    tenders.forEach((t) => map.set(t.state, (map.get(t.state) || 0) + 1));
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [tenders]);

  const byValue = useMemo(() => {
    const order = ['Under ₹1 Cr', '₹1–10 Cr', '₹10–50 Cr', '₹50 Cr+'];
    const map = new Map<string, number>();
    tenders.forEach((t) => {
      const b = getValueBucket(t.estimatedValueInr);
      map.set(b, (map.get(b) || 0) + 1);
    });
    return order.map((name) => ({ name, value: map.get(name) || 0 })).filter((d) => d.value > 0);
  }, [tenders]);

  const upcomingDeadlines = useMemo(
    () => [...tenders].sort((a, b) => a.closingInDays - b.closingInDays).slice(0, 5),
    [tenders]
  );

  const filteredTenders = useMemo(
    () =>
      tenders.filter((t) => {
        if (deptFilter && t.department !== deptFilter) return false;
        if (stateFilter && t.state !== stateFilter) return false;
        if (valueFilter && getValueBucket(t.estimatedValueInr) !== valueFilter) return false;
        return true;
      }),
    [tenders, deptFilter, stateFilter, valueFilter]
  );

  const hasFilter = Boolean(deptFilter || stateFilter || valueFilter);
  const clearFilters = () => {
    setDeptFilter(null);
    setStateFilter(null);
    setValueFilter(null);
  };

  if (viewState === 'loading') {
    return (
      <div className="space-y-6">
        <Phase1Banner title="Dashboard" subtitle="Loading sample tender overview..." />
        <LoadingSkeletonRows count={4} />
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className="space-y-6">
        <Phase1Banner title="Dashboard" subtitle="Overview of sample tenders, deadlines, and active tasks." />
        <ErrorStateCard
          message="Simulated network error for Phase 1 retry verification."
          onRetry={() => setViewState('ready')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Phase1Banner
        title="Dashboard"
        subtitle="Click any chart bar or slice to filter the tender list below. All figures shown are local SAMPLE records."
        rightSlot={
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            Search Tenders
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 4 Required KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Open tenders', value: openCount, icon: FileText, chip: 'text-[#2F5BEA] dark:text-[#C4A5ED]', action: () => navigate('/search') },
          { label: 'Closing in 7 days', value: closing7Count, icon: CalendarClock, chip: 'text-[#C93434] dark:text-red-400', action: () => navigate('/search?closing=7') },
          { label: 'Saved', value: savedCount, icon: Bookmark, chip: 'text-[#18864B] dark:text-emerald-400', action: () => navigate('/search?saved=1') },
          { label: 'Active tasks', value: activeTasksCount, icon: CheckSquare, chip: 'text-[#B76E00] dark:text-amber-300', action: () => navigate('/workspace-projects') },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.action}
              className="text-left p-4 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] hover:border-[#2F5BEA]/50 dark:hover:border-[#C4A5ED]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#59636E] dark:text-[#8D8D97]">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.chip}`} />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#1F2328] dark:text-[#F4F4F6]">
                  {kpi.value}
                </span>
                <SampleBadge />
              </div>
            </button>
          );
        })}
      </div>

      {/* 4 Required Charts (clickable to filter list) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Bar: Tenders by Department */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Tenders by department</h2>
            <span className="text-[11px] text-[#59636E] dark:text-[#8D8D97]">Click bar to filter</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byDept} margin={{ top: 8, right: 8, left: -20, bottom: 20 }}>
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} angle={-18} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  fill={barColor}
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const full = (entry as unknown as { fullName?: string })?.fullName;
                    if (full) setDeptFilter((prev) => (prev === full ? null : full));
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar: Tenders by State */}
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Tenders by state</h2>
            <span className="text-[11px] text-[var(--text-secondary)]">Click bar to filter</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byState} margin={{ top: 8, right: 8, left: -20, bottom: 16 }}>
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  fill={barSecondary}
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const name = (entry as unknown as { name?: string })?.name;
                    if (name) setStateFilter((prev) => (prev === name ? null : name));
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut: Value Range */}
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Value range</h2>
            <span className="text-[11px] text-[var(--text-secondary)]">Click slice to filter</span>
          </div>
          <div className="h-56 w-full flex flex-col sm:flex-row items-center gap-4">
            <div className="flex-1 h-full w-full min-w-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byValue}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const name = (entry as unknown as { name?: string })?.name;
                      if (name) setValueFilter((prev) => (prev === name ? null : name));
                    }}
                  >
                    {byValue.map((entry, idx) => (
                      <Cell key={entry.name} fill={donutColors[idx % donutColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
              {byValue.map((entry, idx) => (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => setValueFilter((prev) => (prev === entry.name ? null : entry.name))}
                  className={`inline-flex items-center gap-2 text-xs px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                    valueFilter === entry.name
                      ? 'border-[var(--brand-primary)] bg-[var(--bg-selected)]'
                      : 'border-transparent hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: donutColors[idx % donutColors.length] }} />
                  <span className="text-[var(--text-primary)]">{entry.name}</span>
                  <span className="font-mono text-[var(--text-secondary)]">({entry.value})</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Timeline: Upcoming Deadlines */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Upcoming deadlines</h2>
            <SampleBadge />
          </div>
          <ol className="space-y-3">
            {upcomingDeadlines.map((t) => {
              const urgent = t.closingInDays <= 7;
              return (
                <li key={t.id} className="flex items-start gap-3">
                  <div className="flex flex-col items-center pt-1 shrink-0">
                    <span className={`w-2.5 h-2.5 rounded-full ${urgent ? 'bg-[#C93434] dark:bg-red-400' : 'bg-[#2F5BEA] dark:bg-[#C4A5ED]'}`} />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/tender/${t.id}`)}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 p-2 -my-1 rounded-xl hover:bg-[#F7F8FA] dark:hover:bg-[#1C1527] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1F2328] dark:text-[#F4F4F6] truncate">{t.title}</div>
                      <div className="text-[11px] text-[#59636E] dark:text-[#8D8D97] truncate">
                        {t.state} · {formatIsoDateOffset(t.closingInDays)}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        urgent
                          ? 'bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300'
                          : 'bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED]'
                      }`}
                    >
                      {t.closingInDays}d left
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Filtered Tender List */}
      <div className="rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-[#26262C] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6]">
              Filtered tenders ({filteredTenders.length})
            </h2>
            {deptFilter && (
              <button
                type="button"
                onClick={() => setDeptFilter(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED] cursor-pointer"
              >
                {deptFilter} <X className="w-3 h-3" />
              </button>
            )}
            {stateFilter && (
              <button
                type="button"
                onClick={() => setStateFilter(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#E6F4EA] dark:bg-emerald-950/40 text-[#18864B] dark:text-emerald-300 cursor-pointer"
              >
                {stateFilter} <X className="w-3 h-3" />
              </button>
            )}
            {valueFilter && (
              <button
                type="button"
                onClick={() => setValueFilter(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FFF4E5] dark:bg-amber-950/40 text-[#B76E00] dark:text-amber-300 cursor-pointer"
              >
                {valueFilter} <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {hasFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-[#2F5BEA] dark:text-[#C4A5ED] hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        {filteredTenders.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              title="No sample tenders match these filters"
              description="Try clearing a department, state, or value range filter."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[680px]">
              <thead className="bg-[#FAFAF8] dark:bg-[#0F0F12] text-xs font-semibold text-[#59636E] dark:text-[#8D8D97]">
                <tr>
                  <th className="px-5 py-3">Tender</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Closing</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#26262C]">
                {filteredTenders.map((t) => {
                  const saved = savedTenderIds.includes(t.id);
                  return (
                    <tr key={t.id} className="hover:bg-[#FAFAF8] dark:hover:bg-[#1C1527]/50">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/tender/${t.id}`)}
                          className="text-left font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:text-[#2F5BEA] dark:hover:text-[#C4A5ED] cursor-pointer"
                        >
                          {t.title}
                        </button>
                        <div className="text-[11px] font-mono text-[#59636E] dark:text-[#8D8D97]">{t.externalId}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#59636E] dark:text-[#B4B4BC]">{t.department}</td>
                      <td className="px-4 py-3 text-xs text-[#59636E] dark:text-[#B4B4BC]">{t.state}</td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1F2328] dark:text-[#F4F4F6]">
                        {formatInrShort(t.estimatedValueInr)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-mono font-medium px-2 py-0.5 rounded-full ${
                            t.closingInDays <= 7
                              ? 'bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300'
                              : 'bg-[#F3F4F6] dark:bg-[#1C1C21] text-[#1F2328] dark:text-[#B4B4BC]'
                          }`}
                        >
                          {t.closingInDays}d
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSaveTender(t.id)}
                          aria-label={saved ? 'Remove bookmark' : 'Save tender'}
                          className={`p-1.5 rounded-full cursor-pointer mr-1 ${
                            saved ? 'text-[#2F5BEA] dark:text-[#C4A5ED]' : 'text-[#6B7280] dark:text-[#8D8D97]'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/tender/${t.id}`)}
                          className="px-3 py-1 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
