import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, ExternalLink, ListTree } from 'lucide-react';
import { MermaidDiagram } from './MermaidDiagram';

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return '';
}

function slugifyHeading(text: string, fallbackIdx: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || `sec-${fallbackIdx}`;
}

function semanticBoldClass(text: string): string {
  const upper = text.toUpperCase().trim();
  if (
    upper === 'PASS' ||
    upper === 'ELIGIBLE' ||
    upper === 'VERIFIED' ||
    upper === 'CONFIRMED' ||
    upper === 'COMPLETED' ||
    upper === 'BID RECOMMENDED' ||
    upper === 'LOW'
  ) {
    return 'text-[var(--success)]';
  }
  if (
    upper === 'FAIL' ||
    upper === 'INELIGIBLE' ||
    upper === 'NOT ELIGIBLE' ||
    upper === 'NOT RECOMMENDED' ||
    upper === 'MISSING' ||
    upper === 'EXPIRED' ||
    upper === 'HIGH' ||
    upper.startsWith('CRITICAL') ||
    upper.startsWith('HIGH RISK')
  ) {
    return 'text-[var(--danger)]';
  }
  if (
    upper === 'UNVERIFIED' ||
    upper === 'CONDITIONALLY ELIGIBLE' ||
    upper === 'CONDITIONALLY_ELIGIBLE' ||
    upper === 'CONDITIONAL' ||
    upper === 'MEDIUM' ||
    upper === 'BID AFTER RESOLVING GAPS' ||
    upper === 'INSUFFICIENT INFORMATION' ||
    upper === 'PARTIALLY_VERIFIED' ||
    upper.includes('NEEDS VERIFICATION')
  ) {
    return 'text-[var(--accent-text)]';
  }
  if (/^\d{4}_[A-Z0-9_]+$/.test(upper)) {
    return 'text-[var(--brand-primary)] font-mono text-[13.5px]';
  }
  return 'text-[var(--text-primary)]';
}

function CodeFence({
  language,
  rawCode,
  children,
}: {
  language: string;
  rawCode: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="my-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[var(--border-primary)] flex items-center justify-between text-[12px] font-mono text-[var(--text-secondary)]">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(rawCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] sp-transition cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] font-mono leading-relaxed text-[var(--text-primary)]">
        <code className={`hljs ${language ? `language-${language}` : ''}`}>{children}</code>
      </pre>
    </div>
  );
}

function safeHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('#/')
  ) {
    return trimmed;
  }
  return null;
}

export function MarkdownMessage({
  content,
  idPrefix = 'msg',
  compact = false,
  surface = 'auto',
}: {
  content: string;
  idPrefix?: string;
  compact?: boolean;
  surface?: 'auto' | 'light';
}) {
  const sectionHeadings = useMemo(() => {
    if (compact) return [];
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const found: Array<{ title: string; slug: string }> = [];
    let inFence = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('```')) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const m = trimmed.match(/^##\s+(.+)$/);
      if (m) {
        const title = m[1].trim();
        found.push({ title, slug: slugifyHeading(title, found.length) });
      }
    }
    return found;
  }, [content, compact]);

  const showSectionNav = !compact && sectionHeadings.length >= 2 && content.length > 420;
  let headingCounter = 0;
  const isLightOnly = surface === 'light';

  return (
    <div
      className={`nexus-prose min-w-0 ${
        isLightOnly
          ? 'text-[#17251F] [&_*]:!text-inherit [&_h1]:!text-[#17251F] [&_h2]:!text-[#17251F] [&_h3]:!text-[#17251F] [&_p]:!text-[#33443B] [&_li]:!text-[#33443B] [&_th]:!text-[#17251F] [&_td]:!text-[#33443B] [&_table]:!bg-white [&_thead]:!bg-[#F7F9F7]'
          : 'text-[var(--text-body)]'
      }`}
    >
      {showSectionNav && (
        <nav
          aria-label="Response sections"
          className="mb-4 px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] space-y-2"
        >
          <div className="flex items-center justify-between gap-2 nexus-prose-meta font-medium text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <ListTree className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>Sections</span>
            </span>
            <span className="font-mono text-[11.5px] tabular-nums">{sectionHeadings.length} steps</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {sectionHeadings.map((h, idx) => (
              <React.Fragment key={`${h.slug}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    const target = document.getElementById(`${idPrefix}-${h.slug}`);
                    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="shrink-0 px-2.5 py-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-primary)] sp-transition cursor-pointer whitespace-nowrap"
                >
                  {h.title.replace(/^STEP\s+(\d+)\s*[—–-]\s*/i, '$1. ').slice(0, 32)}
                </button>
                {idx < sectionHeadings.length - 1 && (
                  <span aria-hidden="true" className="text-[var(--text-secondary)] text-xs shrink-0">
                    /
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>
        </nav>
      )}

      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { ignoreMissing: true }]]}
        urlTransform={(url) => safeHref(url) || ''}
        components={{
          h1({ children }) {
            const txt = extractText(children);
            const slug = slugifyHeading(txt, headingCounter++);
            return (
              <h1
                id={`${idPrefix}-${slug}`}
                className="text-[22px] sm:text-[24px] font-[650] leading-[1.3] tracking-[-0.022em] mt-2 mb-3 text-[var(--text-primary)] scroll-mt-20"
              >
                {children}
              </h1>
            );
          },
          h2({ children }) {
            const txt = extractText(children);
            const slug = slugifyHeading(txt, headingCounter++);
            const stepMatch = txt.match(/^(STEP\s+\d+)\s*[—–-]\s*(.+)$/i);
            return (
              <h2
                id={`${idPrefix}-${slug}`}
                className="text-[17.5px] sm:text-[19px] font-semibold leading-[1.38] tracking-[-0.015em] mt-6 mb-2.5 pt-3 border-t border-[var(--border-primary)] first:border-t-0 first:pt-0 first:mt-1 text-[var(--text-primary)] flex flex-wrap items-baseline gap-2 scroll-mt-20"
              >
                {stepMatch ? (
                  <>
                    <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)]">
                      {stepMatch[1]}
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-secondary)]">
                      —
                    </span>
                    <span>{stepMatch[2]}</span>
                  </>
                ) : (
                  children
                )}
              </h2>
            );
          },
          h3({ children }) {
            const txt = extractText(children);
            const slug = slugifyHeading(txt, headingCounter++);
            return (
              <h3
                id={`${idPrefix}-${slug}`}
                className="text-[15.5px] sm:text-[16px] font-semibold leading-[1.45] tracking-[-0.01em] mt-4 mb-1.5 text-[var(--text-primary)] scroll-mt-20"
              >
                {children}
              </h3>
            );
          },
          h4({ children }) {
            return (
              <h4 className="text-[14.5px] font-semibold leading-[1.45] mt-3 mb-1 text-[var(--text-primary)]">
                {children}
              </h4>
            );
          },
          p({ children }) {
            return (
              <p className="my-2.5 first:mt-0 last:mb-0 text-[15px] font-normal leading-[1.72] text-[var(--text-body)]">
                {children}
              </p>
            );
          },
          strong({ children }) {
            const txt = extractText(children);
            return (
              <strong className={`font-semibold tabular-nums ${semanticBoldClass(txt)}`}>
                {children}
              </strong>
            );
          },
          em({ children }) {
            return <em className="italic text-[var(--text-secondary)]">{children}</em>;
          },
          a({ href, children }) {
            const safe = safeHref(href);
            if (!safe) {
              return <span className="text-[var(--text-body)]">{children}</span>;
            }
            const isInternal = safe.startsWith('#/');
            return (
              <a
                href={safe}
                target={isInternal ? undefined : '_blank'}
                rel={isInternal ? undefined : 'noopener noreferrer'}
                className="text-[var(--brand-primary)] hover:underline inline-flex items-center gap-0.5 font-medium break-words sp-transition"
              >
                <span>{children}</span>
                {!isInternal && <ExternalLink className="w-3 h-3 inline shrink-0" />}
              </a>
            );
          },
          blockquote({ children }) {
            return (
              <blockquote className="my-3.5 px-4 py-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-[14px] text-[var(--text-body)] leading-[1.65] [&>p]:my-1">
                {children}
              </blockquote>
            );
          },
          hr() {
            return <hr className="my-5 border-0 border-t border-[var(--border-primary)]" />;
          },
          ul({ children, className }) {
            const isTaskList = typeof className === 'string' && className.includes('contains-task-list');
            return (
              <ul
                className={`my-2.5 space-y-1.5 text-[15px] leading-[1.68] text-[var(--text-body)] ${
                  isTaskList
                    ? 'pl-1 list-none'
                    : 'pl-5 list-disc marker:text-[var(--brand-primary)] [&_ul]:mt-1.5 [&_ol]:mt-1.5'
                }`}
              >
                {children}
              </ul>
            );
          },
          ol({ children }) {
            return (
              <ol className="my-2.5 pl-5 list-decimal space-y-1.5 text-[15px] leading-[1.68] text-[var(--text-body)] marker:font-semibold marker:text-[var(--brand-primary)] [&_ul]:mt-1.5 [&_ol]:mt-1.5">
                {children}
              </ol>
            );
          },
          li({ children, className }) {
            const isTask = typeof className === 'string' && className.includes('task-list-item');
            return (
              <li
                className={`${
                  isTask ? 'flex items-start gap-2.5 list-none' : ''
                } text-[15px] leading-[1.68] text-[var(--text-body)]`}
              >
                {children}
              </li>
            );
          },
          input({ type, checked }) {
            if (type === 'checkbox') {
              return (
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  readOnly
                  aria-label={checked ? 'Completed item' : 'Pending item'}
                  className="mt-1.5 h-4 w-4 rounded border-[var(--border-primary)] accent-[var(--brand-primary)] shrink-0 cursor-default"
                />
              );
            }
            return null;
          },
          table({ children }) {
            return (
              <div className="my-4 w-full overflow-x-auto rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
                <table className="w-full min-w-[460px] text-[13.5px] text-left border-collapse">
                  {children}
                </table>
              </div>
            );
          },
          thead({ children }) {
            return (
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-primary)]">
                {children}
              </thead>
            );
          },
          tbody({ children }) {
            return <tbody className="divide-y divide-[var(--border-primary)]">{children}</tbody>;
          },
          tr({ children }) {
            return <tr className="hover:bg-[var(--bg-hover)] sp-transition">{children}</tr>;
          },
          th({ children }) {
            return (
              <th className="px-3.5 py-2.5 font-semibold text-[12px] tracking-[0.02em] text-[var(--text-primary)] whitespace-nowrap">
                {children}
              </th>
            );
          },
          td({ children }) {
            return (
              <td className="px-3.5 py-2.5 text-[var(--text-body)] tabular-nums align-top break-words">
                {children}
              </td>
            );
          },
          pre({ children }) {
            if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(children)) {
              const cls = children.props.className || '';
              const langMatch = cls.match(/language-([^\s]+)/);
              const lang = (langMatch?.[1] || '').toLowerCase();
              const rawCode = extractText(children.props.children).replace(/\n$/, '');
              if (lang === 'mermaid') {
                return <MermaidDiagram code={rawCode} />;
              }
              return (
                <CodeFence language={lang} rawCode={rawCode}>
                  {children.props.children}
                </CodeFence>
              );
            }
            return (
              <pre className="my-4 p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-x-auto text-[13px] font-mono text-[var(--text-primary)]">
                {children}
              </pre>
            );
          },
          code({ className, children, ...rest }) {
            const isBlockCode = typeof className === 'string' && (className.includes('language-') || className.includes('hljs'));
            if (isBlockCode) {
              return (
                <code className={className} {...rest}>
                  {children}
                </code>
              );
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-primary)] font-mono text-[13px] text-[var(--brand-primary)] break-words"
                {...rest}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
