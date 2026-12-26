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
import { ArrowRight, BarChart3, Sparkles } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCrore } from '../../utils/formatters';

export function ProcurementOverviewPage() {
  const { tenders, projects, navigate } = useNexus();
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

  const departmentData = useMemo(() => {
    const map = new Map<string, { dept: string; valueCr: number; count: number }>();
    for (const t of tenders) {
      const short = t.authority.length > 22 ? `${t.authority.slice(0, 20)}…` : t.authority;
      const prev = map.get(short) || { dept: short, valueCr: 0, count: 0 };
      prev.valueCr += t.estimatedValueCr;
      prev.count += 1;
      map.set(short, prev);
    }
    return [...map.values()].sort((a, b) => b.valueCr - a.valueCr);
  }, [tenders]);

  const stateData = useMemo(() => {
    const map = new Map<string, { state: string; tenders: number; projects: number; valueCr: number }>();
    for (const t of tenders) {
      const prev = map.get(t.state) || { state: t.state, tenders: 0, projects: 0, valueCr: 0 };
      prev.tenders += 1;
      prev.valueCr += t.estimatedValueCr;
      map.set(t.state, prev);
    }
    for (const p of projects) {
      const prev = map.get(p.state) || { state: p.state, tenders: 0, projects: 0, valueCr: 0 };
      prev.projects += 1;
      map.set(p.state, prev);
    }
    return [...map.values()].sort((a, b) => b.valueCr - a.valueCr);
  }, [tenders, projects]);

  const statusBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tenders) {
      map.set(t.status, (map.get(t.status) || 0) + 1);
    }
    return [...map.entries()].map(([status, count]) => ({ status, count }));
  }, [tenders]);

  const totalTenderValueCr = useMemo(
    () => tenders.reduce((sum, t) => sum + t.estimatedValueCr, 0),
    [tenders]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Overview &amp; Entities</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Procurement Overview
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Department-wise, state-wise, and lifecycle activity across indexed public tenders and infrastructure projects.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/nexus-ai?prompt=${encodeURIComponent(
                'Give me an executive overview of procurement activity by state, department, and open vs awarded status.'
              )}`
            )
          }
          className="h-9 px-3.5 rounded-lg bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask AI Agent</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
          <div className="text-xs text-[var(--text-secondary)]">Total Tender Notices</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {tenders.length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
          <div className="text-xs text-[var(--text-secondary)]">Combined Tender Value</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {formatCrore(totalTenderValueCr)}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
          <div className="text-xs text-[var(--text-secondary)]">Tracked Authorities</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {departmentData.length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
          <div className="text-xs text-[var(--text-secondary)]">Major Projects</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {projects.length}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Department-Wise Tender Value (₹ Cr)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="dept" width={135} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="valueCr" name="Value (₹ Cr)" fill={barPrimary} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            State-Wise Activity (Tenders vs Projects)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateData} margin={{ left: 4, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="state" tick={{ fontSize: 11, fill: tickFill }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="tenders" name="Tenders" fill={barPrimary} radius={[6, 6, 0, 0]} />
                <Bar dataKey="projects" name="Projects" fill={barSecondary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Status Row + Shortcuts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Lifecycle Status Breakdown
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {statusBreakdown.map((item) => (
              <div
                key={item.status}
                className="p-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)]"
              >
                <div className="text-[11px] uppercase text-[var(--text-secondary)]">
                  {item.status}
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {item.count}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Explore Linked Intelligence
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Jump directly into entity directories, tender discovery, or historical award tracking.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Government Entities', path: '/overview/entities' },
              { label: 'Department Directory', path: '/overview/departments' },
              { label: 'Tender Discovery', path: '/procurement/discovery' },
              { label: 'Historical Winners', path: '/trader-intelligence/winners' },
            ].map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => navigate(link.path)}
                className="h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{link.label}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="text-xs text-[var(--text-secondary)]">
        Data Notice: All figures represent the local demo procurement snapshot ({tenders.length} tenders, {projects.length} projects). No synthetic trends or forecast awards are fabricated.
      </p>
    </div>
  );
}
