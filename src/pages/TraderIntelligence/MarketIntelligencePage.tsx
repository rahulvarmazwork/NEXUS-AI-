import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BarChart3, Sparkles, TrendingUp } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCrore } from '../../utils/formatters';

export function MarketIntelligencePage() {
  const { tenders, projects, materials, navigate } = useNexus();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#354057' : '#E5EBE7';
  const tickFill = isDark ? '#B5BECE' : '#68746E';
  const barPrimary = isDark ? '#FF5A4E' : '#0F5C45';
  const barSecondary = isDark ? '#38C98A' : '#F28C28';
  const tooltipStyle = {
    backgroundColor: isDark ? '#24324A' : '#FFFFFF',
    borderColor: isDark ? '#354057' : '#E5EBE7',
    borderRadius: 10,
    fontSize: 12,
    color: isDark ? '#F4F1EA' : '#17251F',
  };

  const sectorData = useMemo(() => {
    const map = new Map<string, { sector: string; tenderValueCr: number; tenderCount: number }>();
    for (const t of tenders) {
      const prev = map.get(t.category) || { sector: t.category, tenderValueCr: 0, tenderCount: 0 };
      prev.tenderValueCr += t.estimatedValueCr;
      prev.tenderCount += 1;
      map.set(t.category, prev);
    }
    return [...map.values()]
      .sort((a, b) => b.tenderValueCr - a.tenderValueCr)
      .map((s) => ({
        sector: s.sector.length > 20 ? `${s.sector.slice(0, 18)}…` : s.sector,
        fullSector: s.sector,
        tenderValueCr: Math.round(s.tenderValueCr * 10) / 10,
        tenderCount: s.tenderCount,
      }));
  }, [tenders]);

  const stateData = useMemo(() => {
    const map = new Map<string, { state: string; valueCr: number; tenders: number }>();
    for (const t of tenders) {
      const prev = map.get(t.state) || { state: t.state, valueCr: 0, tenders: 0 };
      prev.valueCr += t.estimatedValueCr;
      prev.tenders += 1;
      map.set(t.state, prev);
    }
    return [...map.values()].sort((a, b) => b.valueCr - a.valueCr);
  }, [tenders]);

  const totalTenderValueCr = useMemo(
    () => tenders.reduce((sum, t) => sum + t.estimatedValueCr, 0),
    [tenders]
  );
  const totalProjectCapexCr = useMemo(
    () => projects.reduce((sum, p) => sum + p.revisedCostCr, 0),
    [projects]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Trader Intelligence</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Market Intelligence
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Sector-wise and state-wise procurement demand derived strictly from currently indexed catalog records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/trader/terminal')}
            className="h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>Live Equity Terminal</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(
                `/nexus-ai?prompt=${encodeURIComponent(
                  'Summarise Indian government procurement demand trends across sectors and states using available catalog data.'
                )}`
              )
            }
            className="h-9 px-3.5 rounded-lg bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask AI Agent</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Indexed Tender Value', value: formatCrore(totalTenderValueCr), note: `${tenders.length} catalog notices` },
          { label: 'Linked Project Capex', value: formatCrore(totalProjectCapexCr), note: `${projects.length} major projects` },
          { label: 'Active Sectors', value: String(sectorData.length), note: 'From tender records' },
          { label: 'States Represented', value: String(stateData.length), note: 'Demo snapshot' },
        ].map((k) => (
          <div
            key={k.label}
            className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]"
          >
            <div className="text-xs text-[var(--text-secondary)]">{k.label}</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {k.value}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{k.note}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Sector-Wise Tender Value (₹ Cr)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Sum of estimated values across indexed tenders
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="sector" width={125} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="tenderValueCr" name="Value (₹ Cr)" fill={barPrimary} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              State-Wise Procurement Demand (₹ Cr)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Geographic distribution of current catalog notices
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateData} margin={{ left: 4, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="state" tick={{ fontSize: 11, fill: tickFill }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="valueCr" name="Value (₹ Cr)" fill={barSecondary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Material Demand Signals */}
      <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Key Input Commodity Signals
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Demo benchmark series linked to infrastructure tenders
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/materials')}
            className="text-xs font-medium text-[var(--brand-primary)] inline-flex items-center gap-1 hover:underline cursor-pointer"
          >
            <span>All Materials</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {materials.slice(0, 6).map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)] space-y-1"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">{m.name}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {m.category} · {m.unit}
              </div>
              <div className="text-xs font-mono tabular-nums font-semibold text-[var(--brand-primary)]">
                ₹{m.currentPriceInr.toLocaleString('en-IN')} / {m.unit}
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-[var(--text-secondary)]">
        Data Notice: Charts reflect only the local demo procurement catalog ({tenders.length} tenders, {projects.length} projects). Historical multi-year procurement trends require connecting an authorized live government feed or open dataset API.
      </p>
    </div>
  );
}
