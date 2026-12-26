import React, { useState } from 'react';
import { CheckCircle2, Circle, FileText, Link2, ListChecks, X } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { SampleBadge } from './Phase1Primitives';

type ContextTab = 'plan' | 'sources' | 'files';

export function ContextPanel() {
  const { contextPanelOpen, setContextPanelOpen, files, tenders, mode } = useWorkspacePhase1();
  const { navigate } = useNexus();
  const [tab, setTab] = useState<ContextTab>('plan');

  if (!contextPanelOpen) return null;

  const samplePlanSteps = [
    { id: 's1', label: 'Understand goal & limits', status: 'done' as const },
    { id: 's2', label: 'Search matching tenders', status: 'done' as const },
    { id: 's3', label: 'Extract eligibility & EMD clauses', status: 'waiting' as const },
    { id: 's4', label: 'Build checklist & timeline', status: 'waiting' as const },
    { id: 's5', label: 'Verify citations before report', status: 'waiting' as const },
  ];

  const content = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-[var(--border-primary)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-[var(--text-primary)] truncate">Context panel</span>
          <SampleBadge />
        </div>
        <button
          type="button"
          onClick={() => setContextPanelOpen(false)}
          aria-label="Close context panel"
          className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer sp-transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 pt-3 pb-2 border-b border-[var(--border-primary)] flex items-center gap-1 shrink-0">
        {[
          { id: 'plan' as const, label: 'Plan steps', icon: ListChecks },
          { id: 'sources' as const, label: 'Sources', icon: Link2 },
          { id: 'files' as const, label: 'Files', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium cursor-pointer sp-transition whitespace-nowrap ${
                active
                  ? 'bg-[var(--bg-selected)] text-[var(--brand-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {tab === 'plan' && (
          <div className="space-y-2.5">
            <p className="text-xs text-[var(--text-secondary)]">
              Current mode: <span className="font-semibold text-[var(--text-primary)] capitalize">{mode}</span> · Max 12 tool calls per task.
            </p>
            <ul className="space-y-2">
              {samplePlanSteps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-primary)]"
                >
                  {step.status === 'done' ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)]">{step.label}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] capitalize">{step.status}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === 'sources' && (
          <ul className="space-y-2">
            {tenders.slice(0, 5).map((t) => (
              <li
                key={t.id}
                className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-primary)] space-y-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    navigate(`/tender/${t.id}`);
                    setContextPanelOpen(false);
                  }}
                  className="text-left text-xs font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  {t.title}
                </button>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {t.sourcePortal} · {t.lastUpdated}
                </div>
              </li>
            ))}
          </ul>
        )}

        {tab === 'files' && (
          <ul className="space-y-2">
            {files.map((f) => (
              <li
                key={f.id}
                className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-primary)] flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">{f.name}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {f.format} · {f.sizeKb} KB · {f.kind}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigate('/library');
                    setContextPanelOpen(false);
                  }}
                  className="text-[11px] font-medium text-[var(--brand-primary)] hover:underline shrink-0 cursor-pointer"
                >
                  Open
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop right sidebar panel */}
      <aside
        aria-label="Context panel"
        className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:right-0 lg:w-[300px] bg-[var(--bg-card)] border-l border-[var(--border-primary)] z-30 shadow-xl"
      >
        {content}
      </aside>

      {/* Mobile bottom sheet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Context panel"
        className="lg:hidden fixed inset-0 z-50 flex items-end"
      >
        <div className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" onClick={() => setContextPanelOpen(false)} />
        <div className="relative z-10 w-full max-h-[75vh] bg-[var(--bg-card)] border-t border-[var(--border-primary)] rounded-t-2xl overflow-hidden flex flex-col shadow-2xl">
          <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2 shrink-0" />
          {content}
        </div>
      </div>
    </>
  );
}
