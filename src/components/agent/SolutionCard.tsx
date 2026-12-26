import React from 'react';
import { Check } from 'lucide-react';
import type { AgentSolutionOption } from '../../../shared/types/agent';

export function SolutionCard({
  solutions,
  onSelectSolution,
}: {
  solutions: AgentSolutionOption[];
  onSelectSolution: (solutionId: string) => void;
}) {
  return (
    <div className="space-y-3">
      {solutions.map((sol) => (
        <div
          key={sol.id}
          className={`p-4 rounded-xl border transition-colors space-y-2.5 shadow-[var(--shadow-card)] ${
            sol.isSelected
              ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]'
              : 'border-[var(--border-primary)] bg-[var(--bg-card)]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)]">{sol.title}</div>
              <div className="mt-0.5 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                Feasibility {sol.feasibilityScore}/100 · Timeline ~{sol.timelineDays} days · {sol.costImpact}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectSolution(sol.id)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                sol.isSelected
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)]'
              }`}
            >
              {sol.isSelected && <Check className="w-3.5 h-3.5" />}
              <span>{sol.isSelected ? 'Selected Plan' : 'Choose Strategy'}</span>
            </button>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{sol.summary}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
            <div>
              <div className="font-medium text-[var(--success)] mb-1">Advantages</div>
              <ul className="space-y-1 text-[var(--text-secondary)]">
                {sol.pros.map((p, idx) => (
                  <li key={idx}>• {p}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="font-medium text-[var(--accent-text)] mb-1">Watchouts &amp; Requirements</div>
              <ul className="space-y-1 text-[var(--text-secondary)]">
                {sol.cons.map((c, idx) => (
                  <li key={idx}>• {c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
