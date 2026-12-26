import React, { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Sparkles, Trash2 } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import type { PipelineStage } from '../../types';
import { daysUntil, formatCrore } from '../../utils/formatters';

const STAGES: Array<{ value: PipelineStage; label: string }> = [
  { value: 'discovered', label: 'Discovered' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'preparing', label: 'Preparing Bid' },
  { value: 'submitted_externally', label: 'Submitted Externally' },
  { value: 'outcome', label: 'Outcome Recorded' },
];

export function SavedTendersPage() {
  const {
    tenders,
    savedTenderIds,
    toggleSaveTender,
    tenderPipeline,
    setTenderPipelineStage,
    navigate,
  } = useNexus();
  const [stageFilter, setStageFilter] = useState<'all' | PipelineStage>('all');

  const savedTenders = useMemo(() => {
    const list = tenders.filter((t) => savedTenderIds.includes(t.id));
    if (stageFilter === 'all') return list;
    return list.filter((t) => (tenderPipeline[t.id] || 'discovered') === stageFilter);
  }, [tenders, savedTenderIds, tenderPipeline, stageFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Bookmark className="w-3.5 h-3.5" />
            <span>Procurement Tools</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            Saved Tenders
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Organize bookmarked tenders, track submission deadlines, and update bid preparation stages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/procurement/discovery')}
          className="h-9 px-3.5 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] hover:bg-[#F7F8FA] dark:hover:bg-[#303642] text-xs font-medium text-[#202123] dark:text-[#F3F4F6] cursor-pointer"
        >
          Browse Tender Discovery
        </button>
      </div>

      {/* Stage Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setStageFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
            stageFilter === 'all'
              ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#1D4ED8] dark:text-[#93C5FD]'
              : 'border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-[#6B7280] dark:text-[#9CA3AF]'
          }`}
        >
          All ({savedTenderIds.length})
        </button>
        {STAGES.map((st) => {
          const count = tenders.filter(
            (t) => savedTenderIds.includes(t.id) && (tenderPipeline[t.id] || 'discovered') === st.value
          ).length;
          return (
            <button
              key={st.value}
              type="button"
              onClick={() => setStageFilter(st.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
                stageFilter === st.value
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#1D4ED8] dark:text-[#93C5FD]'
                  : 'border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-[#6B7280] dark:text-[#9CA3AF]'
              }`}
            >
              {st.label} ({count})
            </button>
          );
        })}
      </div>

      {savedTenders.length === 0 ? (
        <div className="p-10 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] text-center space-y-3">
          <div className="text-sm font-medium text-[#202123] dark:text-[#F3F4F6]">
            No saved tenders match this stage.
          </div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Save tenders from Tender Discovery to track deadlines and bid readiness here.
          </p>
          <button
            type="button"
            onClick={() => navigate('/procurement/discovery')}
            className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            Discover Tenders
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {savedTenders.map((t) => {
            const stage = tenderPipeline[t.id] || 'discovered';
            const left = daysUntil(t.closingAt);
            return (
              <div
                key={t.id}
                className="p-4 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#2563EB]">{t.externalId}</span>
                    <span className="text-[#6B7280] dark:text-[#9CA3AF]">· {t.state}</span>
                    <span
                      className={`font-mono font-medium ${
                        left < 0
                          ? 'text-[#6B7280]'
                          : left <= 10
                            ? 'text-[#DC2626]'
                            : 'text-[#16A34A]'
                      }`}
                    >
                      · {left < 0 ? 'Closed' : `Due in ${left}d (${t.closingAt})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/tenders/${t.id}`)}
                    className="text-left text-sm font-semibold text-[#202123] dark:text-[#F3F4F6] hover:text-[#2563EB] cursor-pointer"
                  >
                    {t.title}
                  </button>
                  <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    {t.authority} · Est. {formatCrore(t.estimatedValueCr)} · EMD ₹{t.emdLakhs.toFixed(2)} L
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Pipeline stage for ${t.externalId}`}
                    value={stage}
                    onChange={(e) => setTenderPipelineStage(t.id, e.target.value as PipelineStage)}
                    className="h-9 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] text-xs font-medium text-[#202123] dark:text-[#F3F4F6]"
                  >
                    {STAGES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/nexus-ai?prompt=${encodeURIComponent(
                          `Build a bid preparation checklist and risk review for saved tender ${t.externalId} (${t.title}).`
                        )}`
                      )
                    }
                    className="h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Ask AI</span>
                  </button>

                  <a
                    href={t.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open official portal for ${t.externalId}`}
                    className="h-9 w-9 rounded-lg border border-[#E5E7EB] dark:border-[#303642] inline-flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#2563EB]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => toggleSaveTender(t.id)}
                    aria-label={`Remove ${t.externalId} from saved tenders`}
                    className="h-9 w-9 rounded-lg border border-[#E5E7EB] dark:border-[#303642] inline-flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
