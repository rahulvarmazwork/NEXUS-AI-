import React from 'react';
import { Info, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { VERIFIED_AWARD_RECORDS } from '../../../shared/data/platformIntel';
import { useNexus } from '../../context/NexusContext';
import { formatCrore } from '../../utils/formatters';

export function CompetitionAnalysisPage() {
  const { companies, suppliers, tenders, navigate } = useNexus();
  const awardedTenders = tenders.filter((t) => t.status === 'awarded' && t.awardedValueCr);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Users className="w-3.5 h-3.5" />
            <span>Trader Intelligence</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            Competition Analysis
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Award price comparison and active competitor capabilities based solely on verified available records.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/nexus-ai?prompt=${encodeURIComponent(
                'Analyze competitor strength and bidding pressure across our procurement catalog, noting where historical bidder counts are unavailable.'
              )}`
            )
          }
          className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Analyse with AI Agent</span>
        </button>
      </div>

      {/* Honest Data Gap Banner */}
      <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
        <span>
          Historical bidder counts and L1/L2/L3 bid opening sheets are not included in this zero-cost local catalog. Zero bidder counts or winning prices are invented below.
        </span>
      </div>

      {/* Award Price Variance */}
      <div className="p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] space-y-3">
        <h2 className="text-sm font-semibold text-[#202123] dark:text-[#F3F4F6]">
          Recorded Award Price vs Estimate ({awardedTenders.length})
        </h2>
        {awardedTenders.length === 0 ? (
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">No awarded tenders with disclosed values in catalog.</p>
        ) : (
          <div className="space-y-3">
            {awardedTenders.map((t) => {
              const variancePct =
                t.awardedValueCr && t.estimatedValueCr > 0
                  ? ((t.awardedValueCr - t.estimatedValueCr) / t.estimatedValueCr) * 100
                  : 0;
              return (
                <div
                  key={t.id}
                  className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono text-xs font-semibold text-[#2563EB]">{t.externalId}</div>
                    <div className="text-sm font-medium text-[#202123] dark:text-[#F3F4F6]">{t.title}</div>
                    <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      Winner: <span className="font-medium text-[#202123] dark:text-[#E5E7EB]">{t.awardedVendorName}</span> · {t.awardedAt}
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono tabular-nums text-xs shrink-0 space-y-0.5">
                    <div className="text-[#6B7280] dark:text-[#9CA3AF]">Est. {formatCrore(t.estimatedValueCr)}</div>
                    <div className="text-sm font-bold text-[#16A34A]">
                      Awarded {formatCrore(t.awardedValueCr!)} ({variancePct.toFixed(1)}%)
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Competitor Activity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#202123] dark:text-[#F3F4F6]">
              Listed Infrastructure Players ({companies.length})
            </h2>
            <button
              type="button"
              onClick={() => navigate('/trader-intelligence/company')}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              Company Profiles
            </button>
          </div>
          <div className="divide-y divide-[#E5E7EB] dark:divide-[#303642]">
            {companies.map((c) => {
              const confirmedCount = VERIFIED_AWARD_RECORDS.filter(
                (r) => r.nseSymbol === c.nseSymbol && r.verificationStatus === 'confirmed'
              ).length;
              return (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#202123] dark:text-[#F3F4F6] truncate">{c.name}</div>
                    <div className="text-[#6B7280] dark:text-[#9CA3AF]">{c.sector}</div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className={confirmedCount > 0 ? 'text-[#16A34A] font-semibold' : 'text-[#6B7280]'}>
                      {confirmedCount} confirmed
                    </div>
                    <div className="text-[11px] text-[#6B7280]">{c.exposures.length} total link(s)</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#202123] dark:text-[#F3F4F6]">
              Verified Suppliers &amp; Regional Vendors ({suppliers.length})
            </h2>
            <button
              type="button"
              onClick={() => navigate('/suppliers')}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              View Directory
            </button>
          </div>
          <div className="divide-y divide-[#E5E7EB] dark:divide-[#303642]">
            {suppliers.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#202123] dark:text-[#F3F4F6] truncate">{s.legalName}</div>
                  <div className="text-[#6B7280] dark:text-[#9CA3AF]">
                    {s.city}, {s.state}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-medium capitalize shrink-0 ${
                    s.verificationStatus === 'verified' ? 'text-[#16A34A]' : 'text-[#D97706]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{s.verificationStatus.replace(/_/g, ' ')}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
