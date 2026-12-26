import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, ShieldCheck, X } from 'lucide-react';
import type { AgentDocumentRecord, AgentEvidenceItem } from '../../../shared/types/agent';

function renderHighlightedText(pageText: string, highlightQuote: string) {
  if (!pageText) {
    return (
      <p className="text-xs text-[var(--text-secondary)] italic">
        No extractable text layer found on this page (scanned PDF without OCR text layer).
      </p>
    );
  }
  const needle = highlightQuote.trim().slice(0, 72);
  if (!needle) {
    return <pre className="whitespace-pre-wrap font-mono text-xs text-[var(--text-body)] leading-relaxed">{pageText}</pre>;
  }
  const idx = pageText.toLowerCase().indexOf(needle.toLowerCase());
  if (idx === -1) {
    return <pre className="whitespace-pre-wrap font-mono text-xs text-[var(--text-body)] leading-relaxed">{pageText}</pre>;
  }
  const before = pageText.slice(0, idx);
  const match = pageText.slice(idx, idx + needle.length);
  const after = pageText.slice(idx + needle.length);

  return (
    <pre className="whitespace-pre-wrap font-mono text-xs text-[var(--text-body)] leading-relaxed">
      {before}
      <mark className="bg-[var(--brand-soft)] text-[var(--text-primary)] px-1 py-0.5 rounded border border-[var(--brand-soft-border)]">
        {match}
      </mark>
      {after}
    </pre>
  );
}

export function EvidenceViewerModal({
  evidence,
  document,
  loading,
  onClose,
}: {
  evidence: AgentEvidenceItem | null;
  document: AgentDocumentRecord | null;
  loading: boolean;
  onClose: () => void;
}) {
  const [activePage, setActivePage] = useState<number>(evidence?.pageNumber ?? 1);

  useEffect(() => {
    setActivePage(evidence?.pageNumber ?? 1);
  }, [evidence]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!evidence && !loading) return null;

  const pages = document?.pages ?? [];
  const currentPageObj = pages.find((p) => p.pageNumber === activePage) || pages[0] || null;
  const maxPage = pages.length > 0 ? pages[pages.length - 1].pageNumber : activePage;

  const statusTone =
    evidence?.verificationStatus === 'VERIFIED'
      ? 'text-[var(--success)] border-[var(--success)]/30 bg-[var(--success-soft)]'
      : evidence?.verificationStatus === 'PARTIALLY_VERIFIED'
        ? 'text-[var(--warning)] border-[var(--warning)]/30 bg-[var(--warning-soft)]'
        : 'text-[var(--danger)] border-[var(--danger)]/30 bg-[var(--danger-soft)]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Evidence Source Viewer"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="fixed inset-0 bg-[#141B2D]/60 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl text-[var(--text-primary)] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-primary)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {evidence?.documentTitle || 'Loading Evidence Source...'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {evidence?.sourceName} · {evidence?.clauseRef || 'Document Excerpt'}
                {evidence?.pageNumber ? ` · Page ${evidence.pageNumber}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {evidence && (
              <span className={`px-2 py-1 rounded border font-mono text-[11px] font-medium ${statusTone}`}>
                {evidence.verificationStatus}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close evidence viewer"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[var(--bg-card)]">
          {loading ? (
            <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
              Loading cited clause and document page preview…
            </div>
          ) : (
            evidence && (
              <>
                <div className="p-4 rounded-xl bg-[var(--brand-soft)] border border-[var(--brand-soft-border)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--brand-primary)]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Cited Evidence Quote
                    </span>
                    <span className="font-mono tabular-nums">
                      Confidence {(evidence.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <blockquote className="text-sm text-[var(--text-primary)] leading-relaxed italic">
                    &ldquo;{evidence.quoteText}&rdquo;
                  </blockquote>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-primary)] text-[11px] text-[var(--text-secondary)]">
                    <span className="font-mono">
                      Clause: {evidence.clauseRef || 'General'} · Page: {evidence.pageNumber ?? 'N/A'}
                    </span>
                    {evidence.sourceUrl && (
                      <a
                        href={evidence.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--brand-primary)] hover:underline font-medium"
                      >
                        <span>Official Portal Reference</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {document && pages.length > 0 ? (
                  <div className="border border-[var(--border-primary)] rounded-xl overflow-hidden bg-[var(--bg-card)]">
                    <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-primary)] flex items-center justify-between gap-3">
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        Document Page Preview · Extraction:{' '}
                        <span className="font-mono text-[var(--brand-primary)]">{document.extractionMethod}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={activePage <= 1}
                          onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer flex items-center gap-1 transition-colors"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          Prev
                        </button>
                        <span className="px-2 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                          Page {currentPageObj?.pageNumber ?? activePage} / {maxPage}
                        </span>
                        <button
                          type="button"
                          disabled={activePage >= maxPage}
                          onClick={() => setActivePage((p) => Math.min(maxPage, p + 1))}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer flex items-center gap-1 transition-colors"
                        >
                          Next
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="p-4 max-h-80 overflow-y-auto bg-[var(--bg-primary)]">
                      {renderHighlightedText(currentPageObj?.text || '', evidence.quoteText)}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                    Source cited from tender registry notice ({evidence.documentTitle}). Attach the full PDF in your workspace to inspect page-by-page highlighted text.
                  </div>
                )}
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
