import React, { useMemo, useState } from 'react';
import { Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react';
import type { AgentMode, AgentWorkflowEvent } from '../../../shared/types/agent';
import { useTheme } from '../../context/ThemeContext';

type DiagramKey = 'execution' | 'eligibility' | 'research' | 'problem' | 'action';

interface FlowStep {
  id: string;
  label: string;
  nodeNames: string[];
  detail: string;
}

const DIAGRAMS: Record<
  DiagramKey,
  { title: string; summary: string; steps: FlowStep[] }
> = {
  execution: {
    title: '6-Step Execution',
    summary: 'Shows the 6 essential pipeline stages executed for this answer versus stages skipped for faster modes.',
    steps: [
      { id: 'u', label: '1. Understand', nodeNames: ['understand_request', 'intent_understanding'], detail: 'Detects language, intent, and key entities.' },
      { id: 'r', label: '2. Match', nodeNames: ['match_tenders', 'research_discovery'], detail: 'Ranks relevant government tenders and official portals.' },
      { id: 'v', label: '3. Evidence', nodeNames: ['check_evidence', 'document_reader', 'rag_retriever', 'evidence_validator'], detail: 'Reads attached files and verifies citations.' },
      { id: 'e', label: '4. Eligibility', nodeNames: ['check_eligibility', 'eligibility_engine', 'probability_engine', 'risk_engine'], detail: 'Checks mandatory rules, readiness score, and risks.' },
      { id: 'a', label: '5. Plan', nodeNames: ['plan_solutions', 'solution_engine', 'solution_comparison', 'action_planner'], detail: 'Generates compliant solutions and next steps.' },
      { id: 'o', label: '6. Answer', nodeNames: ['generate_answer', 'report_generator'], detail: 'Delivers the complete linked answer instantly.' },
    ],
  },
  problem: {
    title: 'Problem Analysis',
    summary: 'Maps your natural-language prompt into structured tender questions, missing profile checks, and verification targets.',
    steps: [
      { id: 'p1', label: 'Input Prompt', nodeNames: ['intent_understanding'], detail: 'User query in English or Hinglish.' },
      { id: 'p2', label: 'Decompose Goals', nodeNames: ['problem_analysis'], detail: 'Identifies tender lookup, eligibility, risk, or document Q&A goals.' },
      { id: 'p3', label: 'Check Gaps', nodeNames: ['clarification_planner'], detail: 'Flags missing turnover or experience inputs before judging eligibility.' },
      { id: 'p4', label: 'Structured Plan', nodeNames: ['report_generator'], detail: 'Produces transparent next steps and follow-up prompts.' },
    ],
  },
  eligibility: {
    title: 'Tender Eligibility',
    summary: 'Deterministic rule evaluation comparing tender notice clauses directly against your company profile and uploaded documents.',
    steps: [
      { id: 'e1', label: 'Read Clauses', nodeNames: ['document_reader', 'rag_retriever'], detail: 'Extracts turnover, experience, GST, and certification clauses.' },
      { id: 'e2', label: 'Verify Sources', nodeNames: ['evidence_validator'], detail: 'Tags primary document text as VERIFIED and missing data as UNVERIFIED.' },
      { id: 'e3', label: 'Rule Engine', nodeNames: ['eligibility_engine'], detail: 'Outputs PASS, FAIL, or UNVERIFIED for each mandatory criterion.' },
      { id: 'e4', label: 'Readiness Score', nodeNames: ['probability_engine'], detail: 'Calculates document/clause readiness without claiming winning odds.' },
      { id: 'e5', label: 'Flag Risks', nodeNames: ['risk_engine'], detail: 'Highlights disqualification clauses and missing proof.' },
    ],
  },
  research: {
    title: 'Research Flow',
    summary: 'Ranks relevant government tenders and transparently separates verified uploaded excerpts from catalog notices.',
    steps: [
      { id: 'r1', label: 'Query Framing', nodeNames: ['intent_understanding'], detail: 'Extracts sector, state, and tender keywords.' },
      { id: 'r2', label: 'Catalog Match', nodeNames: ['research_discovery'], detail: 'Scores available CPPP, GeM, and state tender notices.' },
      { id: 'r3', label: 'Cross-Check', nodeNames: ['rag_retriever', 'evidence_validator'], detail: 'Separates verified document proof from catalog summaries.' },
      { id: 'r4', label: 'Comparison', nodeNames: ['report_generator'], detail: 'Presents side-by-side table with uncertainty notes.' },
    ],
  },
  action: {
    title: 'Solution & Action',
    summary: 'Recommends compliant bid pathways and converts them into an interactive checklist with human approval gates.',
    steps: [
      { id: 'a1', label: 'Gap Inputs', nodeNames: ['eligibility_engine', 'risk_engine'], detail: 'Collects FAIL and UNVERIFIED clauses.' },
      { id: 'a2', label: 'Strategy Options', nodeNames: ['solution_engine'], detail: 'Evaluates direct bid, JV/consortium, MSME exemption, or better-fit tenders.' },
      { id: 'a3', label: 'Compare Fit', nodeNames: ['solution_comparison'], detail: 'Orders by feasibility, cost impact, and timeline.' },
      { id: 'a4', label: 'Task Checklist', nodeNames: ['action_planner'], detail: 'Creates prioritized document & portal verification tasks.' },
    ],
  },
};

export function AgentFlowchart({
  events,
  agentMode,
}: {
  events: AgentWorkflowEvent[];
  agentMode?: AgentMode;
}) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [activeKey, setActiveKey] = useState<DiagramKey>('execution');
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);

  const executedNodes = useMemo(
    () => new Set(events.filter((e) => e.status === 'completed').map((e) => e.nodeName)),
    [events]
  );

  const diagram = DIAGRAMS[activeKey];
  const nodeWidth = 112;
  const nodeHeight = 46;
  const gap = 30;
  const totalWidth = diagram.steps.length * nodeWidth + (diagram.steps.length - 1) * gap + 24;

  const doneStroke = isDark ? '#38C98A' : '#168653';
  const doneFill = isDark ? 'rgba(56,201,138,0.12)' : 'rgba(22,134,83,0.08)';
  const planStroke = isDark ? '#66748B' : '#94A3B8';
  const planFill = isDark ? 'rgba(102,116,139,0.12)' : 'rgba(148,163,184,0.08)';
  const textFill = isDark ? '#F4F1EA' : '#17251F';
  const subTextFill = isDark ? '#B5BECE' : '#68746E';

  return (
    <div
      className={`rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden ${
        expanded ? 'fixed inset-4 z-50 flex flex-col shadow-[var(--shadow-elevated)]' : ''
      }`}
    >
      <div className="px-4 py-3 border-b border-[var(--border-primary)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(DIAGRAMS) as DiagramKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveKey(key)}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer sp-transition whitespace-nowrap ${
                activeKey === key
                  ? 'bg-[var(--brand-primary)] text-white font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {DIAGRAMS[key].title}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Zoom out flowchart"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset flowchart zoom"
            onClick={() => setZoom(1)}
            className="px-2 py-1 rounded-lg text-[11px] font-mono text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom in flowchart"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label={expanded ? 'Collapse flowchart' : 'Expand flowchart'}
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="p-4 overflow-x-auto flex-1 flex items-center">
        <div
          style={{ transform: `scale(${zoom})`, transformOrigin: 'left center' }}
          className="transition-transform duration-150"
        >
          <svg
            width={totalWidth}
            height={88}
            viewBox={`0 0 ${totalWidth} 88`}
            role="img"
            aria-label={`${diagram.title} workflow diagram`}
          >
            <defs>
              <marker
                id="nx-arrow-done"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L7,3 z" fill={doneStroke} />
              </marker>
              <marker
                id="nx-arrow-plan"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L7,3 z" fill={planStroke} />
              </marker>
            </defs>

            {diagram.steps.map((step, idx) => {
              const x = 12 + idx * (nodeWidth + gap);
              const y = 18;
              const isExecuted = step.nodeNames.some((n) => executedNodes.has(n));
              const stroke = isExecuted ? doneStroke : planStroke;
              const fill = isExecuted ? doneFill : planFill;

              return (
                <g key={step.id}>
                  <rect
                    x={x}
                    y={y}
                    width={nodeWidth}
                    height={nodeHeight}
                    rx={10}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={1.5}
                    strokeDasharray={isExecuted ? undefined : '4 3'}
                  />
                  <text
                    x={x + nodeWidth / 2}
                    y={y + 21}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={600}
                    fill={textFill}
                  >
                    {step.label}
                  </text>
                  <text
                    x={x + nodeWidth / 2}
                    y={y + 36}
                    textAnchor="middle"
                    fontSize={10}
                    fill={isExecuted ? doneStroke : subTextFill}
                  >
                    {isExecuted ? 'Executed' : 'Planned / skipped'}
                  </text>

                  {idx < diagram.steps.length - 1 && (
                    <line
                      x1={x + nodeWidth}
                      y1={y + nodeHeight / 2}
                      x2={x + nodeWidth + gap - 2}
                      y2={y + nodeHeight / 2}
                      stroke={stroke}
                      strokeWidth={1.5}
                      strokeDasharray={isExecuted ? undefined : '4 3'}
                      markerEnd={`url(#${isExecuted ? 'nx-arrow-done' : 'nx-arrow-plan'})`}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-[var(--border-primary)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-[var(--text-primary)]">{diagram.title}:</strong>{' '}
            {diagram.summary}
          </span>
          {agentMode && (
            <span className="font-mono text-[11px] uppercase text-[var(--brand-primary)] shrink-0 font-semibold">
              Mode: {agentMode}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
          <span className="text-[var(--success)] font-medium">Solid green = executed by backend</span>
          <span className="text-[var(--text-secondary)]">Dashed slate = planned or skipped for this mode</span>
        </div>
      </div>
    </div>
  );
}
