import React, { useEffect, useRef, useState } from 'react';
import { FileCheck2, Plus, RefreshCw, Share2, SlidersHorizontal } from 'lucide-react';
import type { AgentFullReport } from '../../../shared/types/agent';
import type { AgentProviderStatus } from '../../services/agentService';

function getProviderTone(status: AgentProviderStatus | null) {
  if (!status) {
    return {
      dot: 'bg-[var(--text-secondary)]',
      text: 'text-[var(--text-secondary)]',
    };
  }
  if (status.activeMode === 'gemini-blocked') {
    return {
      dot: 'bg-[var(--danger)]',
      text: 'text-[var(--danger)]',
    };
  }
  if (status.activeMode === 'gemini' || status.activeMode === 'ollama') {
    return {
      dot: 'bg-[var(--success)]',
      text: 'text-[var(--success)]',
    };
  }
  return {
    dot: 'bg-[var(--warning)]',
    text: 'text-[var(--warning)]',
  };
}

export function ChatHeader({
  report,
  submitting,
  providerStatus,
  loadingProvider,
  onRefreshProvider,
  onNewChat,
  onReassess,
  onOpenReportModal,
  onOpenShareModal,
}: {
  report: AgentFullReport | null;
  submitting: boolean;
  providerStatus?: AgentProviderStatus | null;
  loadingProvider?: boolean;
  onRefreshProvider?: () => void;
  onNewChat: () => void;
  onReassess: () => void;
  onOpenReportModal: () => void;
  onOpenShareModal: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const tone = getProviderTone(providerStatus ?? null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen]);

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
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="AI provider status"
            aria-expanded={menuOpen}
            className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-2 sp-transition cursor-pointer whitespace-nowrap"
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${tone.dot}`} />
            <span className="hidden sm:inline">
              {providerStatus ? providerStatus.label : loadingProvider ? 'Checking…' : 'Provider'}
            </span>
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-secondary)] sm:hidden" />
          </button>

          {menuOpen && (
            <div
              role="region"
              aria-label="AI provider configuration status"
              className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] shadow-[var(--shadow-elevated)] p-3.5 space-y-3 nx-dropdown-in"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                    AI Provider Status
                  </div>
                  <div className={`text-[11.5px] font-medium flex items-center gap-1.5 mt-0.5 ${tone.text}`}>
                    <span className={`w-2 h-2 rounded-full ${tone.dot}`} />
                    <span>{providerStatus?.label || 'Checking server status…'}</span>
                  </div>
                </div>
                {onRefreshProvider && (
                  <button
                    type="button"
                    disabled={loadingProvider}
                    onClick={onRefreshProvider}
                    aria-label="Refresh AI provider status"
                    className="h-8 px-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingProvider ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                )}
              </div>

              {providerStatus && (
                <>
                  <p className="text-[12px] text-[var(--text-body)] leading-relaxed">
                    {providerStatus.message}
                  </p>

                  <dl className="space-y-1.5 pt-2 border-t border-[var(--border-primary)] text-[11.5px]">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--text-secondary)]">Configured</dt>
                      <dd className="font-mono font-medium text-[var(--text-primary)] uppercase">
                        {providerStatus.configuredProvider}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--text-secondary)]">Active Engine</dt>
                      <dd className="font-mono font-medium text-[var(--text-primary)]">
                        {providerStatus.activeMode}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--text-secondary)]">Model</dt>
                      <dd className="font-mono text-[var(--text-primary)] truncate">
                        {providerStatus.model}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--text-secondary)]">Billing Lock</dt>
                      <dd className="text-[var(--text-primary)]">
                        {providerStatus.paidCloudAiAllowed ? 'Unlocked (Cloud Allowed)' : 'Locked (₹0 Safe)'}
                      </dd>
                    </div>
                    {providerStatus.configuredProvider === 'gemini' && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-[var(--text-secondary)]">Gemini Key</dt>
                        <dd className="text-[var(--text-primary)]">
                          {providerStatus.geminiKeyConfigured ? 'Present (server-side)' : 'Missing'}
                        </dd>
                      </div>
                    )}
                    {providerStatus.configuredProvider === 'ollama' && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-[var(--text-secondary)]">Ollama Server</dt>
                        <dd className="text-[var(--text-primary)]">
                          {providerStatus.ollamaReachable ? 'Reachable' : 'Unavailable'}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                    Provider selection is controlled strictly by server environment variables. No API keys are sent to the browser.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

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
