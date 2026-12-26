import React from 'react';
import { AlertTriangle, FileSearch } from 'lucide-react';
import type { AgentRiskItem } from '../../../shared/types/agent';

export function RiskCard({
  risks,
  onInspectEvidence,
}: {
  risks: AgentRiskItem[];
  onInspectEvidence: (evidenceId: string | null) => void;
}) {
  if (risks.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)]">
        No high-severity compliance or disqualification risks identified from verified inputs.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {risks.map((risk) => {
        const isCritical = risk.severity === 'critical' || risk.severity === 'high';
        const severityColor = isCritical ? 'text-[var(--danger)]' : 'text-[var(--accent-text)]';

        return (
          <div key={risk.id} className="p-3.5 sm:p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${severityColor}`} />
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">{risk.title}</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Category: <span className="capitalize">{risk.category}</span>
                    {risk.clauseRef ? ` · ${risk.clauseRef}` : ''}
                    {risk.pageNumber ? ` · PDF p.${risk.pageNumber}` : ''}
                  </div>
                </div>
              </div>
              <span className={`font-mono text-xs font-semibold uppercase ${severityColor}`}>
                {risk.severity}
              </span>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{risk.impact}</p>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text-primary)]">
                <span className="font-medium">Recommended action:</span>{' '}
                <span className="text-[var(--text-secondary)]">{risk.mitigation}</span>
              </span>
              {risk.evidenceId && (
                <button
                  type="button"
                  onClick={() => onInspectEvidence(risk.evidenceId)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--brand-primary)] hover:underline cursor-pointer shrink-0"
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>View clause</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
