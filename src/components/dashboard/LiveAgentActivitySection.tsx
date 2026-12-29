import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FileText,
  Globe,
  ListChecks,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import {
  type AgentDashboardStats,
  getAgentDashboardStatsApi,
} from '../../services/agentService';

export function LiveAgentActivitySection() {
  const { user, demoLogin } = useAuth();
  const { navigate } = useNexus();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [stats, setStats] = useState<AgentDashboardStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gridStroke = isDark ? '#354057' : '#E5EBE7';
  const tickFill = isDark ? '#B5BECE' : '#68746E';
  const primaryBar = isDark ? '#38C98A' : '#0F5C45';
  const secondaryBar = isDark ? '#76A9F5' : '#F28C28';
  const tooltipStyle = {
    borderRadius: 12,
    borderColor: isDark ? '#354057' : '#E5EBE7',
    backgroundColor: isDark ? '#24324A' : '#FFFFFF',
    color: isDark ? '#F4F1EA' : '#17251F',
    fontSize: 12,
  };

  const loadStats = useCallback(async () => {
    if (!user) {
      setStats(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getAgentDashboardStatsApi();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStats(res.data.stats);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadStats();
    const onUpdated = () => void loadStats();
    window.addEventListener('nexus:agent-updated', onUpdated);
    return () => window.removeEventListener('nexus:agent-updated', onUpdated);
  }, [loadStats]);

  if (!user) {
    return (
      <section className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Live NEXUS AI Activity
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Sign in to view your real chat sessions, PDFs read, web sources cited, and Planning Mode runs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void demoLogin()}
          className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
        >
          Sign in (Demo Mode)
        </button>
      </section>
    );
  }

  const totalMessages = (stats?.totals.userMessages || 0) + (stats?.totals.assistantMessages || 0);
  const dailyData = (stats?.dailyActivity || []).map((d) => ({
    ...d,
    label: d.day.slice(5), // MM-DD
  }));
  const modeData = (stats?.modeBreakdown || []).map((m) => ({
    mode: m.mode.charAt(0).toUpperCase() + m.mode.slice(1),
    count: m.count,
  }));

  return (
    <section className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Live NEXUS AI Workspace Activity
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Real counts from your database — updates automatically as you chat, upload PDFs, search the web, and run plans.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadStats()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/nexus-ai')}
            className="px-3 py-1.5 rounded-lg bg-[var(--brand-primary)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            Open NEXUS AI
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] text-xs text-[var(--danger)]">
          Could not load live stats: {error}
        </div>
      )}

      {/* 4 Real Activity Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)] p-3.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <MessageSquare className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>Chat Sessions</span>
          </div>
          <div className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {stats?.totals.sessions ?? 0}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            {totalMessages} messages total
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)] p-3.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <FileText className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>PDFs Uploaded</span>
          </div>
          <div className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {stats?.totals.documentsUploaded ?? 0}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            {stats?.totals.documentPagesRead ?? 0} pages indexed
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)] p-3.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Globe className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>Web Sources Cited</span>
          </div>
          <div className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {stats?.totals.webSourcesCited ?? 0}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            Verified live links saved
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)] p-3.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <ListChecks className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>Planning Mode Runs</span>
          </div>
          <div className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {stats?.totals.planningRuns ?? 0}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            Multi-step task reports
          </div>
        </div>
      </div>

      {/* 2 Real Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)]/50 p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Daily Message Volume</h3>
          <p className="text-xs text-[var(--text-secondary)] mb-3">
            Last 14 active days (real timestamps)
          </p>
          {dailyData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-[var(--text-secondary)] text-center px-4">
              No chat activity yet. Start a conversation in NEXUS AI to see your live message chart.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickFill }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="userMessages" name="Your Prompts" fill={primaryBar} radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="assistantMessages" name="AI Replies" fill={secondaryBar} radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)]/50 p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Sessions by Mode</h3>
          <p className="text-xs text-[var(--text-secondary)] mb-3">
            Distribution of your saved chat sessions
          </p>
          {modeData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-[var(--text-secondary)] text-center px-4">
              No saved sessions yet.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modeData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="mode" tick={{ fontSize: 11, fill: tickFill }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Sessions" fill={primaryBar} radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
