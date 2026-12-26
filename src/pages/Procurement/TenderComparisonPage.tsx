import React, { useMemo, useState } from 'react';
import { ExternalLink, GitCompareArrows, Sparkles } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { daysUntil, formatCrore, formatInr } from '../../utils/formatters';

export function TenderComparisonPage() {
  const { tenders, navigate } = useNexus();
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    tenders.slice(0, 3).map((t) => t.id)
  );

  const toggleTender = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compared = useMemo(
    () =>
      selectedIds
        .map((id) => tenders.find((t) => t.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [selectedIds, tenders]
  );

  const handleAskAgent = () => {
    const refs = compared.map((t) => t.externalId).join(', ');
    navigate(
      `/nexus-ai?prompt=${encodeURIComponent(
        `Compare these tenders (${refs}) across estimated value, EMD, deadlines, eligibility requirements, and risks, and recommend the best fit.`
      )}`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>Procurement Tools</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            Tender Comparison
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Compare 2 to 4 tenders side by side across value, EMD, deadlines, eligibility clauses, and portals.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAskAgent}
          disabled={compared.length < 2}
          className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask AI Agent to Compare</span>
        </button>
      </div>

      {/* Selector Chips */}
      <div className="p-4 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] space-y-2.5">
        <div className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
          Select up to 4 tenders ({selectedIds.length} selected):
        </div>
        <div className="flex flex-wrap gap-2">
          {tenders.map((t) => {
            const active = selectedIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTender(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#1D4ED8] dark:text-[#93C5FD]'
                    : 'border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-[#4B5563] dark:text-[#9CA3AF] hover:border-[#2563EB]'
                }`}
              >
                <span className="font-mono">{t.externalId}</span> · {t.state}
              </button>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Table */}
      <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-[#F7F8FA] dark:bg-[#171A21] border-b border-[#E5E7EB] dark:border-[#303642]">
              <th className="p-3.5 font-semibold text-[#6B7280] dark:text-[#9CA3AF] w-44">Criterion</th>
              {compared.map((t) => (
                <th key={t.id} className="p-3.5 font-semibold text-[#202123] dark:text-[#F3F4F6] align-top">
                  <div className="font-mono text-[11px] text-[#2563EB]">{t.externalId}</div>
                  <div className="mt-1 leading-snug">{t.title}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#303642]">
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Authority</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 text-[#202123] dark:text-[#E5E7EB]">{t.authority}</td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">State &amp; Sector</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 text-[#202123] dark:text-[#E5E7EB]">
                  {t.state} · {t.category}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Status</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 font-semibold capitalize">
                  <span
                    className={
                      t.status === 'open'
                        ? 'text-[#16A34A]'
                        : t.status === 'corrigendum'
                          ? 'text-[#D97706]'
                          : 'text-[#6B7280] dark:text-[#9CA3AF]'
                    }
                  >
                    {t.status}
                  </span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Estimated Value</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 font-mono font-semibold tabular-nums text-[#202123] dark:text-[#F3F4F6]">
                  {formatCrore(t.estimatedValueCr)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">EMD Required</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 font-mono tabular-nums text-[#202123] dark:text-[#E5E7EB]">
                  ₹{t.emdLakhs.toFixed(2)} Lakhs
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Tender Fee</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 font-mono tabular-nums text-[#202123] dark:text-[#E5E7EB]">
                  {t.tenderFeeInr === 0 ? '₹0 (Exempt)' : formatInr(t.tenderFeeInr)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Closing Deadline</td>
              {compared.map((t) => {
                const days = daysUntil(t.closingAt);
                return (
                  <td key={t.id} className="p-3.5 font-mono tabular-nums">
                    <div className="text-[#202123] dark:text-[#F3F4F6]">{t.closingAt}</div>
                    <div
                      className={`text-[11px] ${
                        days < 0
                          ? 'text-[#6B7280]'
                          : days <= 10
                            ? 'text-[#DC2626]'
                            : 'text-[#16A34A]'
                      }`}
                    >
                      {days < 0 ? 'Closed' : `${days} days left`}
                    </div>
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Extracted Clauses</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5 text-[#4B5563] dark:text-[#D1D5DB] space-y-1">
                  {t.clauses.length === 0 ? (
                    <span className="italic text-[#6B7280]">No clauses extracted yet</span>
                  ) : (
                    t.clauses.slice(0, 3).map((c) => (
                      <div key={c.id}>
                        <span className="font-mono text-[#2563EB]">{c.clauseNo}</span> {c.title}
                      </div>
                    ))
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-medium text-[#6B7280] dark:text-[#9CA3AF]">Official Portal</td>
              {compared.map((t) => (
                <td key={t.id} className="p-3.5">
                  <div className="flex flex-col gap-1.5">
                    <a
                      href={t.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-medium"
                    >
                      <span>{t.portalName}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => navigate(`/tenders/${t.id}`)}
                      className="text-left text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#202123] dark:hover:text-[#F3F4F6] underline cursor-pointer"
                    >
                      Open full record
                    </button>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
