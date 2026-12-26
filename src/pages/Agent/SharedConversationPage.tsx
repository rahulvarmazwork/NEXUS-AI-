import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { SharedConversationPayload } from '../../../shared/types/agent';
import { useTheme } from '../../context/ThemeContext';
import { useNexus } from '../../context/NexusContext';
import { getPublicSharedConversationApi } from '../../services/agentService';
import { MarkdownMessage } from '../../components/agent/MarkdownMessage';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SharedConversationPage({ token }: { token: string }) {
  const { theme, toggleTheme } = useTheme();
  const { navigate } = useNexus();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conversation, setConversation] = useState<SharedConversationPayload | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    if (!token || token.trim().length < 16) {
      setLoading(false);
      setError('This share link is invalid or incomplete.');
      return;
    }

    void getPublicSharedConversationApi(token.trim()).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.error || 'This shared conversation is unavailable.');
        return;
      }
      setConversation(res.data.conversation);
    });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-body)] flex flex-col">
      <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]/95 backdrop-blur flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--brand-mark-bg)] text-[var(--brand-mark-fg)] text-xs font-bold flex items-center justify-center shrink-0">
            N
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
              NEXUS AI
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
              <Lock className="w-3 h-3 shrink-0" />
              <span>Shared read-only snapshot</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-9 w-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => navigate('/agent')}
            className="h-9 px-3 rounded-lg bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Copilot</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[850px] mx-auto px-4 sm:px-6 py-8">
        {loading && (
          <div className="py-20 text-center text-sm text-[var(--text-secondary)]">
            Loading shared conversation…
          </div>
        )}

        {!loading && error && (
          <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-center space-y-3">
            <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--danger-soft)] flex items-center justify-center text-[var(--danger)]">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-base font-semibold text-[var(--text-primary)]">
              Shared link unavailable
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={() => navigate('/agent')}
              className="mt-2 h-9 px-4 rounded-lg bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-medium cursor-pointer transition-colors"
            >
              Start a new conversation
            </button>
          </div>
        )}

        {!loading && conversation && (
          <div className="space-y-6">
            <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h1 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                    {conversation.title}
                  </h1>
                  <div className="text-xs text-[var(--text-secondary)] font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="capitalize">{conversation.agentMode} mode</span>
                    <span>·</span>
                    <span>Updated {new Date(conversation.updatedAt).toLocaleDateString()}</span>
                    {conversation.expiresAt && (
                      <>
                        <span>·</span>
                        <span>Expires {new Date(conversation.expiresAt).toLocaleDateString()}</span>
                      </>
                    )}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--success)] shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sanitized Read-Only</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-primary)]">
                <div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Eligibility Status
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {conversation.eligibilityStatus}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Bid Readiness Score
                  </div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-[var(--brand-primary)] mt-0.5">
                    {conversation.bidReadinessScore}/100
                  </div>
                </div>
              </div>

              {conversation.executiveSummary && (
                <div className="pt-2 border-t border-[var(--border-primary)]">
                  <MarkdownMessage content={conversation.executiveSummary} idPrefix="shared-exec" compact />
                </div>
              )}
            </div>

            {conversation.documents && conversation.documents.length > 0 && (
              <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-2">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Referenced Attachment Metadata
                </div>
                <div className="divide-y divide-[var(--border-primary)]">
                  {conversation.documents.map((doc, i) => (
                    <div key={`${doc.fileName}-${i}`} className="py-2 flex items-center justify-between gap-3 text-xs">
                      <span className="inline-flex items-center gap-2 min-w-0 text-[var(--text-primary)]">
                        <FileText className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
                        <span className="truncate">{doc.fileName}</span>
                      </span>
                      <span className="font-mono text-[var(--text-secondary)] shrink-0">
                        {formatBytes(doc.sizeBytes)} · {doc.pageCount}p
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-6">
              {conversation.messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex flex-col items-end gap-1">
                    <div className="max-w-[88%] sm:max-w-[76%] rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-soft-border)] px-4 py-3 text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </div>
                    {msg.createdAt && (
                      <time className="px-1 text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </time>
                    )}
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-[var(--brand-mark-bg)] text-[var(--brand-mark-fg)] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      N
                    </div>
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)] capitalize">
                        {msg.agentMode && <span>{msg.agentMode} mode</span>}
                        {msg.createdAt && (
                          <time className="tabular-nums">
                            · {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </time>
                        )}
                      </div>
                      <MarkdownMessage content={msg.content} idPrefix={msg.id} />
                      {msg.citations.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.citations.map((cit, idx) => (
                            <span
                              key={`${cit.label}-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] text-[11px] text-[var(--text-body)]"
                            >
                              <FileText className="w-3 h-3 text-[var(--brand-primary)] shrink-0" />
                              <span className="truncate max-w-[260px]">{cit.label}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

            {conversation.evidence.length > 0 && (
              <div className="p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-3">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Cited Evidence Excerpts ({conversation.evidence.length})
                </div>
                <div className="space-y-2">
                  {conversation.evidence.map((ev, i) => (
                    <div
                      key={`${ev.documentTitle}-${i}`}
                      className="p-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] space-y-1 text-xs"
                    >
                      <div className="font-medium text-[var(--text-primary)]">
                        {ev.documentTitle}
                        {ev.clauseRef ? ` · ${ev.clauseRef}` : ''}
                        {ev.pageNumber ? ` · p.${ev.pageNumber}` : ''}
                      </div>
                      <p className="text-[var(--text-body)] leading-relaxed">
                        &ldquo;{ev.quoteText}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-center text-[11px] text-[var(--text-secondary)] pt-2 border-t border-[var(--border-primary)]">
              {conversation.disclaimer} Personal account details, credentials, and raw private uploads are stripped from shared links.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
