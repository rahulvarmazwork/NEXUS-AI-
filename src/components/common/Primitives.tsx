import React from 'react';
import { ExternalLink, ShieldCheck, AlertTriangle, XCircle, Clock, TrendingUp, TrendingDown } from 'lucide-react';
import { labelize, statusColorClass } from '../../utils/formatters';
import { AnimatedNumber } from './MotionPrimitives';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[var(--border-primary)]">
      <div className="min-w-0">
        {kicker && (
          <p className="text-xs font-medium text-[var(--brand-primary)] mb-1.5 tracking-tight">
            {kicker}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export function StatusLabel({ status, showIcon = true }: { status: string; showIcon?: boolean }) {
  const s = status.toLowerCase();
  const color = statusColorClass(status);
  let Icon = Clock;
  if (['confirmed', 'verified', 'open', 'completed', 'approved', 'matched', 'active sample', 'configured (sample)', 'public open data', 'quoted'].includes(s)) {
    Icon = ShieldCheck;
  } else if (['delayed', 'rejected', 'cancelled', 'not_matched', 'suspended', 'closed', 'critical', 'commercial licence required'].includes(s)) {
    Icon = XCircle;
  } else if (['inferred', 'candidate', 'corrigendum', 'pending_review', 'needs_review', 'missing_evidence', 'manual_review', 'ongoing', 'evaluation', 'discovery', 'sent', 'verify terms', 'reviewing', 'preparing'].includes(s)) {
    Icon = AlertTriangle;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>{labelize(status)}</span>
    </span>
  );
}

export function KpiMetric({
  label,
  value,
  meta,
  icon: Icon,
  accent = 'emerald',
  trend,
  valueFormatter,
  staggerIndex,
  onClick,
}: {
  label: string;
  value: string | number;
  meta: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'emerald' | 'tangerine' | 'navy';
  trend?: { label: string; positive?: boolean };
  valueFormatter?: (val: number) => string;
  staggerIndex?: number;
  onClick?: () => void;
}) {
  const Comp = onClick ? 'button' : 'div';
  const iconWrap =
    accent === 'tangerine'
      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
      : accent === 'navy'
        ? 'bg-[var(--info-soft)] text-[var(--info)]'
        : 'bg-[var(--success-soft)] text-[var(--success)]';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={typeof staggerIndex === 'number' ? ({ '--nx-i': staggerIndex } as React.CSSProperties) : undefined}
      className={`group text-left bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5 nx-card ${
        typeof staggerIndex === 'number' ? 'nx-stagger-item' : ''
      } ${
        onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium text-[var(--text-secondary)] leading-snug">{label}</div>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${iconWrap}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="text-2xl sm:text-[26px] font-bold text-[var(--text-primary)] tabular-nums tracking-tight leading-none font-display">
          {typeof value === 'number' ? (
            <AnimatedNumber value={value} formatter={valueFormatter} />
          ) : (
            value
          )}
        </div>
        {trend && (
          <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 nx-badge-pop ${
              trend.positive === false ? 'text-[var(--danger)]' : 'text-[var(--success)]'
            }`}
          >
            {trend.positive === false ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
            <span>{trend.label}</span>
          </span>
        )}
      </div>
      <div className="mt-2 text-xs text-[var(--text-secondary)] leading-snug">{meta}</div>
    </Comp>
  );
}

export function ExternalPortalLink({
  href,
  label,
  className = '',
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand-primary)] hover:text-[var(--brand-hover)] hover:underline whitespace-nowrap shrink-0 transition-colors ${className}`}
    >
      <span>{label}</span>
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
    </a>
  );
}

export function DataNoticeBar({ text }: { text: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-2.5 bg-[var(--brand-soft)] border border-[var(--brand-soft-border)] rounded-xl text-xs text-[var(--text-body)]">
      <span>{text}</span>
      <span className="font-mono text-[var(--text-secondary)] shrink-0">Demo dataset · Not legal or investment advice</span>
    </div>
  );
}

export function EmptyState({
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
    <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-10 text-center">
      <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-[var(--text-on-brand)] text-sm font-semibold hover:bg-[var(--brand-hover)] nx-btn cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function VerificationTag({
  status,
  dataType,
}: {
  status: 'Verified' | 'Delayed' | 'Estimated' | 'Unverified';
  dataType?: string;
}) {
  const color =
    status === 'Verified'
      ? 'text-[var(--success)]'
      : status === 'Delayed' || status === 'Estimated'
        ? 'text-[var(--warning)]'
        : 'text-[var(--danger)]';

  const Icon = status === 'Verified' ? ShieldCheck : status === 'Unverified' ? XCircle : AlertTriangle;

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3 h-3 shrink-0" />
      <span>{status}{dataType ? ` · ${dataType}` : ''}</span>
    </span>
  );
}
