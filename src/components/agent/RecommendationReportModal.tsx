import React, { useEffect, useState } from 'react';
import { Download, FileCheck2, Loader2, Printer, X } from 'lucide-react';
import { fetchRecommendationReportApi, type TenSectionReport } from '../../services/tenderiqService';
import { MarkdownMessage } from './MarkdownMessage';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadPrintableHtmlReport(report: TenSectionReport) {
  const sectionsHtml = report.sections
    .map(
      (sec) => `
      <section style="margin-bottom: 18px; padding: 14px; border: 1px solid #E5E7EB; border-radius: 8px;">
        <h2 style="margin: 0 0 6px 0; font-size: 14px; color: #111827;">${escapeHtml(sec.sectionNo)}. ${escapeHtml(sec.title)}</h2>
        <p style="margin: 0; font-size: 13px; color: #374151; white-space: pre-wrap; line-height: 1.55;">${escapeHtml(sec.content)}</p>
      </section>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>TenderIQ Recommendation Report — ${escapeHtml(report.tender.externalId)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #111827; max-width: 840px; margin: 32px auto; padding: 0 20px; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .meta { font-size: 12px; color: #6B7280; margin-bottom: 20px; }
  .banner { background: #F8FAFC; border: 1px solid #E5E7EB; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; }
</style>
</head>
<body>
  <h1>TENDERIQ · 10-Section Bid Recommendation Report</h1>
  <div class="meta">
    Tender: ${escapeHtml(report.tender.externalId)} — ${escapeHtml(report.tender.title)}<br/>
    Company Evaluated: ${escapeHtml(report.companyProfile.legalName)} · Generated: ${escapeHtml(report.generatedAt)}
  </div>
  <div class="banner">
    <strong>Recommendation Band:</strong> ${escapeHtml(report.recommendationBand)} ·
    <strong>Eligibility:</strong> ${escapeHtml(report.probability.eligibilityStatus)} ·
    <strong>Bid Readiness:</strong> ${report.probability.bidReadinessScore}/100
  </div>
  ${sectionsHtml}
  <p style="font-size: 11px; color: #6B7280; margin-top: 24px;">
    Advisory output only. Final qualification and bid submission must follow the issuing authority's official portal notice.
  </p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `TenderIQ-Report-${report.tender.externalId}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function RecommendationReportModal({
  targetId,
  profileId,
  onClose,
}: {
  targetId: string | null;
  profileId?: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<TenSectionReport | null>(null);

  useEffect(() => {
    if (!targetId) return;
    let active = true;
    setLoading(true);
    setError(null);
    void fetchRecommendationReportApi(targetId, profileId).then((res) => {
      if (!active) return;
      if (!res.ok) setError(res.error);
      else setReport(res.data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [targetId, profileId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!targetId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="10-Section Bid Recommendation Report"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] flex flex-col bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl text-[var(--text-body)] shadow-[var(--shadow-elevated)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-primary)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileCheck2 className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                10-Section Bid Recommendation Report
              </h2>
              {report && (
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  {report.tender.externalId} · {report.companyProfile.legalName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {report && (
              <>
                <button
                  type="button"
                  onClick={() => downloadPrintableHtmlReport(report)}
                  className="min-h-[36px] px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>Download HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hidden sm:inline-flex min-h-[36px] px-3.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--brand-primary)]" />
              <span>Compiling 10-section TenderIQ evidence report…</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/35 text-xs text-[var(--danger)]">
              {error}
            </div>
          ) : (
            report && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-primary)]">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">Recommendation Band</div>
                    <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                      {report.recommendationBand}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-primary)]">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">Eligibility Status</div>
                    <div className="mt-1 text-sm font-mono font-semibold text-[var(--brand-primary)]">
                      {report.probability.eligibilityStatus}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-primary)]">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">Bid Readiness Score</div>
                    <div className="mt-1 text-sm font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                      {report.probability.bidReadinessScore}/100
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {report.sections.map((sec) => (
                    <section
                      key={sec.sectionNo}
                      className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] space-y-1.5"
                    >
                      <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {sec.sectionNo}. {sec.title}
                      </h3>
                      <MarkdownMessage
                        content={sec.content}
                        idPrefix={`rep-sec-${sec.sectionNo}`}
                        compact
                      />
                    </section>
                  ))}
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
