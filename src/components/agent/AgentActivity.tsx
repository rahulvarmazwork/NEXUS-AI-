import React, { useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileSearch,
  ListChecks,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { AgentWorkflowEvent } from '../../../shared/types/agent';

const STAGE_LABELS: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  // Streamlined 6 core steps
  understand_request: { label: 'Understand request', icon: Brain },
  match_tenders: { label: 'Match tenders', icon: Search },
  check_evidence: { label: 'Verify evidence', icon: FileSearch },
  check_eligibility: { label: 'Eligibility & risks', icon: Scale },
  plan_solutions: { label: 'Solutions & plan', icon: ListChecks },
  generate_answer: { label: 'Final answer ready', icon: CheckCircle2 },
  // Connected real tools
  historical_winner_lookup: { label: 'Historical winners lookup', icon: Search },
  tender_comparison: { label: 'Side-by-side comparison', icon: Scale },
  financial_calculator: { label: 'EMD & financial calculation', icon: Sparkles },
  // Legacy thread compatibility
  intent_understanding: { label: 'Understanding request', icon: Brain },
  problem_analysis: { label: 'Analyzing the problem', icon: Sparkles },
  clarification_planner: { label: 'Checking missing details', icon: Clock },
  research_discovery: { label: 'Researching tenders', icon: Search },
  document_reader: { label: 'Reading uploaded files', icon: FileSearch },
  rag_retriever: { label: 'Retrieving relevant clauses', icon: FileSearch },
  evidence_validator: { label: 'Verifying evidence & sources', icon: CheckCircle2 },
  eligibility_engine: { label: 'Evaluating eligibility rules', icon: Scale },
  probability_engine: { label: 'Calculating readiness metrics', icon: Scale },
  risk_engine: { label: 'Identifying compliance risks', icon: ShieldAlert },
  solution_engine: { label: 'Generating solution options', icon: Sparkles },
  solution_comparison: { label: 'Comparing solution pathways', icon: ListChecks },
  action_planner: { label: 'Building action plan', icon: ListChecks },
  report_generator: { label: 'Verifying final result', icon: CheckCircle2 },
};

function statusLabel(status: AgentWorkflowEvent['status']): { text: string; color: string } {
  if (status === 'completed') return { text: 'Completed', color: 'text-[var(--success)]' };
  if (status === 'started') return { text: 'Running', color: 'text-[var(--brand-primary)]' };
  if (status === 'waiting_input') return { text: 'Needs your input', color: 'text-[var(--accent-text)]' };
  return { text: 'Failed', color: 'text-[var(--danger)]' };
}

export function AgentActivity({ events }: { events: AgentWorkflowEvent[] }) {
  const [expanded, setExpanded] = useState(false);
  const [openEventId, setOpenEventId] = useState<string | null>(null);

  const completedCount = useMemo(
    () => events.filter((e) => e.status === 'completed').length,
    [events]
  );

  if (events.length === 0) return null;

  const latest = events[events.length - 1];
  const latestMeta = STAGE_LABELS[latest.nodeName] || { label: latest.nodeName, icon: Clock };

  return (
    <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden shadow-[var(--shadow-card)]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] sp-transition cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
          <span className="text-[12.5px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
            Agent activity
          </span>
          <span className="text-[12.5px] text-[var(--text-secondary)] truncate">
            · {latestMeta.label}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[11.5px] font-mono tabular-nums text-[var(--text-secondary)]">
          <span>{completedCount} step{completedCount === 1 ? '' : 's'} executed</span>
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-[var(--border-primary)] bg-[var(--bg-subtle)] px-4 py-3 space-y-2 max-h-80 overflow-y-auto">
          {events.map((ev, idx) => {
            const meta = STAGE_LABELS[ev.nodeName] || { label: ev.nodeName, icon: Clock };
            const Icon = meta.icon;
            const st = statusLabel(ev.status);
            const isDetailOpen = openEventId === ev.id;
            const hasPayload = ev.payload && Object.keys(ev.payload).length > 0;

            return (
              <div key={ev.id} className="relative pl-6 pb-2 last:pb-0">
                {idx < events.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[9px] top-5 bottom-0 w-px bg-[var(--border-primary)]"
                  />
                )}
                <span className="absolute left-0 top-0.5 w-[18px] h-[18px] rounded-full bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-center">
                  {ev.status === 'failed' ? (
                    <XCircle className="w-3 h-3 text-[var(--danger)]" />
                  ) : (
                    <Icon className="w-2.5 h-2.5 text-[var(--brand-primary)]" />
                  )}
                </span>

                <button
                  type="button"
                  onClick={() => hasPayload && setOpenEventId(isDetailOpen ? null : ev.id)}
                  className={`w-full text-left flex items-start justify-between gap-3 ${hasPayload ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-[var(--text-primary)]">
                        {meta.label}
                      </span>
                      <span className={`text-[11px] font-medium ${st.color}`}>{st.text}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {ev.message}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)] shrink-0 tabular-nums">
                    {new Date(ev.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </button>

                {isDetailOpen && hasPayload && (
                  <pre className="mt-1.5 p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-primary)] text-[10px] font-mono text-[var(--text-secondary)] overflow-x-auto">
                    {JSON.stringify(ev.payload, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
