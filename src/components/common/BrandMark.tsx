import React from 'react';

export function BrandMark({
  size = 28,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0 }}
    >
      <rect
        width="64"
        height="64"
        rx="16"
        style={{ fill: 'var(--brand-mark-bg)' }}
      />
      <g
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: 'var(--brand-mark-fg)' }}
      >
        <path d="M21 14V50" />
        <path d="M21 50L43 14" />
        <path d="M43 14V50" />
      </g>
      <circle
        cx="46"
        cy="13"
        r="5.5"
        style={{ fill: 'var(--brand-mark-dot)' }}
      />
    </svg>
  );
}
