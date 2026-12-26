import React from 'react';
import { CheckCircle2, FileSearch, HelpCircle, XCircle } from 'lucide-react';
import type { AgentEligibilityCheck } from '../../../shared/types/agent';

export function EligibilityStatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  if (upper === 'PASS' || upper === 'ELIGIBLE' || upper === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--success)] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{status}</span>
      </span>
    );
  }
  if (upper === 'FAIL' || upper === 'INELIGIBLE' || upper === 'CRITICAL' || upper === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--danger)] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" />
        <span>{status}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5" />
      <span>{status}</span>
    </span>
  );
}

export function EligibilityCard({
  checks,
  onInspectEvidence,
}: {
  checks: AgentEligibilityCheck[];
  onInspectEvidence: (evidenceId: string | null) => void;
}) {
  return (
    <div className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] overflow-hidden">
      {checks.map((chk) => (
        <div key={chk.id} className="p-3.5 sm:p-4 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium text-[var(--text-primary)]">{chk.criterionTitle}</div>
              <div className="mt-0.5 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                Required: {chk.requiredValue} · Your profile: {chk.companyValue}
                {chk.clauseRef ? ` · ${chk.clauseRef}` : ''}
              </div>
            </div>
            <EligibilityStatusBadge status={chk.status} />
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{chk.explanation}</p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">Action:</span> {chk.remediationHint}
            </span>
            {chk.evidenceId && (
              <button
                type="button"
                onClick={() => onInspectEvidence(chk.evidenceId)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-primary)] hover:underline cursor-pointer shrink-0"
              >
                <FileSearch className="w-3.5 h-3.5" />
                <span>Inspect clause</span>
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
