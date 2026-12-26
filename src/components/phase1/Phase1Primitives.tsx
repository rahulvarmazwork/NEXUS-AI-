import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function SampleBadge({ label = 'Sample' }: { label?: string }) {
  return (
    <span className="inline-flex items-center text-[11px] font-mono font-medium text-[var(--accent-text)] shrink-0">
      · {label}
    </span>
  );
}

export function LoadingSkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-2xl nx-skeleton border border-[var(--border-primary)]"
        />
      ))}
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-8 text-center">
      <div className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-primary)] flex items-center justify-center mx-auto mb-3">
        <Inbox className="w-5 h-5 text-[var(--text-secondary)]" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-[var(--text-on-brand)] text-xs font-semibold nx-btn cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorStateCard({
  message = 'Unable to load this view right now.',
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-6 text-center"
    >
      <div className="w-10 h-10 rounded-full bg-[var(--bg-card)] border border-[var(--danger)]/35 flex items-center justify-center mx-auto mb-3">
        <AlertTriangle className="w-5 h-5 text-[var(--danger)]" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Could not load data</h3>
      <p className="text-xs text-[var(--text-secondary)] mt-1">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--danger)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Retry
      </button>
    </div>
  );
}

export function Phase1Banner({
  title,
  subtitle,
  rightSlot,
}: {
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[var(--border-primary)]">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
          <SampleBadge />
        </div>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{subtitle}</p>
      </div>
      {rightSlot && <div className="flex items-center gap-2 flex-wrap shrink-0">{rightSlot}</div>}
    </div>
  );
}
