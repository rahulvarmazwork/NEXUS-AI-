import React, { useEffect, useState } from 'react';
import {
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
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { getAnalyticsDashboardApi, type AnalyticsDashboardData } from '../../services/tenderiqService';
import { formatInr } from '../../utils/formatters';
import { DataNoticeBar, PageHeader } from '../../components/common/Primitives';

export function ForecastLabPage() {
  const { forecasts, navigate } = useNexus();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#354057' : '#E5EBE7';
  const tickFill = isDark ? '#B5BECE' : '#68746E';
  const tooltipStyle = {
    backgroundColor: isDark ? '#24324A' : '#FFFFFF',
    borderColor: isDark ? '#354057' : '#E5EBE7',
    borderRadius: 10,
    fontSize: 12,
    color: isDark ? '#F4F1EA' : '#17251F',
  };
  const brandChart = isDark ? '#FF5A4E' : '#0F5C45';
  const bullColor = isDark ? '#38C98A' : '#168653';
  const baseColor = isDark ? '#76A9F5' : '#0F5C45';
  const bearColor = isDark ? '#FF5A4E' : '#D94848';
  const obsColor = isDark ? '#F4F1EA' : '#17251F';

  const [selectedId, setSelectedId] = useState(forecasts[0].id);
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData | null>(null);
  const fc = forecasts.find((f) => f.id === selectedId) || forecasts[0];

  useEffect(() => {
    void getAnalyticsDashboardApi().then((res) => {
      if (res.ok) setAnalytics(res.data);
    });
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Investor Intelligence · Scenario & Forecast Lab"
        title="Uncertain Scenario Ranges & Backtest Metrics"
        description="Illustrative walk-forward baseline models displaying bull, base, and bear ranges — never single target prices or personalised buy/sell recommendations."
      />

      <DataNoticeBar text="Forecasts are uncertain baseline scenarios, not guaranteed returns or regulated investment research/advisory instructions." />

      {analytics && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Tenders Analysed</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                {analytics.kpis.totalTendersAnalysed}
              </div>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Eligible Matches</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--success)]">
                {analytics.kpis.eligibleCount}
              </div>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Partial / JV Fit</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--warning)]">
                {analytics.kpis.partiallyEligibleCount}
              </div>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">High Risk Notices</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--danger)]">
                {analytics.kpis.highRiskCount}
              </div>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Saved Tenders</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--info)]">
                {analytics.kpis.savedTendersCount}
              </div>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Uploaded Docs</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                {analytics.kpis.documentsUploadedCount}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Tenders by Category</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.categoryBreakdown} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: tickFill }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Tenders" fill={brandChart} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Eligibility Distribution</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.eligibilityDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {analytics.eligibilityDistribution.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11, color: tickFill }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-3 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Common Disqualification Reasons</h2>
              <div className="space-y-2.5">
                {analytics.commonDisqualificationReasons.map((r) => (
                  <div key={r.reason} className="space-y-1 text-xs">
                    <div className="flex justify-between gap-2 text-[var(--text-body)]">
                      <span className="truncate">{r.reason}</span>
                      <span className="font-mono font-semibold tabular-nums">{r.frequencyPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div className="h-full bg-[var(--warning)]" style={{ width: `${r.frequencyPct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Upcoming Submission Deadlines</h2>
            <div className="divide-y divide-[var(--border-primary)]">
              {analytics.upcomingDeadlines.slice(0, 5).map((d) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/tenders/${d.id}`)}
                      className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] truncate block cursor-pointer"
                    >
                      {d.title}
                    </button>
                    <span className="text-[var(--text-secondary)] font-mono">
                      {d.externalId} · {d.authority} · {d.category}
                    </span>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <div className="font-semibold text-[var(--text-primary)]">{d.closingAt}</div>
                    <div className="text-[var(--text-secondary)]">₹{d.estimatedValueCr} Cr</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {forecasts.map((item) => {
          const active = item.id === fc.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`px-4 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                  : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {item.targetName} · {item.horizonMonths}M Horizon
            </button>
          );
        })}
      </div>

      {/* Scenario Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-secondary)]">Current Reference ({fc.symbolOrUnit})</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">{formatInr(fc.baseValue)}</div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">As of {fc.asOf}</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-4">
          <div className="text-xs text-[var(--success)] font-medium">Bull Scenario Range ({fc.horizonMonths}M)</div>
          <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {formatInr(fc.bullRange[0])} – {formatInr(fc.bullRange[1])}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">Favourable execution & input trends</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-4">
          <div className="text-xs text-[var(--info)] font-medium">Base Scenario Range ({fc.horizonMonths}M)</div>
          <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {formatInr(fc.baseRange[0])} – {formatInr(fc.baseRange[1])}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">Trend continuation baseline</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-4">
          <div className="text-xs text-[var(--danger)] font-medium">Bear Scenario Range ({fc.horizonMonths}M)</div>
          <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {formatInr(fc.bearRange[0])} – {formatInr(fc.bearRange[1])}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">Cost pressure or project delays</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{fc.targetName} — Scenario Trajectory</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {fc.modelVersion} · Training cutoff {fc.trainingCutoff}
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fc.series}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: tickFill }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: tickFill }} domain={['dataMin * 0.94', 'dataMax * 1.04']} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: unknown) => (val === null || val === undefined ? '—' : formatInr(Number(val)))} />
                <Legend wrapperStyle={{ fontSize: 12, color: tickFill }} />
                <Line type="monotone" dataKey="actual" stroke={obsColor} strokeWidth={2.5} name="Observed (Sample)" dot={{ r: 3 }} connectNulls={false} />
                <Line type="monotone" dataKey="bull" stroke={bullColor} strokeWidth={2} strokeDasharray="5 4" name="Bull" connectNulls={false} />
                <Line type="monotone" dataKey="base" stroke={baseColor} strokeWidth={2} strokeDasharray="5 4" name="Base" connectNulls={false} />
                <Line type="monotone" dataKey="bear" stroke={bearColor} strokeWidth={2} strokeDasharray="5 4" name="Bear" connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Walk-Forward Backtest Metrics</h2>
          <dl className="divide-y divide-[var(--border-primary)] text-xs">
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">MAE</dt>
              <dd className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{fc.backtestMetrics.maePct}%</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">RMSE</dt>
              <dd className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{fc.backtestMetrics.rmsePct}%</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">Directional Hit Rate</dt>
              <dd className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{fc.backtestMetrics.directionalHitRatePct}%</dd>
            </div>
            <div className="py-2.5">
              <dt className="text-[var(--text-secondary)]">Sample Period</dt>
              <dd className="text-[var(--text-primary)] mt-0.5">{fc.backtestMetrics.samplePeriods}</dd>
            </div>
            <div className="py-2.5">
              <dt className="text-[var(--text-secondary)]">Baseline Comparison</dt>
              <dd className="text-[var(--text-primary)] mt-0.5">{fc.backtestMetrics.baselineComparison}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">Associated Drivers (Not Proof of Causation)</h2>
          <p className="text-xs text-[var(--text-secondary)] mb-3">Feature contributions linked to monitored tender, filing, and commodity inputs</p>
          <div className="divide-y divide-[var(--border-primary)]">
            {fc.drivers.map((d, i) => (
              <div key={i} className="py-3">
                <div className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <span>{d.name}</span>
                  <span className={`text-xs capitalize ${d.direction === 'positive' ? 'text-[var(--success)]' : d.direction === 'negative' ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}>
                    {d.direction}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-body)] mt-1">{d.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">Model Risks & Assumptions</h2>
          <ul className="space-y-2 text-sm text-[var(--text-body)]">
            {fc.risks.map((r, i) => (
              <li key={i}>• {r}</li>
            ))}
          </ul>
          <p className="mt-4 pt-3 border-t border-[var(--border-primary)] text-xs text-[var(--text-secondary)]">
            No future filings or unannounced contract awards are leaked into backtest splits. Models degrade across regime shifts and must be reviewed periodically.
          </p>
        </section>
      </div>
    </div>
  );
}
