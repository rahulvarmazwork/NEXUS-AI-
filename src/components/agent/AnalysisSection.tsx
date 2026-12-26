import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AgentFullReport } from '../../../shared/types/agent';
import { useTheme } from '../../context/ThemeContext';
import { AgentFlowchart } from './AgentFlowchart';
import { EligibilityCard, EligibilityStatusBadge } from './EligibilityCard';
import { EvidenceCard } from './EvidenceCard';
import { RiskCard } from './RiskCard';
import { SolutionCard } from './SolutionCard';
import { ActionPlan } from './ActionPlan';
import { MarkdownMessage } from './MarkdownMessage';

function CollapsibleSection({
  title,
  summaryText,
  defaultOpen = false,
  forceOpen,
  onToggle,
  children,
}: {
  title: string;
  summaryText?: string;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = forceOpen !== undefined ? forceOpen : internalOpen;

  return (
    <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden shadow-[var(--shadow-card)]">
      <button
        type="button"
        onClick={() => {
          if (onToggle) onToggle();
          else setInternalOpen((v) => !v);
        }}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] sp-transition cursor-pointer"
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[var(--text-primary)]">{title}</div>
          {summaryText && (
            <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
              {summaryText}
            </div>
          )}
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
        )}
      </button>
      {open && (
        <div className="border-t border-[var(--border-primary)] p-4 bg-[var(--bg-subtle)]">
          {children}
        </div>
      )}
    </div>
  );
}

export function AnalysisSection({
  report,
  onInspectEvidence,
  onSelectSolution,
  onToggleTask,
  onOpenExternalTender,
}: {
  report: AgentFullReport;
  onInspectEvidence: (evidenceId: string | null) => void;
  onSelectSolution: (solutionId: string) => void;
  onToggleTask: (taskId: string) => void;
  onOpenExternalTender?: (tenderId: string) => void;
}) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [allExpanded, setAllExpanded] = useState(false);
  const [manualOpens, setManualOpens] = useState<Record<string, boolean>>({ A: true });

  const getOpen = (key: string, defaultOpen = false) => {
    if (allExpanded) return true;
    if (manualOpens[key] !== undefined) return manualOpens[key];
    return defaultOpen;
  };

  const toggleSection = (key: string, defaultOpen = false) => {
    const current = getOpen(key, defaultOpen);
    setManualOpens((prev) => ({ ...prev, [key]: !current }));
  };

  const handleExpandAllToggle = () => {
    setAllExpanded((prev) => !prev);
    setManualOpens({});
  };

  const b = report.probability.readinessBreakdown;
  const breakdownData = [
    { name: 'Docs', score: b.documentCompleteness },
    { name: 'Finance', score: b.financialCapacity },
    { name: 'Tech', score: b.technicalQualification },
    { name: 'Certs', score: b.complianceAndCertifications },
    { name: 'Timeline', score: b.timelinePreparedness },
  ];

  const passCount = report.eligibilityChecks.filter((c) => c.status === 'PASS').length;
  const failCount = report.eligibilityChecks.filter((c) => c.status === 'FAIL').length;
  const unvCount = report.eligibilityChecks.filter((c) => c.status === 'UNVERIFIED').length;
  const doneTasks = report.tasks.filter((t) => t.status === 'completed').length;
  const completedStages = new Set(
    report.events.filter((e) => e.status === 'completed').map((e) => e.nodeName)
  ).size;

  const matchCount = report.matchedTenders.length;

  return (
    <div className="space-y-2.5 pt-2">
      {/* Compact Key Verdict Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            Eligibility Status
          </div>
          <div className="mt-1">
            <EligibilityStatusBadge status={report.probability.eligibilityStatus} />
          </div>
          {report.probability.recommendationBand && (
            <div className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
              {report.probability.recommendationBand}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            Bid Readiness Score
          </div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[var(--brand-primary)]">
            {report.probability.bidReadinessScore > 0 ? `${report.probability.bidReadinessScore}/100` : 'Not available (Insufficient verified data)'}
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)]">
            Based on verified documents &amp; clauses
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            Winning Probability
          </div>
          <div className="mt-1 text-xs font-medium font-mono tabular-nums text-[var(--accent-text)]">
            {report.probability.winningProbability !== null && report.probability.winningProbability > 0
              ? `${report.probability.winningProbability}%`
              : 'Not available (Insufficient Historical Data)'}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[var(--text-secondary)] leading-snug">
            {report.probability.winningProbabilityNote}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-1 pt-1">
        <span className="text-xs font-semibold text-[var(--text-primary)]">Tender Intelligence Report (A to J)</span>
        <button
          type="button"
          onClick={handleExpandAllToggle}
          className="text-xs font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
        >
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      {/* Collapsible Structured Sections A through J */}
      <CollapsibleSection
        title="A. Executive Summary"
        summaryText={report.probability.recommendationBand || report.probability.eligibilityStatus}
        forceOpen={getOpen('A', true)}
        onToggle={() => toggleSection('A', true)}
      >
        <MarkdownMessage
          content={report.executiveSummary || 'No executive summary available yet.'}
          idPrefix="analysis-exec"
          compact
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="B. Problem Analysis & Matched Tenders"
        summaryText={`${report.investigation.domain} · ${matchCount > 0 ? `${matchCount} tender match(es)` : 'Not available (No matching tender records)'}`}
        forceOpen={getOpen('B', false)}
        onToggle={() => toggleSection('B', false)}
      >
        <div className="space-y-3 text-xs text-[var(--text-body)]">
          <div>
            <span className="font-medium text-[var(--text-primary)]">Interpreted Intent:</span>{' '}
            {report.investigation.intent} ({report.investigation.language === 'hinglish' ? 'Hinglish' : 'English'})
          </div>
          <div>
            <span className="font-medium text-[var(--text-primary)]">Evaluated Company Profile:</span>{' '}
            {report.companyProfile.legalName} · Turnover{' '}
            {report.companyProfile.turnoverCr !== null ? `₹${report.companyProfile.turnoverCr} Cr` : 'Unverified'} ·{' '}
            {report.companyProfile.yearsExperience !== null ? `${report.companyProfile.yearsExperience} yrs` : 'Exp unverified'}
          </div>
          {matchCount > 0 ? (
            <div className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] overflow-hidden">
              {report.matchedTenders.slice(0, 4).map((mt) => (
                <div key={mt.id} className="p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--text-primary)]">{mt.title}</div>
                    <div className="text-[var(--text-secondary)] mt-0.5 font-mono">
                      {mt.externalId} · {mt.state} · Closing {mt.closingAt} · Est. ₹{mt.estimatedValueCr} Cr
                    </div>
                  </div>
                  {onOpenExternalTender && (
                    <button
                      type="button"
                      onClick={() => onOpenExternalTender(mt.id)}
                      className="text-xs font-medium text-[var(--brand-primary)] hover:underline cursor-pointer shrink-0"
                    >
                      Open
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[var(--warning-soft)] border border-[var(--warning)]/30 text-xs text-[var(--accent-text)]">
              Not available: No matching tender records found in catalog for this query. Please provide a specific tender ID or upload tender PDF documents.
            </div>
          )}
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="C. Eligibility Assessment"
        summaryText={`${passCount} PASS · ${failCount} FAIL · ${unvCount} UNVERIFIED`}
        forceOpen={getOpen('C', false)}
        onToggle={() => toggleSection('C', false)}
      >
        <EligibilityCard checks={report.eligibilityChecks} onInspectEvidence={onInspectEvidence} />
      </CollapsibleSection>

      <CollapsibleSection
        title="D. Probability & Readiness Breakdown"
        summaryText={`Bid Readiness ${report.probability.bidReadinessScore > 0 ? `${report.probability.bidReadinessScore}/100` : 'Not available'}`}
        forceOpen={getOpen('D', false)}
        onToggle={() => toggleSection('D', false)}
      >
        <div className="space-y-4">
          <div className="h-44 w-full bg-[var(--bg-card)] p-3 rounded-xl border border-[var(--border-primary)]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdownData} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: isDark ? '#B5BECE' : '#68746E' }}
                  axisLine={{ stroke: isDark ? '#354057' : '#DCE8E0' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: isDark ? '#B5BECE' : '#68746E' }}
                  axisLine={{ stroke: isDark ? '#354057' : '#DCE8E0' }}
                  width={64}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#24324A' : '#FFFFFF',
                    borderColor: isDark ? '#354057' : '#E5EBE7',
                    borderRadius: '8px',
                    color: isDark ? '#F4F1EA' : '#17251F',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                  {breakdownData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.score >= 75
                          ? isDark
                            ? '#38C98A'
                            : '#0F5C45'
                          : entry.score >= 45
                            ? isDark
                              ? '#FFB454'
                              : '#F28C28'
                            : isDark
                              ? '#FF5A4E'
                              : '#D94848'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">Model note:</strong>{' '}
            {report.probability.modelMethod}. {report.probability.winningProbabilityNote}
          </p>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="E. Evidence and Sources"
        summaryText={`${report.evidence.length} grounded clause citation(s)`}
        forceOpen={getOpen('E', false)}
        onToggle={() => toggleSection('E', false)}
      >
        <EvidenceCard
          evidence={report.evidence}
          onOpenViewer={(id) => onInspectEvidence(id)}
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="F. Identified Risks"
        summaryText={`${report.risks.length} compliance or procedural risk(s)`}
        forceOpen={getOpen('F', false)}
        onToggle={() => toggleSection('F', false)}
      >
        <RiskCard risks={report.risks} onInspectEvidence={onInspectEvidence} />
      </CollapsibleSection>

      <CollapsibleSection
        title="G. Recommended Solutions"
        summaryText={`${report.solutions.length} compliant strategy option(s)`}
        forceOpen={getOpen('G', false)}
        onToggle={() => toggleSection('G', false)}
      >
        <SolutionCard solutions={report.solutions} onSelectSolution={onSelectSolution} />
      </CollapsibleSection>

      <CollapsibleSection
        title="H. Step-by-Step Action Plan"
        summaryText={`${doneTasks}/${report.tasks.length} tasks completed`}
        forceOpen={getOpen('H', false)}
        onToggle={() => toggleSection('H', false)}
      >
        <ActionPlan tasks={report.tasks} onToggleTask={onToggleTask} />
      </CollapsibleSection>

      <CollapsibleSection
        title="I. Next Recommended Actions"
        summaryText={report.tasks[0]?.title || 'Review missing evidence and verify official portal'}
        forceOpen={getOpen('I', false)}
        onToggle={() => toggleSection('I', false)}
      >
        <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
          {report.tasks.slice(0, 4).map((t, idx) => (
            <li key={t.id} className="flex items-start gap-2">
              <span className="font-mono font-semibold text-[var(--brand-primary)]">{idx + 1}.</span>
              <span>
                <strong className="text-[var(--text-primary)]">{t.title}</strong> — {t.description}
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleSection>

      <CollapsibleSection
        title="J. Execution & Analysis Flowcharts"
        summaryText={`${completedStages} backend stage(s) executed · ${report.investigation.agentMode} mode`}
        forceOpen={getOpen('J', false)}
        onToggle={() => toggleSection('J', false)}
      >
        <AgentFlowchart events={report.events} agentMode={report.investigation.agentMode} />
      </CollapsibleSection>
    </div>
  );
}
