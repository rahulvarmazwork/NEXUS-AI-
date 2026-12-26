import React, { useMemo, useState } from 'react';
import { Calculator, Info, Sparkles } from 'lucide-react';
import { calculateEmdAndFinancials } from '../../../shared/data/platformIntel';
import { useNexus } from '../../context/NexusContext';
import { formatInr } from '../../utils/formatters';

export function FinancialCalculatorPage() {
  const { tenders, navigate } = useNexus();
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [tenderValueCr, setTenderValueCr] = useState<string>('3.2');
  const [emdPct, setEmdPct] = useState<string>('2');
  const [pbgPct, setPbgPct] = useState<string>('5');
  const [tenderFeeInr, setTenderFeeInr] = useState<string>('10000');
  const [wcBufferPct, setWcBufferPct] = useState<string>('15');
  const [msmeExemptEmd, setMsmeExemptEmd] = useState<boolean>(false);

  const handlePickTender = (id: string) => {
    setSelectedTenderId(id);
    const t = tenders.find((x) => x.id === id);
    if (!t) return;
    setTenderValueCr(String(t.estimatedValueCr));
    const derivedEmdPct =
      t.estimatedValueCr > 0
        ? Math.min(10, Math.round(((t.emdLakhs / 100) / t.estimatedValueCr) * 10000) / 100)
        : 2;
    setEmdPct(String(derivedEmdPct));
    setTenderFeeInr(String(t.tenderFeeInr));
  };

  const result = useMemo(
    () =>
      calculateEmdAndFinancials({
        tenderValueCr: Number(tenderValueCr) || 0,
        emdPct: Number(emdPct) || 0,
        pbgPct: Number(pbgPct) || 0,
        tenderFeeInr: Number(tenderFeeInr) || 0,
        workingCapitalBufferPct: Number(wcBufferPct) || 0,
        msmeExemptEmd,
      }),
    [tenderValueCr, emdPct, pbgPct, tenderFeeInr, wcBufferPct, msmeExemptEmd]
  );

  const selectedTender = tenders.find((t) => t.id === selectedTenderId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Calculator className="w-3.5 h-3.5" />
            <span>Procurement Tools</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            EMD &amp; Financial Calculator
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Deterministic Earnest Money Deposit, Performance Security (PBG), and working capital estimates with explicit formulas.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/nexus-ai?prompt=${encodeURIComponent(
                `Calculate and explain EMD, PBG, and working capital risks for a ₹${tenderValueCr} Cr tender${selectedTender ? ` (${selectedTender.externalId})` : ''} with ${emdPct}% EMD and ${msmeExemptEmd ? 'MSME exemption enabled' : 'no MSME exemption'}.`
              )}`
            )
          }
          className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Analyse with AI Agent</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Inputs */}
        <div className="lg:col-span-5 p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
              Prefill from Catalog Tender (Optional)
            </span>
            <select
              value={selectedTenderId}
              onChange={(e) => handlePickTender(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] text-xs text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">Custom tender figures</option>
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.externalId} — ₹{t.estimatedValueCr} Cr ({t.title.slice(0, 34)})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
                Estimated Tender Value (₹ Cr)
              </span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={tenderValueCr}
                onChange={(e) => setTenderValueCr(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#171A21] text-sm font-mono tabular-nums text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
                Tender Document Fee (₹)
              </span>
              <input
                type="number"
                min="0"
                step="500"
                value={tenderFeeInr}
                onChange={(e) => setTenderFeeInr(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#171A21] text-sm font-mono tabular-nums text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
                EMD Percentage (%)
              </span>
              <input
                type="number"
                min="0"
                max="10"
                step="0.1"
                value={emdPct}
                onChange={(e) => setEmdPct(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#171A21] text-sm font-mono tabular-nums text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
                Performance Security / PBG (%)
              </span>
              <input
                type="number"
                min="0"
                max="15"
                step="0.5"
                value={pbgPct}
                onChange={(e) => setPbgPct(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#171A21] text-sm font-mono tabular-nums text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#202123] dark:text-[#F3F4F6]">
              Working Capital Buffer Assumption (%)
            </span>
            <input
              type="number"
              min="0"
              max="50"
              step="1"
              value={wcBufferPct}
              onChange={(e) => setWcBufferPct(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#171A21] text-sm font-mono tabular-nums text-[#202123] dark:text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
            />
          </label>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={msmeExemptEmd}
              onChange={(e) => setMsmeExemptEmd(e.target.checked)}
              className="mt-0.5 rounded border-[#D1D5DB] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">
              Apply MSME / Udyam EMD exemption (valid only when tender clause allows exemption for your registered NIC category).
            </span>
          </label>
        </div>

        {/* Outputs */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
              <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">EMD Payable at Bid</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#2563EB]">
                {formatInr(result.emdAmountInr)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                {result.msmeExemptEmd ? 'Exempted via MSME/Udyam assumption' : `${result.emdPct}% of tender value`}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
              <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Total Upfront Bid Cash</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#202123] dark:text-[#F3F4F6]">
                {formatInr(result.totalUpfrontCashInr)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                EMD + non-refundable fee ({formatInr(result.tenderFeeInr)})
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
              <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Performance Security (PBG)</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#D97706]">
                {formatInr(result.pbgAmountInr)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                {result.pbgPct}% payable if awarded
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C]">
              <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Suggested Working Capital Reserve</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#16A34A]">
                {formatInr(result.workingCapitalInr)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                {result.workingCapitalBufferPct}% execution liquidity estimate
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#202123] dark:text-[#F3F4F6]">
                Deterministic Formulas Used
              </div>
              <ul className="space-y-1 text-xs font-mono text-[#4B5563] dark:text-[#D1D5DB]">
                {result.formulas.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#303642] space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202123] dark:text-[#F3F4F6]">
                <Info className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Assumptions &amp; Limitations</span>
              </div>
              <ul className="space-y-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                {result.assumptions.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
