import React, { useMemo, useState } from 'react';
import { Building2, ExternalLink, Search, Sparkles } from 'lucide-react';
import { NATIONAL_SOURCES, STATE_SOURCES } from '../../data/sourcesRegistry';
import { useNexus } from '../../context/NexusContext';

interface DirectoryRow {
  id: string;
  name: string;
  sector: string;
  portalUrl: string;
  portalType: 'National Source' | 'State / UT Portal';
  status: string;
  indexedTenders: number;
  note: string;
}

export function DepartmentDirectoryPage() {
  const { tenders, navigate } = useNexus();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'National Source' | 'State / UT Portal'>('all');

  const rows = useMemo<DirectoryRow[]>(() => {
    const natRows: DirectoryRow[] = NATIONAL_SOURCES.map((s) => {
      const matchedCount = tenders.filter(
        (t) =>
          t.portalName.toLowerCase().includes(s.name.split(' ')[0].toLowerCase()) ||
          t.officialUrl.toLowerCase().includes(new URL(s.url).hostname.replace(/^www\./, ''))
      ).length;
      return {
        id: s.id,
        name: s.name,
        sector: s.accessMethod,
        portalUrl: s.url,
        portalType: 'National Source',
        status: s.connectorStatus,
        indexedTenders: matchedCount,
        note: s.useInNexus,
      };
    });

    const stRows: DirectoryRow[] = STATE_SOURCES.map((s) => {
      const matchedCount = tenders.filter(
        (t) => t.state.toLowerCase() === s.jurisdiction.toLowerCase()
      ).length;
      return {
        id: s.id,
        name: `${s.jurisdiction} (${s.type})`,
        sector: s.accessMethod,
        portalUrl: s.eprocUrl,
        portalType: 'State / UT Portal',
        status: s.status,
        indexedTenders: matchedCount,
        note: s.financeNote,
      };
    });

    return [...natRows, ...stRows];
  }, [tenders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.portalType !== typeFilter) return false;
      if (!q) return true;
      return `${r.name} ${r.sector} ${r.portalUrl} ${r.note}`.toLowerCase().includes(q);
    });
  }, [rows, query, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Building2 className="w-3.5 h-3.5" />
            <span>Overview &amp; Entities</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            Department Directory
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Searchable directory of official Indian national procurement sources, state/UT e-procurement portals, and indexed notice counts.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/nexus-ai?prompt=${encodeURIComponent(
                'Which official Indian government procurement portals cover Maharashtra, Karnataka, and Central tenders?'
              )}`
            )
          }
          className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask AI Agent</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search department, state, portal URL..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-sm text-[#202123] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="h-10 px-3 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-xs font-medium text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
        >
          <option value="all">All Sources ({rows.length})</option>
          <option value="National Source">National Sources ({NATIONAL_SOURCES.length})</option>
          <option value="State / UT Portal">State &amp; UT Portals ({STATE_SOURCES.length})</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] dark:bg-[#171A21] border-b border-[#E5E7EB] dark:border-[#303642] text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4 font-semibold">Department / Jurisdiction</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Access</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Indexed Tenders</th>
                <th className="py-3 px-4 font-semibold">Official Portal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#303642]">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#F7F8FA] dark:hover:bg-[#171A21]/60">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#202123] dark:text-[#F3F4F6]">{row.name}</div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 line-clamp-1">
                      {row.note}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap">
                    {row.portalType}
                  </td>
                  <td className="py-3 px-4 text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap">
                    {row.sector}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-medium text-[#202123] dark:text-[#F3F4F6]">{row.status}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-[#202123] dark:text-[#F3F4F6]">
                    {row.indexedTenders}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <a
                      href={row.portalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        Note: Indexed tender counts reflect only the current local catalog snapshot. Always verify portal access rules and live corrigenda directly on the issuing government site.
      </p>
    </div>
  );
}
