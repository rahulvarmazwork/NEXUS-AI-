import React, { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Map, Search, Sparkles } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { formatInrShort, formatIsoDateOffset, getValueBucket } from '../../data/phase1SampleData';
import {
  EmptyStateCard,
  Phase1Banner,
  SampleBadge,
} from '../../components/phase1/Phase1Primitives';

export function Phase1SearchPage({ initialParams }: { initialParams?: URLSearchParams }) {
  const { navigate } = useNexus();
  const { tenders, savedTenderIds, toggleSaveTender, setMode } = useWorkspacePhase1();

  const [query, setQuery] = useState(initialParams?.get('q') || '');
  const [stateFilter, setStateFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [valueFilter, setValueFilter] = useState('All');
  const [closingOnly7, setClosingOnly7] = useState(initialParams?.get('closing') === '7');
  const [savedOnly, setSavedOnly] = useState(initialParams?.get('saved') === '1');

  const states = useMemo(() => ['All', ...Array.from(new Set(tenders.map((t) => t.state)))], [tenders]);
  const departments = useMemo(() => ['All', ...Array.from(new Set(tenders.map((t) => t.department)))], [tenders]);
  const valueRanges = ['All', 'Under ₹1 Cr', '₹1–10 Cr', '₹10–50 Cr', '₹50 Cr+'];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenders.filter((t) => {
      if (stateFilter !== 'All' && t.state !== stateFilter) return false;
      if (deptFilter !== 'All' && t.department !== deptFilter) return false;
      if (valueFilter !== 'All' && getValueBucket(t.estimatedValueInr) !== valueFilter) return false;
      if (closingOnly7 && t.closingInDays > 7) return false;
      if (savedOnly && !savedTenderIds.includes(t.id)) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.state.toLowerCase().includes(q) ||
        t.externalId.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q)
      );
    });
  }, [tenders, query, stateFilter, deptFilter, valueFilter, closingOnly7, savedOnly, savedTenderIds]);

  const clearAll = () => {
    setQuery('');
    setStateFilter('All');
    setDeptFilter('All');
    setValueFilter('All');
    setClosingOnly7(false);
    setSavedOnly(false);
  };

  return (
    <div className="space-y-6">
      <Phase1Banner
        title="Search Tenders"
        subtitle="Filter SAMPLE government tenders and jump straight into Ask AI or Planning Mode."
      />

      {/* Large Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 text-[#59636E] dark:text-[#8D8D97] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by keyword, department, state, or tender ID..."
            aria-label="Search tenders"
            className="w-full h-12 pl-12 pr-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-base text-[#1F2328] dark:text-[#F4F4F6] placeholder:text-[#8D8D97] focus:outline-none focus:border-[#2F5BEA] dark:focus:border-[#C4A5ED]"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-9 px-3 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6]"
          >
            {states.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All states' : s}</option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 px-3 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6]"
          >
            {departments.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All departments' : d}</option>
            ))}
          </select>

          <select
            aria-label="Filter by value range"
            value={valueFilter}
            onChange={(e) => setValueFilter(e.target.value)}
            className="h-9 px-3 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6]"
          >
            {valueRanges.map((v) => (
              <option key={v} value={v}>{v === 'All' ? 'Any value' : v}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setClosingOnly7((v) => !v)}
            className={`h-9 px-3.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
              closingOnly7
                ? 'bg-[#FEE2E2] dark:bg-red-950/50 border-[#F5C2C7] dark:border-red-800 text-[#C93434] dark:text-red-300'
                : 'bg-[#FAFAF8] dark:bg-[#0F0F12] border-[#E5E7EB] dark:border-[#26262C] text-[#1F2328] dark:text-[#B4B4BC]'
            }`}
          >
            Closing in 7 days
          </button>

          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`h-9 px-3.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
              savedOnly
                ? 'bg-[#EEF2FF] dark:bg-[#1C1527] border-[#2F5BEA]/40 dark:border-[#C4A5ED]/40 text-[#2F5BEA] dark:text-[#C4A5ED]'
                : 'bg-[#FAFAF8] dark:bg-[#0F0F12] border-[#E5E7EB] dark:border-[#26262C] text-[#1F2328] dark:text-[#B4B4BC]'
            }`}
          >
            Saved only
          </button>

          <button
            type="button"
            onClick={clearAll}
            className="ml-auto text-xs font-medium text-[#2F5BEA] dark:text-[#C4A5ED] hover:underline cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Results count */}
      <div className="text-xs font-medium text-[#59636E] dark:text-[#8D8D97]">
        Showing {results.length} of {tenders.length} SAMPLE tenders
      </div>

      {results.length === 0 ? (
        <EmptyStateCard
          title="No matching tenders found"
          description="Try broadening your search keyword or clearing active filters."
          actionLabel="Reset filters"
          onAction={clearAll}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {results.map((t) => {
            const saved = savedTenderIds.includes(t.id);
            const urgent = t.closingInDays <= 7;
            return (
              <article
                key={t.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] flex flex-col justify-between gap-4 hover:border-[#2F5BEA]/40 dark:hover:border-[#C4A5ED]/35 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <SampleBadge />
                        <span className="text-[11px] font-mono text-[#59636E] dark:text-[#8D8D97]">{t.externalId}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/tender/${t.id}`)}
                        className="text-left text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6] hover:text-[#2F5BEA] dark:hover:text-[#C4A5ED] cursor-pointer"
                      >
                        {t.title}
                      </button>
                      <p className="text-xs text-[#59636E] dark:text-[#8D8D97] mt-0.5">
                        {t.authority} · {t.department} · {t.state}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSaveTender(t.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save tender'}
                      className={`p-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] cursor-pointer shrink-0 ${
                        saved
                          ? 'text-[#2F5BEA] dark:text-[#C4A5ED] bg-[#EEF2FF] dark:bg-[#1C1527]'
                          : 'text-[#6B7280] dark:text-[#8D8D97]'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <p className="text-sm text-[#374151] dark:text-[#B4B4BC] leading-relaxed line-clamp-2">
                    {t.summary}
                  </p>

                  {/* Coloured chips for key dates & amounts */}
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED]">
                      Value: {formatInrShort(t.estimatedValueInr)}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-[#FFF4E5] dark:bg-amber-950/40 text-[#B76E00] dark:text-amber-300">
                      EMD: {formatInrShort(t.emdInr)}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-mono font-semibold ${
                        urgent
                          ? 'bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300'
                          : 'bg-[#E6F4EA] dark:bg-emerald-950/40 text-[#18864B] dark:text-emerald-300'
                      }`}
                    >
                      Closes {formatIsoDateOffset(t.closingInDays)} ({t.closingInDays}d)
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#26262C] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-[#59636E] dark:text-[#8D8D97] flex items-center gap-2 min-w-0">
                    <a
                      href={t.sourceLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#2F5BEA] dark:text-[#C4A5ED] hover:underline truncate"
                    >
                      {t.sourcePortal}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <span className="hidden sm:inline">· {t.lastUpdated}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('chat');
                        navigate(`/nexus-ai?prompt=${encodeURIComponent(`Summarize key dates, EMD and eligibility for SAMPLE tender ${t.externalId}: ${t.title}`)}`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#2F5BEA] dark:text-[#C4A5ED]" />
                      Ask AI
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('planning');
                        navigate(`/nexus-ai?prompt=${encodeURIComponent(`Prepare a complete bid plan for SAMPLE tender ${t.externalId}: ${t.title}`)}`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
                    >
                      <Map className="w-3.5 h-3.5" />
                      Plan this
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
