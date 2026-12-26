import React from 'react';
import {
  ArrowUpRight,
  Award,
  Compass,
  FileSearch,
  GitCompareArrows,
  Lightbulb,
  ListChecks,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export interface WelcomeStarter {
  id: string;
  title: string;
  prompt: string;
  tenderId: string | null;
  icon:
    | 'tenders'
    | 'document'
    | 'eligibility'
    | 'risks'
    | 'winners'
    | 'compare'
    | 'plan'
    | 'solve';
}

export const WELCOME_STARTERS: WelcomeStarter[] = [
  {
    id: 'discover',
    title: 'Find government tenders for my company.',
    prompt:
      'Find government tenders for my IT & software company (ABC Technologies, turnover ₹65 Lakhs, 2 years experience, GST active).',
    tenderId: null,
    icon: 'tenders',
  },
  {
    id: 'analyse-doc',
    title: 'Analyse a tender PDF.',
    prompt:
      'Analyse the Maharashtra e-Governance Cloud & Cybersecurity Portal RFP (2026_NIC_IT_40812_1) for mandatory requirements, EMD, deadlines, and clauses.',
    tenderId: 'tnd-it-01',
    icon: 'document',
  },
  {
    id: 'eligibility',
    title: "Check my company's eligibility.",
    prompt:
      "Check my company's eligibility for the Maharashtra e-Governance Citizen Portal tender (2026_NIC_IT_40812_1) and explain PASS, FAIL, or UNVERIFIED clauses.",
    tenderId: 'tnd-it-01',
    icon: 'eligibility',
  },
  {
    id: 'risks',
    title: 'Identify disqualification risks.',
    prompt:
      'Identify disqualification risks, missing documents, and rejection clauses for tender 2026_NIC_IT_40812_1.',
    tenderId: 'tnd-it-01',
    icon: 'risks',
  },
  {
    id: 'winners',
    title: 'Research historical tender winners.',
    prompt:
      'Who won similar railway and highway government tenders previously? Separate confirmed awards from inferred records.',
    tenderId: null,
    icon: 'winners',
  },
  {
    id: 'compare',
    title: 'Compare government procurement opportunities.',
    prompt:
      'Compare the open IT government procurement opportunities (2026_NIC_IT_40812_1, 2026_GEM_IT_991420, and 2026_KEONICS_IT_30218) across value, EMD, deadlines, and requirements.',
    tenderId: null,
    icon: 'compare',
  },
  {
    id: 'action-plan',
    title: 'Build a complete bid preparation strategy.',
    prompt:
      'Build a complete bid preparation strategy, document checklist, and step-by-step action plan for the Municipal Citizen Grievance SaaS GeM tender (2026_GEM_IT_991420).',
    tenderId: 'tnd-it-02',
    icon: 'plan',
  },
  {
    id: 'solve',
    title: 'Solve a business or procurement problem.',
    prompt:
      'Our turnover is lower than the mandatory tender requirement — suggest ethical, compliant solutions such as JV partnerships, MSME exemptions, or better-fit tenders.',
    tenderId: null,
    icon: 'solve',
  },
];

function StarterIcon({ type }: { type: WelcomeStarter['icon'] }) {
  switch (type) {
    case 'tenders':
      return <Compass className="w-4 h-4 text-[var(--brand-primary)]" />;
    case 'document':
      return <FileSearch className="w-4 h-4 text-[var(--brand-primary)]" />;
    case 'eligibility':
      return <Scale className="w-4 h-4 text-[var(--brand-primary)]" />;
    case 'risks':
      return <ShieldAlert className="w-4 h-4 text-[var(--danger)]" />;
    case 'winners':
      return <Award className="w-4 h-4 text-[var(--warning)]" />;
    case 'compare':
      return <GitCompareArrows className="w-4 h-4 text-[var(--info)]" />;
    case 'plan':
      return <ListChecks className="w-4 h-4 text-[var(--success)]" />;
    default:
      return <Lightbulb className="w-4 h-4 text-[var(--warning)]" />;
  }
}

export function WelcomeScreen({
  onSelectStarter,
  disabled,
}: {
  onSelectStarter: (starter: WelcomeStarter) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[820px] mx-auto space-y-7">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-primary)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>BidMitra · NEXUS AI Copilot</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
            What can I help you solve today?
          </h1>
          <p className="text-[15px] text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed">
            Research opportunities, analyse tender documents, evaluate eligibility, understand risks and build intelligent business strategies.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {WELCOME_STARTERS.map((starter) => (
            <button
              key={starter.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectStarter(starter)}
              className="group text-left p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-hover)] sp-transition cursor-pointer disabled:opacity-60 flex flex-col justify-between gap-3 min-h-[108px] shadow-[var(--shadow-card)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-8 h-8 rounded-lg bg-[var(--brand-soft)] flex items-center justify-center shrink-0">
                  <StarterIcon type={starter.icon} />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-secondary)] group-hover:text-[var(--accent-primary)] sp-transition shrink-0" />
              </div>
              <div className="text-[13.5px] font-medium text-[var(--text-primary)] leading-snug">
                {starter.title}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
