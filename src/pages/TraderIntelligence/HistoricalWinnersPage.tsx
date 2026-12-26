import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ExternalLink, HelpCircle, Search, Sparkles } from 'lucide-react';
import { VERIFIED_AWARD_RECORDS } from '../../../shared/data/platformIntel';
import { useNexus } from '../../context/NexusContext';
import { formatCrore } from '../../utils/formatters';

export function HistoricalWinnersPage() {
  const { navigate } = useNexus();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'unconfirmed'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VERIFIED_AWARD_RECORDS.filter((rec) => {
      if (statusFilter === 'confirmed' && rec.verificationStatus !== 'confirmed') return false;
      if (statusFilter === 'unconfirmed' && rec.verificationStatus === 'confirmed') return false;
      if (!q) return true;
      return `${rec.companyName} ${rec.department} ${rec.sector} ${rec.state} ${rec.projectOrTenderTitle} ${rec.externalRef}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, statusFilter]);

  const repeatWinners = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of VERIFIED_AWARD_RECORDS.filter((x) => x.verificationStatus === 'confirmed')) {
      const base = r.companyName.split(' (')[0];
      counts.set(base, (counts.get(base) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Award className="w-3.5 h-3.5" />
            <span>Trader Intelligence</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            Historical Winner Intelligence
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Confirmed contract awards are strictly separated from inferred or candidate matches. Incomplete values are explicitly labelled.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/nexus-ai?prompt=${encodeURIComponent(
                'Who won similar railway and highway tenders previously? Summarize confirmed winners and note incomplete records.'
              )}`
            )
          }
          className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Research with AI Agent</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search winner, department (NHAI, DFCCIL, BMRCL), sector, or state..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-xs text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              ['all', 'All Records'],
              ['confirmed', 'Confirmed Only'],
              ['unconfirmed', 'Inferred / Candidate'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`h-10 px-3 rounded-xl text-xs font-medium border cursor-pointer whitespace-nowrap ${
                statusFilter === val
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#1D4ED8] dark:text-[#93C5FD]'
                  : 'border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-[#6B7280] dark:text-[#9CA3AF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
          <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Confirmed Award Links</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#16A34A]">
            {VERIFIED_AWARD_RECORDS.filter((r) => r.verificationStatus === 'confirmed').length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
          <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Inferred / Candidate Matches</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#D97706]">
            {VERIFIED_AWARD_RECORDS.filter((r) => r.verificationStatus !== 'confirmed').length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
          <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Top Confirmed Appearances</div>
          <div className="mt-1 text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
            {repeatWinners.map(([name, c]) => `${name} (${c})`).join(' · ') || 'None'}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-[#F7F8FA] dark:bg-[#171A21] border-b border-[#E5E7EB] dark:border-[#303642] text-[#6B7280] dark:text-[#9CA3AF]">
              <th className="p-3.5 font-semibold">Company</th>
              <th className="p-3.5 font-semibold">Department / Tender</th>
              <th className="p-3.5 font-semibold">Sector &amp; State</th>
              <th className="p-3.5 font-semibold">Award Value</th>
              <th className="p-3.5 font-semibold">Status</th>
              <th className="p-3.5 font-semibold">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#303642]">
            {filtered.map((rec) => {
              const confirmed = rec.verificationStatus === 'confirmed';
              return (
                <tr key={rec.id} className="align-top">
                  <td className="p-3.5">
                    <div className="font-semibold text-[#202123] dark:text-[#F3F4F6]">{rec.companyName}</div>
                    {rec.nseSymbol && (
                      <div className="font-mono text-[11px] text-[#2563EB] mt-0.5">NSE: {rec.nseSymbol}</div>
                    )}
                  </td>
                  <td className="p-3.5 max-w-xs">
                    <div className="font-medium text-[#202123] dark:text-[#E5E7EB]">{rec.department}</div>
                    <div className="text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">{rec.projectOrTenderTitle}</div>
                    <div className="font-mono text-[11px] text-[#6B7280] mt-0.5">{rec.externalRef}</div>
                  </td>
                  <td className="p-3.5 text-[#4B5563] dark:text-[#D1D5DB]">
                    <div>{rec.sector}</div>
                    <div className="text-[#6B7280] dark:text-[#9CA3AF]">{rec.state}</div>
                  </td>
                  <td className="p-3.5 font-mono tabular-nums">
                    {rec.awardedValueCr !== null ? (
                      <span className="font-semibold text-[#16A34A]">
                        {formatCrore(rec.awardedValueCr)}
                      </span>
                    ) : (
                      <span className="text-[#6B7280] dark:text-[#9CA3AF] italic">Not disclosed</span>
                    )}
                    {rec.awardedDate && (
                      <div className="text-[11px] text-[#6B7280] mt-0.5">{rec.awardedDate}</div>
                    )}
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold capitalize ${
                        confirmed ? 'text-[#16A34A]' : 'text-[#D97706]'
                      }`}
                    >
                      {confirmed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <HelpCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{rec.verificationStatus}</span>
                    </span>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1 max-w-[180px]">
                      {rec.note}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <a
                      href={rec.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-medium"
                    >
                      <span>Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        Transparency Notice: No historical award values or winning firms are fabricated. Missing contract values represent incomplete public disclosures in the current local demo catalog.
      </p>
    </div>
  );
}
