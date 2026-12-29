import {
  calculateEmdAndFinancials,
  compareCatalogTenders,
  queryHistoricalWinners,
} from '../../shared/data/platformIntel.ts';
import type { TenderCatalogRecord } from '../../shared/data/tenderCatalog.ts';
import type {
  AgentCompanyProfile,
  AgentDocumentRecord,
} from '../../shared/types/agent.ts';
import {
  computeProbabilityAssessment,
  evaluateEligibilityRules,
  retrieveCitedEvidence,
} from './domainEngines.ts';
import {
  formatSearchContextForPrompt,
  searchWebFree,
  shouldRunWebSearch,
  type WebSearchResult,
} from '../tools/webSearch.ts';

export type PlanPhase = 'goal' | 'plan' | 'tools' | 'check' | 'report';

export interface PlanStepItem {
  id: string;
  phase: PlanPhase;
  label: string;
  status: 'pending' | 'running' | 'completed' | 'skipped' | 'failed';
  detail?: string;
}

export interface PlanningExecutionResult {
  goal: string;
  steps: PlanStepItem[];
  toolContextBlocks: string[];
  checkNotes: string[];
  webSources: WebSearchResult[];
  alreadyRanWebSearch: boolean;
  missingItems: string[];
  promptAddendum: string;
}

export interface PlanningToolIntent {
  usePdf: boolean;
  useEligibility: boolean;
  useEmdCalc: boolean;
  useCompare: boolean;
  useWinners: boolean;
  useWebSearch: boolean;
}

function detectToolIntents(params: {
  prompt: string;
  agentMode: string;
  hasDocs: boolean;
  hasSelectedTender: boolean;
}): PlanningToolIntent {
  const { prompt, agentMode, hasDocs, hasSelectedTender } = params;
  const lower = prompt.toLowerCase();

  const wantsCompare =
    /\b(compare|comparison|versus|vs\.?|side[- ]by[- ]side|better option|which tender)\b/i.test(prompt);
  const wantsWinners =
    /\b(winner|winners|award|awards|awarded|competitor|competitors|who won|past bids?|historical)\b/i.test(prompt);
  const wantsEmdCalc =
    /\b(emd|earnest money|pbg|performance (?:bank )?guarantee|security deposit|working capital|upfront cash|financial outlay|calculate|calculation)\b/i.test(prompt) &&
    (hasSelectedTender || /\b(\d+(?:\.\d+)?)\s*(?:cr|crore|crores|lakh|lakhs|lac|lacs)\b/i.test(prompt) || /\bcalculate|outlay|working capital|pbg\b/i.test(prompt));
  const wantsEligibility =
    hasSelectedTender &&
    /\b(eligib|qualif|fit|ready|readiness|risk|bid strategy|go\/?no[- ]?go|should (?:i|we) bid|full analysis|complete|audit|review|checklist|report|plan)\b/i.test(prompt);
  const wantsWeb = shouldRunWebSearch(prompt, agentMode, hasDocs);

  return {
    usePdf: hasDocs,
    useEligibility: wantsEligibility,
    useEmdCalc: wantsEmdCalc,
    useCompare: wantsCompare,
    useWinners: wantsWinners,
    useWebSearch: wantsWeb && !/\b(compare|comparison)\b.*\b(local|catalog)\b/i.test(lower),
  };
}

/**
 * Determines whether a request is a multi-step "big task" that warrants Planning Mode.
 * Simple factual questions, greetings, and quick follow-ups MUST bypass Planning Mode
 * so they remain fast, concise, and clutter-free.
 */
export function shouldUsePlanningMode(params: {
  prompt: string;
  agentMode: string;
  hasDocs: boolean;
  hasSelectedTender: boolean;
}): boolean {
  const text = params.prompt.trim();
  if (text.length < 18) return false;

  // Explicit quick mode always stays lightweight
  if (params.agentMode === 'quick') return false;

  // Simple single-fact lookups stay in normal chat mode even if a doc is uploaded
  const isSimpleSingleFact =
    text.split(/\s+/).length <= 14 &&
    /^(what is|what's|when is|where is|who is|how much is|is there|does it|give me the|tell me the|can you tell|list the)\b/i.test(
      text
    ) &&
    !/\b(plan|strategy|full analysis|complete report|detailed report|step[- ]by[- ]step|go\/?no[- ]?go|should (?:i|we) bid|compare|audit|roadmap|risk assessment|checklist|and also|and calculate|and check|and search)\b/i.test(
      text
    );

  if (isSimpleSingleFact) return false;

  // Strong explicit big-task triggers
  const explicitBigTask =
    /\b(full (?:tender )?analysis|complete (?:analysis|review|report|breakdown|check)|detailed (?:report|analysis|plan|strategy|breakdown)|bid(?:ding)? (?:plan|strategy|roadmap)|action plan|submission plan|step[- ]by[- ]step|go\/?no[- ]?go|should (?:i|we) bid|risk assessment|prepare (?:a )?(?:bid|proposal|plan|checklist|report)|execution plan|comprehensive|end[- ]to[- ]end)\b/i.test(
      text
    );

  if (explicitBigTask) return true;

  // Combined multi-tool request (2 or more distinct tools needed in one prompt)
  const intents = detectToolIntents(params);
  const toolCount = [
    intents.usePdf && /\b(eligib|risk|boq|checklist|summarize|review|analyze|analyse|audit|deadline|emd)\b/i.test(text),
    intents.useEligibility,
    intents.useEmdCalc,
    intents.useCompare,
    intents.useWinners,
    intents.useWebSearch,
  ].filter(Boolean).length;

  if (toolCount >= 2) return true;

  // Explicit "analyze/review this tender/PDF" with an attached doc or tender
  if (
    (params.hasDocs || params.hasSelectedTender) &&
    /\b(analy[sz]e|review|evaluate|assess|audit|build a checklist|create a checklist)\b/i.test(text) &&
    text.split(/\s+/).length >= 6
  ) {
    return true;
  }

  return false;
}

function parseTenderValueCrFromPrompt(prompt: string): number | null {
  const crMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/i);
  if (crMatch) return Number(crMatch[1]);
  const lakhMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b/i);
  if (lakhMatch) return Number(lakhMatch[1]) / 100;
  return null;
}

function parsePercentFromPrompt(prompt: string, labelPattern: RegExp): number | undefined {
  const m = prompt.match(labelPattern);
  if (!m) return undefined;
  const val = Number(m[1]);
  return Number.isFinite(val) ? val : undefined;
}

function formatInrShort(amount: number): string {
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(2)} Lakhs`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export async function runPlanningWorkflow(params: {
  threadId: string;
  prompt: string;
  agentMode: string;
  parsedDocs: AgentDocumentRecord[];
  selectedTender: TenderCatalogRecord | null;
  companyProfile: AgentCompanyProfile;
  onPlanUpdate?: (state: { goal: string; steps: PlanStepItem[] }) => void;
  onStatus?: (label: string) => void;
}): Promise<PlanningExecutionResult> {
  const { threadId, prompt, agentMode, parsedDocs, selectedTender, companyProfile, onPlanUpdate, onStatus } =
    params;

  const intents = detectToolIntents({
    prompt,
    agentMode,
    hasDocs: parsedDocs.length > 0,
    hasSelectedTender: Boolean(selectedTender),
  });

  const cleanGoal = prompt.trim().replace(/\s+/g, ' ').slice(0, 160);
  const goal = `Complete request: ${cleanGoal}${prompt.trim().length > 160 ? '…' : ''}`;

  const steps: PlanStepItem[] = [
    {
      id: 'goal',
      phase: 'goal',
      label: 'Define goal',
      status: 'completed',
      detail: goal,
    },
    {
      id: 'plan',
      phase: 'plan',
      label: 'Build execution plan',
      status: 'completed',
      detail: '',
    },
  ];

  const plannedToolNames: string[] = [];
  if (intents.usePdf) plannedToolNames.push('Uploaded document reader');
  if (intents.useEligibility) plannedToolNames.push('Eligibility & readiness check');
  if (intents.useEmdCalc) plannedToolNames.push('EMD / PBG calculator');
  if (intents.useCompare) plannedToolNames.push('Tender comparison');
  if (intents.useWinners) plannedToolNames.push('Historical awards lookup');
  if (intents.useWebSearch) plannedToolNames.push('Live web search');

  steps[1].detail =
    plannedToolNames.length > 0
      ? `Tools selected: ${plannedToolNames.join(', ')}`
      : 'No external tools needed — synthesize structured response from provided details.';

  const pushToolStep = (id: string, label: string) => {
    steps.push({ id, phase: 'tools', label, status: 'pending' });
  };

  if (intents.usePdf) pushToolStep('tool_pdf', 'Read uploaded PDF pages');
  if (intents.useEligibility) pushToolStep('tool_eligibility', 'Check eligibility & readiness');
  if (intents.useEmdCalc) pushToolStep('tool_emd', 'Calculate EMD, PBG & cash outlay');
  if (intents.useCompare) pushToolStep('tool_compare', 'Compare catalog tenders');
  if (intents.useWinners) pushToolStep('tool_winners', 'Look up historical awards');
  if (intents.useWebSearch) pushToolStep('tool_web', 'Search live web sources');

  steps.push({ id: 'check', phase: 'check', label: 'Check evidence & missing info', status: 'pending' });
  steps.push({ id: 'report', phase: 'report', label: 'Write final report', status: 'pending' });

  const emit = () => onPlanUpdate?.({ goal, steps: steps.map((s) => ({ ...s })) });
  const setStep = (
    id: string,
    status: PlanStepItem['status'],
    detail?: string
  ) => {
    const target = steps.find((s) => s.id === id);
    if (target) {
      target.status = status;
      if (detail !== undefined) target.detail = detail;
    }
    emit();
  };

  emit();

  const toolContextBlocks: string[] = [];
  const checkNotes: string[] = [];
  const missingItems: string[] = [];
  const webSources: WebSearchResult[] = [];
  let alreadyRanWebSearch = false;

  // Tool 1: Uploaded PDF verification summary (actual page content is injected by caller)
  if (intents.usePdf) {
    onStatus?.('Plan: Checking uploaded PDF…');
    setStep('tool_pdf', 'running', 'Inspecting document page count and text layer');
    const summaryParts = parsedDocs.map((d) => {
      const readableChars = d.pages.reduce(
        (sum, p) => sum + String(p.text || '').replace(/\s+/g, '').length,
        0
      );
      if (readableChars < 20) {
        return `${d.fileName} (${d.pageCount}p, scanned/no text layer)`;
      }
      return `${d.fileName} (${d.pageCount}p, text extracted)`;
    });
    setStep('tool_pdf', 'completed', summaryParts.join(' · '));
    checkNotes.push(`Uploaded documents checked: ${summaryParts.join('; ')}.`);
  }

  // Tool 2: Tender eligibility & readiness
  if (intents.useEligibility && selectedTender) {
    onStatus?.('Plan: Checking eligibility rules…');
    setStep('tool_eligibility', 'running', `Evaluating ${selectedTender.externalId}`);
    const textDocs = parsedDocs.filter((d) => !d.isImage);
    const evItems = retrieveCitedEvidence({
      threadId,
      query: prompt,
      documents: textDocs,
      tender: selectedTender,
    });
    const checks = evaluateEligibilityRules({
      companyProfile,
      tender: selectedTender,
      evidence: evItems,
      documents: textDocs,
    });
    const prob = computeProbabilityAssessment({
      checks,
      documents: textDocs,
      historicalComparableCount: 0,
      historicalWins: 0,
    });
    const passCount = checks.filter((c) => c.status === 'PASS').length;
    const failCount = checks.filter((c) => c.status === 'FAIL').length;
    const unverifiedCount = checks.filter((c) => c.status === 'UNVERIFIED').length;

    setStep(
      'tool_eligibility',
      'completed',
      `${passCount} pass, ${failCount} fail, ${unverifiedCount} unverified · Readiness ${prob.bidReadinessScore}/100`
    );
    checkNotes.push(
      `Eligibility tool (${selectedTender.externalId}): ${passCount} PASS, ${failCount} FAIL, ${unverifiedCount} UNVERIFIED.`
    );
    if (unverifiedCount > 0) {
      const missingFields = checks
        .filter((c) => c.status === 'UNVERIFIED')
        .map((c) => c.criterionTitle)
        .slice(0, 5);
      missingItems.push(`Unverified eligibility criteria: ${missingFields.join(', ')}`);
    }
    toolContextBlocks.push(
      `[Planning Tool — Eligibility Check for ${selectedTender.externalId}]\n` +
        `Readiness Score: ${prob.bidReadinessScore}/100 | Overall: ${prob.eligibilityStatus}\n` +
        `Checks:\n` +
        checks
          .map((c) => `- ${c.criterionTitle}: ${c.status} (required: ${c.requiredValue}, company: ${c.companyValue}, ref: ${c.clauseRef})`)
          .join('\n')
    );
  }

  // Tool 3: EMD / PBG deterministic calculator
  if (intents.useEmdCalc) {
    onStatus?.('Plan: Calculating EMD & financials…');
    setStep('tool_emd', 'running', 'Computing EMD, PBG, and upfront outlay');
    const promptValCr = parseTenderValueCrFromPrompt(prompt);
    const tenderValCr = promptValCr ?? (selectedTender ? selectedTender.estimatedValueCr : null);

    if (tenderValCr !== null && tenderValCr > 0) {
      const emdPct =
        parsePercentFromPrompt(prompt, /(\d+(?:\.\d+)?)\s*%\s*(?:emd|earnest money)\b/i) ??
        parsePercentFromPrompt(prompt, /\b(?:emd|earnest money)\s*(?:is|of|at|=|:)?\s*(\d+(?:\.\d+)?)\s*%/i) ??
        (selectedTender && selectedTender.estimatedValueCr > 0
          ? Number(((selectedTender.emdLakhs / 100 / selectedTender.estimatedValueCr) * 100).toFixed(2))
          : 2);
      const pbgPct =
        parsePercentFromPrompt(prompt, /(\d+(?:\.\d+)?)\s*%\s*(?:pbg|performance (?:bank )?guarantee)\b/i) ??
        parsePercentFromPrompt(prompt, /\b(?:pbg|performance (?:bank )?guarantee)\s*(?:is|of|at|=|:)?\s*(\d+(?:\.\d+)?)\s*%/i) ??
        5;
      const calc = calculateEmdAndFinancials({
        tenderValueCr: tenderValCr,
        emdPct,
        pbgPct,
        tenderFeeInr: selectedTender ? selectedTender.tenderFeeInr : 0,
        msmeExemptEmd: Boolean(companyProfile.isMsme),
      });

      setStep(
        'tool_emd',
        'completed',
        `EMD ${formatInrShort(calc.emdAmountInr)} (${calc.emdPct}%) · PBG ${formatInrShort(calc.pbgAmountInr)} (${calc.pbgPct}%)`
      );
      checkNotes.push(
        `Financial calculator ran on tender value ₹${tenderValCr} Cr (EMD ${calc.emdPct}% = ${formatInrShort(calc.emdAmountInr)}, PBG ${calc.pbgPct}% = ${formatInrShort(calc.pbgAmountInr)}).`
      );
      if (promptValCr === null && selectedTender) {
        checkNotes.push(`Used catalog tender ${selectedTender.externalId} estimated value ₹${tenderValCr} Cr.`);
      }
      if (companyProfile.availableEmdLakhs === null) {
        missingItems.push('Company available EMD liquidity / cash balance is not provided.');
      }
      toolContextBlocks.push(
        `[Planning Tool — EMD & Financial Calculation]\n` +
          `Tender Value: ₹${tenderValCr} Cr (${formatInrShort(calc.tenderValueInr)})\n` +
          `EMD (${calc.emdPct}%${calc.msmeExemptEmd ? ', MSME exempt applied' : ''}): ${formatInrShort(calc.emdAmountInr)}\n` +
          `PBG (${calc.pbgPct}% on award): ${formatInrShort(calc.pbgAmountInr)}\n` +
          `Tender Fee: ${formatInrShort(calc.tenderFeeInr)}\n` +
          `Total Upfront Bid Cash: ${formatInrShort(calc.totalUpfrontCashInr)}\n` +
          `Working Capital Reserve (${calc.workingCapitalBufferPct}% assumption): ${formatInrShort(calc.workingCapitalInr)}\n` +
          `Formulas: ${calc.formulas.join(' | ')}\n` +
          `Assumptions: ${calc.assumptions.join(' ')}`
      );
    } else {
      setStep('tool_emd', 'skipped', 'Missing tender value in prompt or selected tender');
      missingItems.push('Tender value (in Cr or Lakhs) is missing, so exact EMD/PBG numbers could not be calculated.');
    }
  }

  // Tool 4: Tender comparison
  if (intents.useCompare) {
    onStatus?.('Plan: Comparing tenders…');
    setStep('tool_compare', 'running', 'Matching tenders from app catalog');
    const compared = compareCatalogTenders(prompt);
    if (compared.length >= 2) {
      setStep(
        'tool_compare',
        'completed',
        `Compared ${compared.length} catalog tenders (${compared.map((t) => t.externalId).join(', ')})`
      );
      checkNotes.push(`Compared ${compared.length} records from the local tender catalog.`);
      toolContextBlocks.push(
        `[Planning Tool — Tender Comparison (${compared.length} catalog records — demo snapshot)]\n` +
          compared
            .map(
              (t, idx) =>
                `${idx + 1}. ${t.title} (${t.externalId})\n` +
                `   Authority: ${t.authority} | State: ${t.state} | Category: ${t.category} | Status: ${t.status}\n` +
                `   Value: ₹${t.estimatedValueCr} Cr | EMD: ₹${t.emdLakhs} Lakhs | Fee: ₹${t.tenderFeeInr} | Closing: ${t.closingAt}\n` +
                `   Official URL: ${t.officialUrl}`
            )
            .join('\n')
      );
    } else {
      setStep('tool_compare', 'skipped', 'Fewer than 2 matching tenders found in catalog');
      missingItems.push('Could not find at least 2 matching tenders to compare.');
    }
  }

  // Tool 5: Historical awards lookup
  if (intents.useWinners) {
    onStatus?.('Plan: Checking historical awards…');
    setStep('tool_winners', 'running', 'Searching local award records');
    const awards = queryHistoricalWinners(prompt);
    setStep(
      'tool_winners',
      'completed',
      `${awards.confirmed.length} confirmed, ${awards.unconfirmed.length} inferred/candidate (demo catalog)`
    );
    checkNotes.push(
      `Historical awards catalog returned ${awards.confirmed.length} confirmed and ${awards.unconfirmed.length} inferred/candidate entries (partial demo snapshot — label clearly).`
    );
    toolContextBlocks.push(
      `[Planning Tool — Historical Award Lookup]\n` +
        `Note: ${awards.coverageNote}\n` +
        `Confirmed Awards (${awards.confirmed.length}):\n` +
        (awards.confirmed.length
          ? awards.confirmed
              .map(
                (a) =>
                  `- ${a.companyName} | ${a.externalRef} | ${a.projectOrTenderTitle} | Value: ${a.awardedValueCr !== null ? `₹${a.awardedValueCr} Cr` : 'Not disclosed'} | Date: ${a.awardedDate || 'Not disclosed'} | URL: ${a.sourceUrl}`
              )
              .join('\n')
          : '- None found in local catalog.') +
        `\nInferred / Candidate (NOT confirmed awards, ${awards.unconfirmed.length}):\n` +
        (awards.unconfirmed.length
          ? awards.unconfirmed
              .map((a) => `- [${a.verificationStatus.toUpperCase()}] ${a.companyName} | ${a.externalRef} | ${a.note}`)
              .join('\n')
          : '- None.')
    );
  }

  // Tool 6: Live free web search
  if (intents.useWebSearch) {
    alreadyRanWebSearch = true;
    onStatus?.('Plan: Searching live web sources…');
    setStep('tool_web', 'running', 'Querying DuckDuckGo web search');
    try {
      const searchRes = await searchWebFree(prompt, 6);
      webSources.push(...searchRes.results);
      toolContextBlocks.push(formatSearchContextForPrompt(searchRes));
      setStep(
        'tool_web',
        'completed',
        searchRes.results.length > 0
          ? `Found ${searchRes.results.length} verified web source(s)`
          : 'No live web results returned'
      );
      if (searchRes.results.length === 0) {
        missingItems.push('Live web search returned 0 results — do not cite URLs from memory.');
      } else {
        checkNotes.push(`Live web search verified ${searchRes.results.length} external source link(s).`);
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unable to reach web search.';
      setStep('tool_web', 'failed', reason);
      missingItems.push(`Live web search failed: ${reason}`);
      checkNotes.push(`Web search error reported honestly: ${reason}`);
    }
  }

  // Step 4: Check evidence & missing info
  onStatus?.('Plan: Verifying evidence and gaps…');
  if (companyProfile.turnoverCr === null && (intents.useEligibility || /\b(bid|qualif|eligib|should (?:i|we))\b/i.test(prompt))) {
    missingItems.push('Company annual turnover is missing.');
  }
  if (companyProfile.yearsExperience === null && (intents.useEligibility || /\b(bid|qualif|eligib|should (?:i|we))\b/i.test(prompt))) {
    missingItems.push('Company years of experience / past similar work count is missing.');
  }
  if (!parsedDocs.length && /\b(boq|clause|penalty|ld|liquidated damages|nit|rfp)\b/i.test(prompt)) {
    missingItems.push('No tender PDF is uploaded in this chat yet to verify exact clause wording or page numbers.');
  }

  const checkDetail =
    missingItems.length > 0
      ? `Verified ${checkNotes.length} source check(s) · ${missingItems.length} gap(s) flagged`
      : `Verified ${checkNotes.length} source check(s) · Ready to report`;
  setStep('check', 'completed', checkDetail);

  // Mark report step as running so streaming UI shows active synthesis
  setStep('report', 'running', 'Drafting grounded report from tool outputs');
  onStatus?.('Plan: Writing final report…');

  const promptAddendum = [
    `[PLANNING MODE ACTIVE — BIG TASK]`,
    `Goal: ${goal}`,
    `Evidence Check Notes:\n${checkNotes.length ? checkNotes.map((n) => `- ${n}`).join('\n') : '- Answered from request context only (no tools needed).'}`,
    `Missing Information to state explicitly (DO NOT invent these):\n${missingItems.length ? missingItems.map((m) => `- ${m}`).join('\n') : '- None flagged by automated check.'}`,
    `REPORT FORMAT: Write a clear, direct, simple-English report organized with short headings: **Goal**, **Key Findings** (only from verified tool outputs/PDF/web sources above, with page numbers or exact URLs when available), **Gaps & Risks** (clearly list missing info), and **Recommended Next Steps** (practical numbered checklist). If you cannot finish accurately without one piece of missing user info, end with exactly one short question.`,
  ].join('\n\n');

  return {
    goal,
    steps,
    toolContextBlocks,
    checkNotes,
    webSources,
    alreadyRanWebSearch,
    missingItems,
    promptAddendum,
  };
}
