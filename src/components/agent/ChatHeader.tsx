import React from 'react';
import { FileCheck2, Plus, RefreshCw, Share2 } from 'lucide-react';
import type { AgentFullReport } from '../../../shared/types/agent';

export function ChatHeader({
  report,
  submitting,
  onNewChat,
  onReassess,
  onOpenReportModal,
  onOpenShareModal,
}: {
  report: AgentFullReport | null;
  submitting: boolean;
  onNewChat: () => void;
  onReassess: () => void;
  onOpenReportModal: () => void;
  onOpenShareModal: () => void;
}) {
  return (
    <div className="sticky top-0 z-10 bg-[var(--bg-primary)]/95 backdrop-blur border-b border-[var(--border-primary)] px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
      <div className="min-w-0 flex items-center gap-2">
        <span className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
          {report ? report.investigation.title : 'BidMitra · NEXUS AI Copilot'}
        </span>
        {report?.investigation.tenderExternalId && (
          <span className="hidden md:inline font-mono text-[12px] text-[var(--text-secondary)] truncate">
            · {report.investigation.tenderExternalId}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {report && (
          <>
            <button
              type="button"
              onClick={onOpenShareModal}
              className="min-h-[34px] px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 sp-transition cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={onOpenReportModal}
              className="min-h-[34px] px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 sp-transition cursor-pointer whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span className="hidden md:inline">Report</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onReassess}
              className="min-h-[34px] px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 sp-transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[var(--brand-primary)] ${submitting ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Reassess</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onNewChat}
          className="min-h-[34px] px-3.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 sp-transition cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </button>
      </div>
    </div>
  );
}
