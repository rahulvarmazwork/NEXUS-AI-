import React from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import type { AgentEvidenceItem } from '../../../shared/types/agent';
import { EligibilityStatusBadge } from './EligibilityCard';

export function EvidenceCard({
  evidence,
  onOpenViewer,
}: {
  evidence: AgentEvidenceItem[];
  onOpenViewer: (evidenceId: string) => void;
}) {
  if (evidence.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)]">
        No verified document excerpts attached yet. Upload a searchable tender PDF or select a tender notice to ground citations.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2.5">
      {evidence.map((ev) => (
        <div key={ev.id} className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 text-xs font-medium text-[var(--text-primary)]">
              <FileText className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
              <span className="truncate">{ev.documentTitle}</span>
              <span className="font-mono text-[var(--text-secondary)] shrink-0">
                · {ev.clauseRef || 'Notice'}
                {ev.pageNumber ? ` · p.${ev.pageNumber}` : ''}
              </span>
            </div>
            <EligibilityStatusBadge status={ev.verificationStatus} />
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-subtle)] p-2.5 rounded-lg border border-[var(--border-primary)]">
            &ldquo;{ev.quoteText}&rdquo;
          </p>

          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[var(--text-secondary)] truncate">{ev.sourceName}</span>
            <div className="flex items-center gap-3 shrink-0">
              {ev.sourceUrl && /^https?:\/\//i.test(ev.sourceUrl) && (
                <a
                  href={ev.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--brand-primary)]"
                >
                  <span>Portal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => onOpenViewer(ev.id)}
                className="font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
              >
                Open excerpt
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
