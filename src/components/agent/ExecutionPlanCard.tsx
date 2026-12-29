import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ListChecks,
  Loader2,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import type { AgentPlanState, AgentPlanStep } from '../../services/agentService';

const PHASE_LABELS: Record<AgentPlanStep['phase'], string> = {
  goal: 'Goal',
  plan: 'Plan',
  tools: 'Tools',
  check: 'Check',
  report: 'Report',
};

function StepIcon({ status }: { status: AgentPlanStep['status'] }) {
  if (status === 'completed') return <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0 mt-0.5" />;
  if (status === 'running') return <Loader2 className="w-3.5 h-3.5 text-[var(--brand-primary)] animate-spin shrink-0 mt-0.5" />;
  if (status === 'failed') return <XCircle className="w-3.5 h-3.5 text-[var(--danger)] shrink-0 mt-0.5" />;
  if (status === 'skipped') return <MinusCircle className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0 mt-0.5" />;
  return <Circle className="w-3.5 h-3.5 text-[var(--text-secondary)]/60 shrink-0 mt-0.5" />;
}

export function extractPlanFromStepEvents(
  stepEvents: Array<{ nodeName: string; message: string; status: string }>
): AgentPlanState | null {
  const planEvents = stepEvents.filter((e) => e.nodeName.startsWith('plan_'));
  if (planEvents.length === 0) return null;

  const steps: AgentPlanStep[] = planEvents.map((e, idx) => {
    const phaseRaw = e.nodeName.replace(/^plan_/, '') as AgentPlanStep['phase'];
    const phase: AgentPlanStep['phase'] =
      phaseRaw === 'goal' || phaseRaw === 'plan' || phaseRaw === 'tools' || phaseRaw === 'check' || phaseRaw === 'report'
        ? phaseRaw
        : 'tools';
    const colonIdx = e.message.indexOf(': ');
    const label = colonIdx > 0 ? e.message.slice(0, colonIdx) : e.message;
    const detail = colonIdx > 0 ? e.message.slice(colonIdx + 2) : undefined;
    const statusRaw = e.status as AgentPlanStep['status'];
    const status: AgentPlanStep['status'] =
      statusRaw === 'completed' ||
      statusRaw === 'running' ||
      statusRaw === 'failed' ||
      statusRaw === 'skipped'
        ? statusRaw
        : 'pending';
    return { id: `saved-${idx}`, phase, label, status, detail };
  });

  const goalStep = steps.find((s) => s.phase === 'goal');
  return {
    goal: goalStep?.detail || goalStep?.label || 'Multi-step task',
    steps,
  };
}

export function ExecutionPlanCard({
  plan,
  defaultOpen = false,
  isLive = false,
}: {
  plan: AgentPlanState;
  defaultOpen?: boolean;
  isLive?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const completedCount = plan.steps.filter((s) => s.status === 'completed').length;
  const failedCount = plan.steps.filter((s) => s.status === 'failed').length;
  const totalCount = plan.steps.length;

  return (
    <div className="max-w-[820px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden shadow-[var(--shadow-card)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-hover)] sp-transition cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isLive ? (
            <Loader2 className="w-3.5 h-3.5 text-[var(--brand-primary)] animate-spin shrink-0" />
          ) : (
            <ListChecks className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
          )}
          <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
            {isLive ? 'Planning Mode · Running' : 'Planning Mode'}
          </span>
          <span className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
            · {completedCount}/{totalCount} steps{failedCount > 0 ? ` (${failedCount} failed)` : ''}
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-3.5 py-2.5 border-t border-[var(--border-primary)] bg-[var(--bg-subtle)] space-y-2">
          {plan.steps.map((step) => (
            <div key={step.id} className="flex items-start gap-2.5 text-[12.5px] leading-snug">
              <StepIcon status={step.status} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
                    {PHASE_LABELS[step.phase]}
                  </span>
                  <span className="font-medium text-[var(--text-primary)]">{step.label}</span>
                </div>
                {step.detail && (
                  <div className="text-[12px] text-[var(--text-secondary)] mt-0.5 break-words">
                    {step.detail}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
