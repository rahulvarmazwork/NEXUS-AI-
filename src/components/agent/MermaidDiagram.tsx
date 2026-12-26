import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, GitBranch } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

let mermaidLoader: Promise<typeof import('mermaid')['default']> | null = null;

function loadMermaid() {
  if (!mermaidLoader) {
    mermaidLoader = import('mermaid').then((m) => m.default);
  }
  return mermaidLoader;
}

function sanitizeAndMountSvg(host: HTMLDivElement, svgMarkup: string) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const rootSvg = doc.documentElement;
  if (!rootSvg || rootSvg.nodeName.toLowerCase() !== 'svg') {
    host.textContent = '';
    return;
  }

  rootSvg.querySelectorAll('script').forEach((el) => el.remove());
  const allElements = rootSvg.querySelectorAll('*');
  allElements.forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (
        attr.name.toLowerCase().startsWith('on') ||
        (attr.name.toLowerCase() === 'href' && attr.value.trim().toLowerCase().startsWith('javascript:'))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });

  const imported = document.importNode(rootSvg, true);
  host.replaceChildren(imported);
}

export function MermaidDiagram({ code }: { code: string }) {
  const { theme } = useTheme();
  const reactId = useId().replace(/[:]/g, '');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const svgHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const cleaned = code.trim();
    if (!cleaned) return;

    loadMermaid()
      .then(async (mermaid) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          fontFamily: '"DM Sans", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
          themeVariables:
            theme === 'dark'
              ? {
                  darkMode: true,
                  background: '#1D2840',
                  primaryColor: '#24324A',
                  primaryTextColor: '#F4F1EA',
                  primaryBorderColor: '#FF5A4E',
                  lineColor: '#B5BECE',
                  secondaryColor: '#2B3952',
                  secondaryTextColor: '#DCE1EA',
                  secondaryBorderColor: '#354057',
                  tertiaryColor: '#141B2D',
                  tertiaryTextColor: '#F4F1EA',
                  edgeLabelBackground: '#1D2840',
                }
              : {
                  darkMode: false,
                  background: '#F7F9F7',
                  primaryColor: '#E8F2ED',
                  primaryTextColor: '#17251F',
                  primaryBorderColor: '#0F5C45',
                  lineColor: '#68746E',
                  secondaryColor: '#FFFFFF',
                  secondaryTextColor: '#33443B',
                  secondaryBorderColor: '#DCE8E0',
                  tertiaryColor: '#FFF3E6',
                  tertiaryTextColor: '#17251F',
                  edgeLabelBackground: '#FFFFFF',
                },
        });
        const renderId = `bidmitra-mermaid-${reactId}-${Date.now()}`;
        const result = await mermaid.render(renderId, cleaned);
        if (active) {
          setSvg(result.svg);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not render flowchart');
          setSvg('');
        }
      });

    return () => {
      active = false;
    };
  }, [code, theme, reactId]);

  useEffect(() => {
    if (!svg || !svgHostRef.current) return;
    sanitizeAndMountSvg(svgHostRef.current, svg);
  }, [svg]);

  return (
    <div className="my-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden shadow-[var(--shadow-card)]">
      <div className="px-4 py-2 border-b border-[var(--border-primary)] flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <GitBranch className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          <span>Flowchart (Mermaid)</span>
        </span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] sp-transition cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {svg ? (
        <div
          ref={svgHostRef}
          className="p-4 overflow-x-auto flex justify-center [&_svg]:max-w-full [&_svg]:h-auto bg-[var(--bg-subtle)]"
        />
      ) : error ? (
        <div className="p-4 space-y-2">
          <div className="text-[11.5px] text-[var(--accent-text)]">
            Flowchart preview unavailable — showing raw Mermaid syntax:
          </div>
          <pre className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-primary)] overflow-x-auto text-[12px] font-mono text-[var(--text-primary)]">
            <code>{code}</code>
          </pre>
        </div>
      ) : (
        <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
          Rendering flowchart…
        </div>
      )}
    </div>
  );
}
