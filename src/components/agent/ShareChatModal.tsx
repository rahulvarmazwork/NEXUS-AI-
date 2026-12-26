import React, { useEffect, useState } from 'react';
import { Check, Copy, Link2, Lock, ShieldCheck, Trash2, X } from 'lucide-react';
import type { AgentShareStatus } from '../../../shared/types/agent';
import {
  createShareLinkApi,
  getShareStatusApi,
  revokeShareLinkApi,
} from '../../services/agentService';

const EXPIRY_OPTIONS = [
  { label: '7 days', hours: 24 * 7 },
  { label: '30 days', hours: 24 * 30 },
  { label: '24 hours', hours: 24 },
  { label: 'Never expire', hours: null },
];

export function ShareChatModal({
  threadId,
  title,
  onClose,
  onStatusChange,
}: {
  threadId: string;
  title: string;
  onClose: () => void;
  onStatusChange?: (isShared: boolean) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<AgentShareStatus | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [expiresInHours, setExpiresInHours] = useState<number | null>(24 * 7);
  const [includeDocuments, setIncludeDocuments] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getShareStatusApi(threadId).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.ok) {
        setStatus(res.data.share);
        setIncludeDocuments(res.data.share.includeDocuments);
      } else {
        setError(res.error);
      }
    });
    return () => {
      active = false;
    };
  }, [threadId]);

  const handleCreateLink = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await createShareLinkApi(threadId, {
        expiresInHours,
        includeDocuments,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const fullUrl = `${window.location.origin}${res.data.shareUrlPath}`;
      setShareUrl(fullUrl);
      setStatus({
        isShared: true,
        permissions: 'read_only',
        includeDocuments: res.data.includeDocuments,
        expiresAt: res.data.expiresAt,
        createdAt: res.data.createdAt,
        revokedAt: null,
      });
      onStatusChange?.(true);
      window.dispatchEvent(new CustomEvent('nexus:agent-updated'));
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await revokeShareLinkApi(threadId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setShareUrl(null);
      setStatus({
        isShared: false,
        permissions: 'read_only',
        includeDocuments: false,
        expiresAt: null,
        createdAt: status?.createdAt ?? null,
        revokedAt: res.data.revokedAt,
      });
      onStatusChange?.(false);
      window.dispatchEvent(new CustomEvent('nexus:agent-updated'));
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!shareUrl) return;
    void navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share conversation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] nx-backdrop-in"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--shadow-elevated)] overflow-hidden nx-modal-in">
        <div className="px-5 py-4 border-b border-[var(--border-primary)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Share conversation
            </h2>
            <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
              {title}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close share dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-primary)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
            <span>
              Shared links are read-only snapshots. Your account email, profile name, credentials, and private company details are never included.
            </span>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)]/35 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-4 text-center text-xs text-[var(--text-secondary)]">
              Checking share settings…
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Link expiration
                  </span>
                  <select
                    value={expiresInHours === null ? 'never' : String(expiresInHours)}
                    onChange={(e) =>
                      setExpiresInHours(e.target.value === 'never' ? null : Number(e.target.value))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
                  >
                    {EXPIRY_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.hours === null ? 'never' : String(opt.hours)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDocuments}
                    onChange={(e) => setIncludeDocuments(e.target.checked)}
                    className="mt-0.5 rounded border-[var(--border-primary)] accent-[var(--brand-primary)]"
                  />
                  <span className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Include uploaded document file names &amp; metadata (raw private files are never exposed publicly).
                  </span>
                </label>
              </div>

              {shareUrl && (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--success)]">
                    Read-only link ready
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      aria-label="Share link URL"
                      className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] text-xs font-mono text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="h-9 px-3.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {!shareUrl && status?.isShared && (
                <div className="p-3 rounded-xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)] text-xs text-[var(--brand-primary)] flex items-start gap-2">
                  <Link2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium">An active share link exists</div>
                    <div className="opacity-85 mt-0.5">
                      {status.expiresAt
                        ? `Expires ${new Date(status.expiresAt).toLocaleString()}.`
                        : 'No expiration date set.'}{' '}
                      Generate a new link to rotate the token or revoke access immediately.
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-primary)]">
                {status?.isShared ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRevoke()}
                    className="h-9 px-3 rounded-lg border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger-soft)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Revoke link</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <Lock className="w-3 h-3" />
                    <span>Private</span>
                  </span>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreateLink()}
                  className="h-9 px-4 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{status?.isShared ? 'Create new link' : 'Create share link'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
