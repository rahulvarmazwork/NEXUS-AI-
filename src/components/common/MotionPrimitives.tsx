import React, { useEffect, useRef, useState } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AnimatedNumber({
  value,
  duration = 520,
  formatter,
  className = '',
}: {
  value: number;
  duration?: number;
  formatter?: (val: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(() => (prefersReducedMotion() ? value : 0));
  const prevRef = useRef<number>(prefersReducedMotion() ? value : 0);

  useEffect(() => {
    if (prefersReducedMotion() || !Number.isFinite(value)) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = to;
        setDisplay(to);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, duration]);

  const text = formatter ? formatter(Math.round(display)) : Math.round(display).toLocaleString('en-IN');
  return <span className={`tabular-nums ${className}`}>{text}</span>;
}

export function RevealSection({
  children,
  className = '',
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined' || prefersReducedMotion()) return true;
    return !('IntersectionObserver' in window);
  });

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`nx-reveal ${visible ? 'nx-reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function TypingIndicator({ label = 'Analysing with NEXUS AI' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="inline-flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="w-2 h-2 rounded-full bg-[var(--brand-primary)] nx-typing-dot" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 rounded-full bg-[var(--success)] nx-typing-dot" style={{ animationDelay: '160ms' }} />
        <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)] nx-typing-dot" style={{ animationDelay: '320ms' }} />
      </span>
      <span className="font-medium text-[var(--text-primary)]">{label}</span>
    </div>
  );
}

export function ProcessingBar({ label }: { label?: string }) {
  return (
    <div role="progressbar" aria-label={label || 'Processing'} className="space-y-1.5 w-full">
      {label && <div className="text-xs font-medium text-[var(--brand-primary)]">{label}</div>}
      <div className="h-1.5 w-full rounded-full nx-progress-bar" />
    </div>
  );
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function SkeletonBlock({ className = 'h-4 w-full rounded-lg' }: { className?: string }) {
  return <div aria-hidden="true" className={`nx-skeleton ${className}`} />;
}

export function AiScanBanner({
  matchedCount,
  totalCount,
  activeCorrigendaCount,
  scanning,
  onToggleScan,
}: {
  matchedCount: number;
  totalCount: number;
  activeCorrigendaCount: number;
  scanning: boolean;
  onToggleScan: () => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const isAnimating = scanning && !reducedMotion;

  return (
    <div
      role="status"
      aria-live="polite"
      className="nx-scan-strip rounded-2xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
    >
      <div
        aria-hidden="true"
        className={`nx-scan-beam ${!isAnimating ? 'nx-scan-beam-paused' : ''}`}
      />
      <div className="relative z-10 flex items-center gap-3 min-w-0">
        <div className="relative shrink-0 w-3 h-3 flex items-center justify-center">
          {isAnimating && (
            <span className="absolute inset-0 rounded-full bg-[var(--brand-primary)]/40 nx-radar-ring" />
          )}
          <span
            className={`relative w-2.5 h-2.5 rounded-full transition-colors ${
              scanning ? 'bg-[var(--brand-primary)]' : 'bg-[var(--text-secondary)]'
            }`}
          />
        </div>
        <div className="min-w-0 text-xs sm:text-[13px] text-[var(--text-body)] leading-snug">
          <span className="font-semibold text-[var(--text-primary)]">
            {scanning ? 'AI Discovery Scan Active' : 'AI Discovery Scan Paused'}
          </span>
          <span className="text-[var(--text-secondary)]">
            {' '}
            · Matching <strong className="text-[var(--brand-primary)] tabular-nums">{matchedCount}</strong> of{' '}
            <span className="tabular-nums">{totalCount}</span> notices
            {activeCorrigendaCount > 0 && (
              <>
                {' '}
                · <strong className="text-[var(--warning)] tabular-nums">{activeCorrigendaCount}</strong> active corrigenda
              </>
            )}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleScan}
        className="relative z-10 self-start sm:self-auto shrink-0 nx-btn px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--brand-primary)] cursor-pointer whitespace-nowrap"
      >
        {scanning ? 'Pause scan' : 'Resume scan'}
      </button>
    </div>
  );
}

export function RiskIndicatorBar({
  label,
  detail,
  valuePct,
  tone,
}: {
  label: string;
  detail: string;
  valuePct: number;
  tone: 'emerald' | 'amber' | 'tangerine' | 'crimson';
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [inView, setInView] = useState<boolean>(() => {
    if (typeof window === 'undefined' || prefersReducedMotion()) return true;
    return !('IntersectionObserver' in window);
  });

  useEffect(() => {
    if (inView || reducedMotion) {
      setInView(true);
      return;
    }
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, reducedMotion]);

  const clamped = Math.max(0, Math.min(100, Math.round(valuePct)));
  const fillColor =
    tone === 'crimson'
      ? 'bg-[var(--danger)]'
      : tone === 'tangerine' || tone === 'amber'
        ? 'bg-[var(--warning)]'
        : 'bg-[var(--success)]';
  const labelColor =
    tone === 'crimson'
      ? 'text-[var(--danger)]'
      : tone === 'tangerine' || tone === 'amber'
        ? 'text-[var(--warning)]'
        : 'text-[var(--success)]';
  const levelText =
    tone === 'crimson'
      ? 'High'
      : tone === 'tangerine' || tone === 'amber'
        ? 'Moderate'
        : 'Healthy';

  return (
    <div ref={ref} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[var(--text-primary)]">{label}</span>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-[11px] font-semibold ${labelColor}`}>
            {levelText}
          </span>
          <AnimatedNumber
            value={inView ? clamped : 0}
            duration={620}
            formatter={(v) => `${v}%`}
            className="font-semibold font-mono text-[var(--text-primary)] min-w-[34px] text-right"
          />
        </div>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-2 w-full rounded-full bg-[var(--bg-elevated)] border border-[var(--border-primary)]/50 overflow-hidden"
      >
        <div
          style={{ transform: `scaleX(${inView ? clamped / 100 : 0})` }}
          className={`h-full w-full rounded-full nx-risk-fill ${fillColor}`}
        />
      </div>
      <p className="text-[11px] text-[var(--text-secondary)] leading-snug">{detail}</p>
    </div>
  );
}
