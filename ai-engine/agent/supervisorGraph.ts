import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { getDb, getUploadBaseDir } from '../../backend/src/config/database.ts';
import { generateId, safeResolveInside } from '../../backend/src/services/securityService.ts';
import { safeJsonParse } from '../../backend/src/services/sessionService.ts';
import { AGENT_TENDER_CATALOG, type TenderCatalogRecord } from '../../shared/data/tenderCatalog.ts';
import {
  calculateEmdAndFinancials,
  compareCatalogTenders,
  queryHistoricalWinners,
  type EmdCalculationResult,
  type HistoricalAwardRecord,
} from '../../shared/data/platformIntel.ts';
import type {
  AgentApprovalRequest,
  AgentCompanyProfile,
  AgentDocumentRecord,
  AgentEligibilityCheck,
  AgentEvidenceItem,
  AgentFullReport,
  AgentInvestigationSummary,
  AgentLanguage,
  AgentMessage,
  AgentMode,
  AgentPendingClarification,
  AgentProbabilityAssessment,
  AgentRiskItem,
  AgentSolutionOption,
  AgentTaskItem,
  AgentWorkflowEvent,
  MessageFeedbackRating,
  SharedConversationPayload,
} from '../../shared/types/agent.ts';
import { callOllama } from '../llm/ollamaClient.ts';
import {
  answerSpecificDocumentQuestion,
  computeProbabilityAssessment,
  evaluateEligibilityRules,
  generateActionTasks,
  generateRisks,
  generateSolutions,
  retrieveCitedEvidence,
} from './domainEngines.ts';
import { analyzeNaturalQuery } from './nlpHinglish.ts';

const globalStreamStore = globalThis as typeof globalThis & {
  __nexusAgentEmitter?: EventEmitter;
};

const agentEmitter = (globalStreamStore.__nexusAgentEmitter ??= new EventEmitter());
agentEmitter.setMaxListeners(100);

export function subscribeThreadEvents(
  threadId: string,
  userId: string,
  listener: (ev: AgentWorkflowEvent) => void
): () => void {
  const channel = `thread:${userId}:${threadId}`;
  agentEmitter.on(channel, listener);
  return () => agentEmitter.off(channel, listener);
}

function defaultCompanyProfile(partial?: Partial<AgentCompanyProfile> | null): AgentCompanyProfile {
  return {
    companyId: partial?.companyId || 'cmp_default',
    legalName: partial?.legalName || '',
    businessType: partial?.businessType || '',
    state: partial?.state || '',
    turnoverCr: partial?.turnoverCr ?? null,
    yearsExperience: partial?.yearsExperience ?? null,
    certifications: Array.isArray(partial?.certifications) ? partial!.certifications : [],
    serviceCategories: Array.isArray(partial?.serviceCategories) ? partial!.serviceCategories : [],
    gstRegistered: partial?.gstRegistered ?? null,
    cinOrMsme: partial?.cinOrMsme || '',
    pastSimilarWorksCount: partial?.pastSimilarWorksCount ?? null,
    largestCompletedWorkCr: partial?.largestCompletedWorkCr ?? null,
    availableEmdLakhs: partial?.availableEmdLakhs ?? null,
    isMsme: partial?.isMsme ?? null,
  };
}

function mergeProfiles(
  base: AgentCompanyProfile,
  incoming?: Partial<AgentCompanyProfile> | null
): AgentCompanyProfile {
  if (!incoming) return base;
  const mergedCerts = Array.from(
    new Set([...(base.certifications || []), ...(incoming.certifications || [])])
  );
  const mergedCats = Array.from(
    new Set([...(base.serviceCategories || []), ...(incoming.serviceCategories || [])])
  );
  return {
    ...base,
    companyId: incoming.companyId || base.companyId,
    legalName: incoming.legalName || base.legalName,
    businessType: incoming.businessType || base.businessType,
    state: incoming.state || base.state,
    turnoverCr: incoming.turnoverCr !== undefined && incoming.turnoverCr !== null ? incoming.turnoverCr : base.turnoverCr,
    yearsExperience:
      incoming.yearsExperience !== undefined && incoming.yearsExperience !== null
        ? incoming.yearsExperience
        : base.yearsExperience,
    certifications: mergedCerts,
    serviceCategories: mergedCats,
    gstRegistered:
      incoming.gstRegistered !== undefined && incoming.gstRegistered !== null
        ? incoming.gstRegistered
        : base.gstRegistered,
    cinOrMsme: incoming.cinOrMsme || base.cinOrMsme,
    pastSimilarWorksCount:
      incoming.pastSimilarWorksCount !== undefined && incoming.pastSimilarWorksCount !== null
        ? incoming.pastSimilarWorksCount
        : base.pastSimilarWorksCount,
    largestCompletedWorkCr:
      incoming.largestCompletedWorkCr !== undefined && incoming.largestCompletedWorkCr !== null
        ? incoming.largestCompletedWorkCr
        : base.largestCompletedWorkCr,
    availableEmdLakhs:
      incoming.availableEmdLakhs !== undefined && incoming.availableEmdLakhs !== null
        ? incoming.availableEmdLakhs
        : base.availableEmdLakhs,
    isMsme: incoming.isMsme !== undefined && incoming.isMsme !== null ? incoming.isMsme : base.isMsme,
  };
}

function resolveTender(tenderId: string | null | undefined, queryText: string): {
  selected: TenderCatalogRecord | null;
  matched: AgentFullReport['matchedTenders'];
} {
  const lower = queryText.toLowerCase();
  const tokens = lower.split(/\s+/).filter((w) => w.length >= 3);

  const scored = AGENT_TENDER_CATALOG.map((t) => {
    const hay = `${t.id} ${t.externalId} ${t.title} ${t.authority} ${t.category} ${t.state} ${t.summary}`.toLowerCase();
    let score = 52;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 10;
    }
    if (tenderId && t.id === tenderId) score += 45;
    if (t.status === 'open' || t.status === 'corrigendum') score += 6;
    const fitScore = Math.min(98, score);
    return {
      tender: t,
      item: {
        id: t.id,
        externalId: t.externalId,
        title: t.title,
        authority: t.authority,
        state: t.state,
        closingAt: t.closingAt,
        estimatedValueCr: t.estimatedValueCr,
        fitScore,
        fitReason: `${t.category} · ${t.state} (${t.portalName})`,
        officialUrl: t.officialUrl,
      },
    };
  }).sort((a, b) => b.item.fitScore - a.item.fitScore);

  let selected: TenderCatalogRecord | null = null;
  if (tenderId) {
    selected = AGENT_TENDER_CATALOG.find((t) => t.id === tenderId || t.externalId === tenderId) || null;
  } else if (
    /\b(nhai|dfccil|dfcc|pgcil|bmrcl|gem|jhansi|bikaner|mumbai|pune|cable|tender|qualify|eligible)\b/i.test(queryText) &&
    scored[0]
  ) {
    selected = scored[0].tender;
  }

  return { selected, matched: scored.slice(0, 5).map((s) => s.item) };
}

function recordEvent(params: {
  threadId: string;
  userId: string;
  nodeName: string;
  status: AgentWorkflowEvent['status'];
  message: string;
  payload?: Record<string, unknown>;
}): AgentWorkflowEvent {
  const db = getDb();
  const ev: AgentWorkflowEvent = {
    id: generateId('evt'),
    threadId: params.threadId,
    nodeName: params.nodeName,
    status: params.status,
    message: params.message,
    payload: params.payload || {},
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO agent_events (id, thread_id, user_id, node_name, status, message, payload_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    ev.id,
    ev.threadId,
    params.userId,
    ev.nodeName,
    ev.status,
    ev.message,
    JSON.stringify(ev.payload || {}),
    ev.createdAt
  );

  agentEmitter.emit(`thread:${params.userId}:${ev.threadId}`, ev);
  return ev;
}

function loadThreadDocuments(threadId: string, userId: string): AgentDocumentRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM agent_documents WHERE thread_id = ? AND user_id = ? ORDER BY uploaded_at DESC`)
    .all(threadId, userId) as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: r.id,
    threadId: r.thread_id,
    fileName: r.file_name,
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes),
    sha256Hash: r.sha256_hash,
    extractionMethod: r.extraction_method,
    ocrUsed: Boolean(r.ocr_used),
    pageCount: Number(r.page_count),
    pages: safeJsonParse(r.pages_json, []),
    scanStatus: r.scan_status,
    scanDetail: r.scan_detail,
    uploadedAt: r.uploaded_at,
    isImage: String(r.mime_type || '').startsWith('image/'),
  }));
}

function determineClarificationQuestion(
  profile: AgentCompanyProfile,
  intent: string,
  hasUploadedOnlyPdf: boolean
): AgentPendingClarification | null {
  if (intent === 'tender_discovery' && profile.turnoverCr !== null) {
    return null;
  }
  if (profile.turnoverCr === null && intent !== 'document_readiness_plan') {
    return {
      field: 'turnoverCr',
      questionEn:
        'What is your company’s average annual turnover over the last 3 financial years (in ₹ Crore)?',
      questionHinglish:
        'Aapki company ka pichle 3 financial years ka average annual turnover kitna hai (₹ Crore mein)?',
      inputType: 'number',
      placeholder: 'e.g., 12 or 34',
    };
  }
  if (profile.yearsExperience === null && !hasUploadedOnlyPdf && intent === 'eligibility_assessment') {
    return {
      field: 'yearsExperience',
      questionEn: 'How many years of similar executed work experience does your company have?',
      questionHinglish: 'Aapki company ko similar kaam ka kitne saal ka execution experience hai?',
      inputType: 'number',
      placeholder: 'e.g., 5',
    };
  }
  return null;
}

function normalizeAgentMode(mode?: string | null): AgentMode {
  if (mode === 'quick' || mode === 'research' || mode === 'analysis' || mode === 'agent') {
    return mode;
  }
  return 'agent';
}

function buildAssistantReply(params: {
  queryText: string;
  mode: AgentMode;
  language: AgentLanguage;
  intent: string;
  tender: TenderCatalogRecord | null;
  checks: AgentEligibilityCheck[];
  probability: AgentProbabilityAssessment;
  risks: AgentRiskItem[];
  solutions: AgentSolutionOption[];
  clarification: AgentPendingClarification | null;
  docQaResult: { found: boolean; answer: string; citations: AgentEvidenceItem[] } | null;
  matchedTenders: AgentFullReport['matchedTenders'];
  documents: AgentDocumentRecord[];
  evidence: AgentEvidenceItem[];
  tasks?: AgentTaskItem[];
  winnerLookup?: {
    confirmed: HistoricalAwardRecord[];
    unconfirmed: HistoricalAwardRecord[];
    coverageNote: string;
  } | null;
  comparisonTenders?: TenderCatalogRecord[] | null;
  emdCalc?: {
    result: EmdCalculationResult;
    tenderLabel: string;
    tenderValueCr: number;
  } | null;
}): { text: string; followUps: string[] } {
  const {
    queryText,
    mode,
    language,
    intent,
    tender,
    checks,
    probability,
    risks,
    solutions,
    clarification,
    docQaResult,
    matchedTenders,
    documents,
    evidence,
    tasks = [],
    winnerLookup,
    comparisonTenders,
    emdCalc,
  } = params;

  const isHowToQuery =
    /\b(how to|how do i|steps|step[- ]by[- ]step|apply|prepare|preparation|kaise|process|procedure|guide|checklist)\b/i.test(
      queryText
    );
  const isSimpleQuery =
    queryText.trim().split(/\s+/).length <= 6 &&
    !isHowToQuery &&
    !winnerLookup &&
    !comparisonTenders &&
    !emdCalc &&
    documents.length === 0 &&
    /^(hi|hello|hey|thanks|thank you|ok|okay|what is|define|status|emd\??|closing date)/i.test(
      queryText.trim()
    );

  const toolSections: string[] = [];
  if (winnerLookup) {
    const confRows = winnerLookup.confirmed
      .map(
        (r) =>
          `| ${r.companyName} | ${r.department} | ${r.externalRef} | ${
            r.awardedValueCr !== null ? `₹${r.awardedValueCr.toLocaleString('en-IN')} Cr` : 'Not disclosed'
          } | **Confirmed** |`
      )
      .join('\n');
    const unconfRows = winnerLookup.unconfirmed
      .map(
        (r) =>
          `| ${r.companyName} | ${r.department} | ${r.externalRef} | Not disclosed | ${
            r.verificationStatus === 'candidate' ? 'Candidate (unconfirmed)' : 'Inferred (unconfirmed)'
          } |`
      )
      .join('\n');
    toolSections.push(
      `### Historical Award & Winner Lookup\n| Company | Department | Reference | Awarded Value | Status |\n| --- | --- | --- | --- | --- |\n${[
        confRows,
        unconfRows,
      ]
        .filter(Boolean)
        .join('\n')}\n\n> ${winnerLookup.coverageNote}`
    );
  }
  if (comparisonTenders && comparisonTenders.length >= 2) {
    const header = `| Field | ${comparisonTenders.map((t) => t.externalId).join(' | ')} |`;
    const sep = `| --- | ${comparisonTenders.map(() => '---').join(' | ')} |`;
    const body = [
      `| Authority | ${comparisonTenders.map((t) => t.authority).join(' | ')} |`,
      `| State / Sector | ${comparisonTenders.map((t) => `${t.state} · ${t.category}`).join(' | ')} |`,
      `| Status | ${comparisonTenders.map((t) => t.status).join(' | ')} |`,
      `| Est. Value | ${comparisonTenders.map((t) => `₹${t.estimatedValueCr.toLocaleString('en-IN')} Cr`).join(' | ')} |`,
      `| EMD | ${comparisonTenders.map((t) => `₹${t.emdLakhs} L`).join(' | ')} |`,
      `| Closing Date | ${comparisonTenders.map((t) => t.closingAt).join(' | ')} |`,
      `| Portal | ${comparisonTenders.map((t) => t.portalName).join(' | ')} |`,
    ].join('\n');
    toolSections.push(`### Side-by-Side Tender Comparison\n${header}\n${sep}\n${body}`);
  }
  if (emdCalc) {
    const r = emdCalc.result;
    const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;
    toolSections.push(
      `### Financial & EMD Calculation (${emdCalc.tenderLabel})\n| Item | Amount | Basis |\n| --- | --- | --- |\n| Tender Value | ${fmt(r.tenderValueInr)} | ₹${emdCalc.tenderValueCr} Cr |\n| EMD Required | ${fmt(r.emdAmountInr)} | ${r.msmeExemptEmd ? 'MSME/Udyam Exempt' : `${r.emdPct}%`} |\n| Performance Security (PBG) | ${fmt(r.pbgAmountInr)} | ${r.pbgPct}% on award |\n| Tender Fee | ${fmt(r.tenderFeeInr)} | Non-refundable |\n| Upfront Bid Outlay | **${fmt(r.totalUpfrontCashInr)}** | EMD + Tender Fee |\n| Est. Working Capital Reserve | ${fmt(r.workingCapitalInr)} | ${r.workingCapitalBufferPct}% buffer |\n\n**Formulas:** ${r.formulas.join(' · ')}\n\n_${r.assumptions[0]}_`
    );
  }
  const appendTools = (baseText: string) =>
    toolSections.length > 0 ? `${baseText}\n\n${toolSections.join('\n\n')}` : baseText;

  const passCount = checks.filter((c) => c.status === 'PASS').length;
  const failCount = checks.filter((c) => c.status === 'FAIL').length;
  const unvCount = checks.filter((c) => c.status === 'UNVERIFIED').length;
  const topSol = solutions[0];
  const hasImageDoc = documents.some((d) => d.isImage);
  const lines: string[] = [];

  if (hasImageDoc) {
    lines.push(
      `> **Image Attachment Notice:** An uploaded image is stored in this thread, but automatic image understanding (vision/OCR) is unavailable under zero-cost mode. Please share any key text from the image in your message or upload a searchable PDF/TXT.`
    );
  }

  // QUICK ANSWER mode OR short simple query: concise direct answer, zero forced report sections
  if (mode === 'quick' || isSimpleQuery) {
    if (docQaResult && docQaResult.found) {
      lines.push(docQaResult.answer);
    } else if (tender) {
      lines.push(
        language === 'hinglish'
          ? `**${tender.externalId}** (${tender.title}) ke liye aapka current status **${probability.eligibilityStatus}** hai (${passCount} **PASS**, ${failCount} **FAIL**, ${unvCount} **UNVERIFIED**). Bid Readiness score **${probability.bidReadinessScore}/100** hai.`
          : `For **${tender.externalId}** (${tender.title}), your current eligibility status is **${probability.eligibilityStatus}** (${passCount} **PASS**, ${failCount} **FAIL**, ${unvCount} **UNVERIFIED**) with a Bid Readiness score of **${probability.bidReadinessScore}/100**.`
      );
      if (risks[0]) lines.push(`Key risk to review: **${risks[0].title}**.`);
      if (clarification) {
        lines.push(
          `${language === 'hinglish' ? clarification.questionHinglish : clarification.questionEn}`
        );
      }
    } else {
      const top = matchedTenders[0];
      lines.push(
        top
          ? `Top matching tender is **${top.externalId}** — ${top.title} (${top.state}, Est. ₹${top.estimatedValueCr.toLocaleString('en-IN')} Cr, closes ${top.closingAt}). Current readiness stands at **${probability.bidReadinessScore}/100**.`
          : `Status: **${probability.eligibilityStatus}** · Bid Readiness **${probability.bidReadinessScore}/100**.`
      );
      if (docQaResult && !docQaResult.found && documents.length > 0) {
        lines.push(docQaResult.answer);
      }
    }
    return {
      text: appendTools(lines.join('\n\n')),
      followUps: ['Switch to Analysis Mode for full clause checks', 'Show missing documents'],
    };
  }

  const mapStep2Status = (st: string) => {
    if (st === 'PASS') return 'ELIGIBLE';
    if (st === 'FAIL') return 'NOT ELIGIBLE';
    if (st === 'NOT_APPLICABLE') return 'NOT APPLICABLE';
    return 'UNVERIFIED';
  };
  const step2Overall =
    probability.eligibilityStatus === 'INELIGIBLE'
      ? 'NOT ELIGIBLE'
      : probability.eligibilityStatus === 'CONDITIONALLY_ELIGIBLE'
      ? 'CONDITIONALLY ELIGIBLE'
      : probability.eligibilityStatus === 'ELIGIBLE'
      ? 'ELIGIBLE'
      : 'UNVERIFIED';

  const step6Verdict =
    probability.eligibilityStatus === 'INELIGIBLE'
      ? 'NOT RECOMMENDED'
      : probability.eligibilityStatus === 'INSUFFICIENT_DATA'
      ? 'INSUFFICIENT INFORMATION'
      : failCount > 0 || unvCount > 0
      ? 'BID AFTER RESOLVING GAPS'
      : 'BID RECOMMENDED';

  // RESEARCH / ANALYSIS / AGENT detailed 6-step Tender Intelligence structure
  if (mode === 'research' || mode === 'analysis' || isHowToQuery || true) {
    const docPages = documents.filter((d) => !d.isImage).reduce((a, b) => a + b.pageCount, 0);
    const verifiedCount = evidence.filter((e) => e.verificationStatus === 'VERIFIED').length;
    const sections: string[] = [];

    // STEP 1 — TENDER OVERVIEW
    if (tender) {
      sections.push(
        `## STEP 1 — TENDER OVERVIEW\n| Field | Details |\n| --- | --- |\n| Tender ID / Reference | **${tender.externalId}** |\n| Title | ${tender.title} |\n| Department / Organization | ${tender.authority} |\n| State / Location | ${tender.state} |\n| Estimated Tender Value | **₹${tender.estimatedValueCr.toLocaleString('en-IN')} Cr** |\n| EMD Amount | **₹${tender.emdLakhs} Lakhs** |\n| Submission Deadline | **${tender.closingAt}** |\n| Technical & Financial Bid Requirements | Portal: ${tender.portalName} · Fee ₹${tender.tenderFeeInr.toLocaleString('en-IN')} · [Official Portal](${tender.officialUrl}) |`
      );
    } else if (matchedTenders.length > 0) {
      const mRows = matchedTenders
        .slice(0, 4)
        .map(
          (m) =>
            `| **${m.externalId}** | ${m.title.slice(0, 48)} | ${m.authority} (${m.state}) | ₹${m.estimatedValueCr.toLocaleString('en-IN')} Cr | ${m.closingAt} |`
        )
        .join('\n');
      sections.push(
        `## STEP 1 — TENDER OVERVIEW\n| Tender ID | Title | Department / State | Est. Value | Submission Deadline |\n| --- | --- | --- | --- | --- |\n${mRows}`
      );
    } else {
      sections.push(
        `## STEP 1 — TENDER OVERVIEW\n| Field | Details |\n| --- | --- |\n| Tender Reference | UNVERIFIED |\n| Intent | ${intent} |\n| Documents Attached | ${documents.length} file(s) (${docPages} text page(s)) |`
      );
    }

    // STEP 2 — ELIGIBILITY & BID READINESS
    const eligRows = checks
      .slice(0, 6)
      .map(
        (c) =>
          `| ${c.criterionTitle} | ${c.requiredValue} | **${mapStep2Status(c.status)}** (${c.companyValue}) |`
      )
      .join('\n');
    sections.push(
      `## STEP 2 — ELIGIBILITY & BID READINESS\n- **Overall Eligibility:** **${step2Overall}**\n- **Bid Readiness Score:** **${probability.bidReadinessScore}/100** (${passCount} verified criteria met, ${failCount} gap, ${unvCount} unverified)\n\n${
        eligRows
          ? `| Requirement | Required | Company Status |\n| --- | --- | --- |\n${eligRows}`
          : '- No mandatory eligibility clauses evaluated yet (**UNVERIFIED**).'
      }`
    );

    // STEP 3 — DOCUMENTS & COMPLIANCE
    const evItems = evidence
      .slice(0, 4)
      .map(
        (ev) =>
          `- **${ev.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNVERIFIED'}** · ${ev.documentTitle} (${ev.clauseRef}${ev.pageNumber ? `, p.${ev.pageNumber}` : ''}): "${ev.quoteText.slice(0, 140)}${ev.quoteText.length > 140 ? '…' : ''}"`
      )
      .join('\n');
    const docDisclaimer =
      documents.length === 0
        ? `No documents analyzed. Document-based eligibility verification has not been performed.\n\n`
        : '';
    sections.push(
      `## STEP 3 — DOCUMENTS & COMPLIANCE\n${docDisclaimer}${
        docQaResult?.answer ? `**Document Evidence Check:** ${docQaResult.answer}\n\n` : ''
      }${evItems || '- Missing or unuploaded mandatory proofs are marked **UNVERIFIED** / **MISSING** until PDF review.'}\n- **Verified Clauses Cited:** ${verifiedCount}`
    );

    // STEP 4 — COMPETITION & WINNING INSIGHTS
    const winProbLine =
      probability.winningProbability !== null
        ? `- **Winning Probability:** **${probability.winningProbability}%** (${probability.winningProbabilityNote})`
        : `Winning Probability: Not Estimated — Insufficient Verified Historical Data.`;
    sections.push(
      `## STEP 4 — COMPETITION & WINNING INSIGHTS\n${winProbLine}\n${
        winnerLookup
          ? `- **Verified Historical Records Checked:** ${winnerLookup.confirmed.length} confirmed, ${winnerLookup.unconfirmed.length} candidate/inferred (unconfirmed).`
          : '- **Market & Historical Competitors:** Only verified tender award data is reported; unverified competitor projections are excluded.'
      }`
    );

    // STEP 5 — RISKS & ACTION PLAN
    const riskBlocks =
      risks.length > 0
        ? risks
            .slice(0, 3)
            .map((r) => {
              const sev = r.severity === 'critical' || r.severity === 'high' ? 'HIGH' : r.severity === 'medium' ? 'MEDIUM' : 'LOW';
              return `- **${sev} — ${r.title}**\n  1. **Problem:** ${r.title}\n  2. **Why it matters:** ${r.impact}\n  3. **How to resolve:** ${r.mitigation}\n  4. **Required document or action:** ${r.clauseRef ? `Verify ${r.clauseRef}` : 'Upload / confirm compliance proof'}`;
            })
            .join('\n')
        : '- **LOW — Portal Corrigendum Verification**\n  1. **Problem:** Live corrigenda can alter bid dates or clauses.\n  2. **Why it matters:** Outdated clauses cause technical rejection.\n  3. **How to resolve:** Check official portal prior to submission.\n  4. **Required document or action:** Downloaded latest NIT & corrigendum pack.';

    const solLines = solutions
      .slice(0, 2)
      .map((s, idx) => `${idx + 1}. **${s.title}** (Feasibility **${s.feasibilityScore}/100**) — ${s.summary}`)
      .join('\n');
    const taskLines = tasks
      .slice(0, 4)
      .map((t) => `- [ ] **${t.priority.toUpperCase()}**: ${t.title}${t.requiredDocument ? ` *(Doc: ${t.requiredDocument})*` : ''}`)
      .join('\n');

    sections.push(
      `## STEP 5 — RISKS & ACTION PLAN\n${riskBlocks}${solLines ? `\n\n**Strategic Options:**\n${solLines}` : ''}${
        taskLines ? `\n\n**Prioritized Action Plan:**\n${taskLines}` : ''
      }`
    );

    // STEP 6 — FINAL BID RECOMMENDATION
    const biggestGap =
      checks.find((c) => c.status === 'FAIL')?.criterionTitle ||
      checks.find((c) => c.status === 'UNVERIFIED')?.criterionTitle ||
      'No critical clause gap detected on current inputs';
    const topAction =
      tasks[0]?.title ||
      (clarification
        ? language === 'hinglish'
          ? clarification.questionHinglish
          : clarification.questionEn
        : 'Confirm all mandatory documents and live corrigenda on the official government portal');
    const recNote = topSol
      ? `Prioritize **${topSol.title}** before locking EMD.`
      : `Resolve all **UNVERIFIED** / **MISSING** items before bidding.`;

    sections.push(
      `## STEP 6 — FINAL BID RECOMMENDATION\n- **Recommendation:** **${step6Verdict}**\n- **Why this decision was made:** ${
        step6Verdict === 'BID RECOMMENDED'
          ? 'Mandatory threshold checks currently align with available company credentials.'
          : step6Verdict === 'NOT RECOMMENDED'
          ? 'One or more mandatory eligibility thresholds are currently below requirement without verified exemption.'
          : 'Important eligibility or document verification items remain unconfirmed or require gap closure.'
      } ${recNote}\n- **Biggest Eligibility Gap:** ${biggestGap}\n- **Most Important Next Action:** ${topAction}\n- **Should Proceed:** ${
        step6Verdict === 'BID RECOMMENDED' || step6Verdict === 'BID AFTER RESOLVING GAPS'
          ? 'Yes — proceed with document readiness and gap resolution, then submit only via the official government portal.'
          : 'Hold commercial commitment until missing eligibility evidence is verified.'
      }`
    );

    const fullBody = [...lines.filter((l) => l.startsWith('> **Image')), ...sections].join('\n\n');
    const followUps =
      language === 'hinglish'
        ? [
            'Meri rejection risks kya hain?',
            'EMD aur working capital calculate karo',
            'Step-by-step bid preparation guide dikhao',
          ]
        : [
            'Calculate EMD and working capital for this tender',
            'Show missing compliance documents and clause citations',
            'Who won previous similar government tenders?',
          ];

    return { text: appendTools(fullBody), followUps };
  }
}

export async function runSupervisorPipeline(params: {
  threadId: string;
  userId: string;
  companyId: string;
  userMessage: string;
  tenderId: string | null;
  profile: AgentCompanyProfile;
  agentMode?: AgentMode;
  isReassessment?: boolean;
}): Promise<AgentFullReport> {
  const { threadId, userId, companyId, userMessage, tenderId, profile, isReassessment } = params;
  const mode = normalizeAgentMode(params.agentMode);
  const db = getDb();

  // Node 1: Intent & Hinglish understanding
  const nlp = analyzeNaturalQuery(userMessage);
  const updatedProfile = mergeProfiles(profile, nlp.extractedProfileHints);
  const stepEvents: Array<{ nodeName: string; message: string; status: string }> = [];

  const emit = (nodeName: string, message: string, status: AgentWorkflowEvent['status'] = 'completed') => {
    recordEvent({ threadId, userId, nodeName, status, message, payload: { agentMode: mode } });
    stepEvents.push({ nodeName, message, status });
  };

  // Step 1 of 6: Understand Request
  emit(
    'understand_request',
    `[${mode.toUpperCase()}] Understood ${nlp.language === 'hinglish' ? 'Hinglish' : 'English'} request (${nlp.intent}).`
  );

  // Load docs & plan missing input (no extra noisy event)
  const docs = loadThreadDocuments(threadId, userId);
  const hasScannedEmptyPdf = docs.some((d) => !d.isImage && d.pages.every((p) => !p.text.trim()));
  const clarification =
    mode === 'quick' ? null : determineClarificationQuestion(updatedProfile, nlp.intent, hasScannedEmptyPdf);

  // Step 2 of 6: Match Tenders
  const { selected: selectedTender, matched: matchedTenders } = resolveTender(tenderId, userMessage);
  if (mode !== 'quick') {
    emit(
      'match_tenders',
      selectedTender
        ? `Matched ${selectedTender.externalId} (${selectedTender.authority}) and ranked ${matchedTenders.length} tenders.`
        : `Ranked ${matchedTenders.length} relevant government tenders.`
    );
  }

  // Step 3 of 6: Read Docs & Verify Evidence
  const evidence = retrieveCitedEvidence({
    threadId,
    query: userMessage,
    documents: docs.filter((d) => !d.isImage),
    tender: selectedTender,
  });
  emit(
    'check_evidence',
    docs.length > 0
      ? `Checked ${docs.length} uploaded file(s) & ${evidence.filter((e) => e.verificationStatus === 'VERIFIED').length} verified citations.`
      : `Checked ${evidence.length} catalog citations (${evidence.filter((e) => e.verificationStatus === 'VERIFIED').length} verified).`
  );

  // Optional direct document question check
  const docQaResult =
    docs.length > 0 || /\b(what|clause|penalty|emd|warranty|deadline|closing|date)\b/i.test(nlp.normalizedQuery)
      ? answerSpecificDocumentQuestion({
          question: userMessage,
          evidence,
          documents: docs.filter((d) => !d.isImage),
        })
      : null;

  // Step 4 of 6: Eligibility & Risk Check
  const checks = evaluateEligibilityRules({
    companyProfile: updatedProfile,
    tender: selectedTender,
    evidence,
    documents: docs.filter((d) => !d.isImage),
  });
  const probability = computeProbabilityAssessment({
    checks,
    documents: docs.filter((d) => !d.isImage),
    historicalComparableCount: 0,
    historicalWins: 0,
  });
  const risks = mode === 'quick' ? [] : generateRisks({ checks, documents: docs.filter((d) => !d.isImage), evidence });
  if (mode === 'analysis' || mode === 'agent') {
    emit(
      'check_eligibility',
      `Status: ${probability.eligibilityStatus} (${checks.filter((c) => c.status === 'PASS').length} PASS, ${checks.filter((c) => c.status === 'FAIL').length} FAIL), Readiness ${probability.bidReadinessScore}/100, ${risks.length} risk(s).`
    );
  }

  // Step 5 of 6: Solutions & Action Plan
  const solutions =
    mode === 'agent' || mode === 'research'
      ? generateSolutions({
          checks,
          companyProfile: updatedProfile,
          matchedTenders,
        })
      : [];
  const prevCompletedTitles = new Set(
    (
      db
        .prepare(`SELECT title FROM agent_tasks WHERE thread_id = ? AND user_id = ? AND status = 'completed'`)
        .all(threadId, userId) as Array<{ title: string }>
    ).map((r) => r.title)
  );
  const tasks =
    mode === 'agent'
      ? generateActionTasks({
          checks,
          solutions,
          tender: selectedTender,
        }).map((t) =>
          prevCompletedTitles.has(t.title)
            ? { ...t, status: 'completed' as const, completedAt: new Date().toISOString() }
            : t
        )
      : [];
  if (mode === 'agent') {
    emit(
      'plan_solutions',
      `Prepared ${solutions.length} solution option(s) and ${tasks.length} action step(s).`
    );
  }

  // Connected Deterministic Platform Tools (only invoked when the prompt asks for them)
  const wantsWinners = /\b(winner|winners|won|awarded|award history|repeat winner|previous tender|previously)\b/i.test(
    userMessage
  );
  const wantsComparison = /\b(compare|comparison|side by side|versus|vs\b|which is better)\b/i.test(
    userMessage
  );
  const wantsEmdCalc = /\b(emd|earnest money|pbg|performance security|working capital|tender fee|calculate|calculation)\b/i.test(
    userMessage
  );

  let winnerLookup: ReturnType<typeof queryHistoricalWinners> | null = null;
  if (wantsWinners && (mode !== 'quick' || /\b(winner|won|award)\b/i.test(userMessage))) {
    winnerLookup = queryHistoricalWinners(userMessage);
    emit(
      'historical_winner_lookup',
      `Checked historical award records: ${winnerLookup.confirmed.length} confirmed, ${winnerLookup.unconfirmed.length} inferred/candidate (unconfirmed).`
    );
  }

  let comparisonTenders: TenderCatalogRecord[] | null = null;
  if (wantsComparison && mode !== 'quick') {
    comparisonTenders = compareCatalogTenders(userMessage);
    emit(
      'tender_comparison',
      `Built side-by-side comparison table for ${comparisonTenders.length} catalog tenders (${comparisonTenders.map((t) => t.externalId).join(', ')}).`
    );
  }

  let emdCalc: { result: EmdCalculationResult; tenderLabel: string; tenderValueCr: number } | null = null;
  if (wantsEmdCalc) {
    const croreMatch = userMessage.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/i);
    const pctMatch = userMessage.match(/(\d+(?:\.\d+)?)\s*%\s*emd|emd\s*(?:of|at|@)?\s*(\d+(?:\.\d+)?)\s*%/i);
    const tenderValueCr = croreMatch
      ? Number(croreMatch[1])
      : selectedTender?.estimatedValueCr || 10;
    const emdPct = pctMatch ? Number(pctMatch[1] || pctMatch[2]) : 2;
    const tenderLabel = croreMatch
      ? `Custom Value ₹${tenderValueCr} Cr`
      : selectedTender
        ? selectedTender.externalId
        : 'Planning Estimate (₹10 Cr)';
    const msmeMentioned = /\b(msme|udyam|mse)\b/i.test(userMessage) || Boolean(updatedProfile.isMsme);
    const result = calculateEmdAndFinancials({
      tenderValueCr,
      emdPct,
      pbgPct: 5,
      tenderFeeInr: 10000,
      workingCapitalBufferPct: 15,
      msmeExemptEmd: msmeMentioned,
    });
    emdCalc = { result, tenderLabel, tenderValueCr };
    emit(
      'financial_calculator',
      `Calculated deterministic EMD/PBG/working capital for ${tenderLabel} (EMD ₹${result.emdAmountInr.toLocaleString('en-IN')}).`
    );
  }

  // Node 14: Report Generator (+ optional local ₹0 Ollama synthesis polish, never altering rule outputs)
  const builtReply = buildAssistantReply({
    queryText: userMessage,
    mode,
    language: nlp.language,
    intent: nlp.intent,
    tender: selectedTender,
    checks,
    probability,
    risks,
    solutions,
    clarification,
    docQaResult,
    matchedTenders,
    documents: docs,
    evidence,
    tasks,
    winnerLookup,
    comparisonTenders,
    emdCalc,
  });

  let executiveSummary = builtReply.text;
  if (mode !== 'quick') {
    const ollamaBrief = await callOllama({
      system:
        'Write a calm, clear, authoritative 2-3 sentence executive summary of the tender assessment JSON using clean Claude-style prose. Do not alter any PASS/FAIL/UNVERIFIED status, do not invent numbers/costs/time estimates, and do not add unnecessary headings.',
      prompt: JSON.stringify({
        mode,
        eligibilityStatus: probability.eligibilityStatus,
        bidReadinessScore: probability.bidReadinessScore,
        winningProbabilityNote: probability.winningProbabilityNote,
        topRisk: risks[0]?.title || null,
        topSolution: solutions[0]?.title || null,
      }),
    });
    if (ollamaBrief) {
      executiveSummary = `${ollamaBrief.trim()}\n\n${builtReply.text}`;
    }
  }

  // Persist refreshed normalized tables inside SQLite transaction
  const now = new Date().toISOString();
  const invStatus = clarification ? 'needs_clarification' : 'completed';

  const approvalRequest: AgentApprovalRequest | null = solutions.some(
    (s) => s.strategyType === 'msme_exemption' || s.strategyType === 'clarification_corrigendum'
  )
    ? {
        id: generateId('apr'),
        actionType: 'official_clarification_letter',
        title: 'Human Approval Required: Pre-Bid Clarification / Official Portal Submission',
        description:
          'NEXUS Agent never submits official portal filings or pre-bid clarification letters autonomously. Review the checklist and approve when ready to mark external filing prepared.',
        status: 'pending',
        requestedAt: now,
        decidedAt: null,
      }
    : null;

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE agent_investigations SET
         language = ?,
         intent = ?,
         agent_mode = ?,
         tender_id = ?,
         tender_external_id = ?,
         status = ?,
         active_step = 'generate_answer',
         confidence = ?,
         pending_clarification_json = ?,
         company_profile_json = ?,
         report_summary_json = ?,
         approval_request_json = COALESCE(approval_request_json, ?),
         updated_at = ?
       WHERE thread_id = ? AND user_id = ?`
    ).run(
      nlp.language,
      nlp.intent,
      mode,
      selectedTender?.id || null,
      selectedTender?.externalId || null,
      invStatus,
      Number((probability.bidReadinessScore / 100).toFixed(2)),
      clarification ? JSON.stringify(clarification) : null,
      JSON.stringify(updatedProfile),
      JSON.stringify({ executiveSummary, matchedTenders }),
      approvalRequest ? JSON.stringify(approvalRequest) : null,
      now,
      threadId,
      userId
    );

    db.prepare(`DELETE FROM agent_evidence WHERE thread_id = ? AND user_id = ?`).run(threadId, userId);
    for (const ev of evidence) {
      db.prepare(
        `INSERT INTO agent_evidence
         (id, thread_id, user_id, document_id, source_name, source_url, document_title, page_number, clause_ref, quote_text, highlighted_span, verification_status, confidence, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        ev.id,
        threadId,
        userId,
        ev.documentId,
        ev.sourceName,
        ev.sourceUrl,
        ev.documentTitle,
        ev.pageNumber,
        ev.clauseRef,
        ev.quoteText,
        ev.highlightedSpan,
        ev.verificationStatus,
        ev.confidence,
        JSON.stringify(ev.metadata),
        ev.createdAt
      );
    }

    db.prepare(`DELETE FROM agent_eligibility_checks WHERE thread_id = ? AND user_id = ?`).run(threadId, userId);
    for (const chk of checks) {
      db.prepare(
        `INSERT INTO agent_eligibility_checks
         (id, thread_id, user_id, criterion_code, criterion_title, required_value, company_value, status, clause_ref, evidence_id, explanation, remediation_hint, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        chk.id,
        threadId,
        userId,
        chk.criterionCode,
        chk.criterionTitle,
        chk.requiredValue,
        chk.companyValue,
        chk.status,
        chk.clauseRef,
        chk.evidenceId,
        chk.explanation,
        chk.remediationHint,
        now
      );
    }

    db.prepare(
      `INSERT OR REPLACE INTO agent_probability_assessments
       (id, thread_id, user_id, eligibility_score, eligibility_status, bid_readiness_score, readiness_breakdown_json, winning_probability, winning_probability_status, winning_probability_note, sample_size, model_method, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId('prb'),
      threadId,
      userId,
      probability.eligibilityScore,
      probability.eligibilityStatus,
      probability.bidReadinessScore,
      JSON.stringify(probability.readinessBreakdown),
      probability.winningProbability,
      probability.winningProbabilityStatus,
      probability.winningProbabilityNote,
      probability.sampleSize,
      probability.modelMethod,
      probability.updatedAt
    );

    db.prepare(`DELETE FROM agent_risks WHERE thread_id = ? AND user_id = ?`).run(threadId, userId);
    for (const r of risks) {
      db.prepare(
        `INSERT INTO agent_risks
         (id, thread_id, user_id, title, category, severity, likelihood, impact, evidence_id, mitigation, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(r.id, threadId, userId, r.title, r.category, r.severity, r.likelihood, r.impact, r.evidenceId, r.mitigation, now);
    }

    db.prepare(`DELETE FROM agent_solutions WHERE thread_id = ? AND user_id = ?`).run(threadId, userId);
    for (const s of solutions) {
      db.prepare(
        `INSERT INTO agent_solutions
         (id, thread_id, user_id, title, strategy_type, summary, feasibility_score, cost_impact, timeline_days, eligibility_impact, pros_json, cons_json, requirements_json, is_selected, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        s.id,
        threadId,
        userId,
        s.title,
        s.strategyType,
        s.summary,
        s.feasibilityScore,
        s.costImpact,
        s.timelineDays,
        s.eligibilityImpact,
        JSON.stringify(s.pros),
        JSON.stringify(s.cons),
        JSON.stringify(s.requirements),
        s.isSelected ? 1 : 0,
        now
      );
    }

    db.prepare(`DELETE FROM agent_tasks WHERE thread_id = ? AND user_id = ?`).run(threadId, userId);
    for (const tsk of tasks) {
      db.prepare(
        `INSERT INTO agent_tasks
         (id, thread_id, user_id, solution_id, title, description, priority, due_date, dependency_task_id, required_document, status, completed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        tsk.id,
        threadId,
        userId,
        tsk.solutionId,
        tsk.title,
        tsk.description,
        tsk.priority,
        tsk.dueDate,
        tsk.dependencyTaskId,
        tsk.requiredDocument,
        tsk.status,
        tsk.completedAt,
        now
      );
    }

    // Save assistant message
    db.prepare(
      `INSERT INTO agent_messages
       (id, thread_id, user_id, role, content, language, agent_mode, execution_status, step_events_json, citations_json, follow_up_prompts_json, created_at)
       VALUES (?, ?, ?, 'assistant', ?, ?, ?, 'completed', ?, ?, ?, ?)`
    ).run(
      generateId('msg'),
      threadId,
      userId,
      isReassessment ? `[Reassessment Complete]\n\n${builtReply.text}` : builtReply.text,
      nlp.language,
      mode,
      JSON.stringify(stepEvents),
      JSON.stringify(
        evidence.slice(0, 4).map((e) => ({
          evidenceId: e.id,
          label: `${e.documentTitle} · ${e.clauseRef}${e.pageNumber ? ` (p.${e.pageNumber})` : ''}`,
          quote: e.quoteText,
          verificationStatus: e.verificationStatus,
        }))
      ),
      JSON.stringify(builtReply.followUps),
      now
    );

    // Save LangGraph-compatible checkpoint snapshot
    db.prepare(
      `INSERT INTO langgraph_checkpoints (checkpoint_id, thread_id, user_id, parent_checkpoint_id, node_name, state_json, created_at)
       VALUES (?, ?, ?, NULL, 'report_generator', ?, ?)`
    ).run(
      generateId('ckpt'),
      threadId,
      userId,
      JSON.stringify({
        threadId,
        companyId,
        intent: nlp.intent,
        language: nlp.language,
        eligibilityStatus: probability.eligibilityStatus,
        bidReadinessScore: probability.bidReadinessScore,
        evidenceCount: evidence.length,
        taskCount: tasks.length,
      }),
      now
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  emit('generate_answer', 'Final linked 6-step answer compiled and ready.');

  const finalReport = getInvestigationReport(threadId, userId);
  if (!finalReport) {
    throw new Error('Failed to load persisted investigation report.');
  }
  return finalReport;
}

export async function startInvestigation(params: {
  userId: string;
  companyId?: string;
  problemStatement: string;
  tenderId?: string | null;
  companyProfile?: Partial<AgentCompanyProfile> | null;
  agentMode?: AgentMode;
}): Promise<AgentFullReport> {
  const db = getDb();
  const threadId = generateId('thr');
  const companyId = params.companyId || params.companyProfile?.companyId || 'cmp_default';
  const mode = normalizeAgentMode(params.agentMode);
  const now = new Date().toISOString();
  const cleanProblem = params.problemStatement.trim();
  const nlp = analyzeNaturalQuery(cleanProblem);
  const profile = defaultCompanyProfile(params.companyProfile);
  const title = cleanProblem.length > 72 ? `${cleanProblem.slice(0, 69)}...` : cleanProblem;

  db.prepare(
    `INSERT INTO agent_investigations
     (thread_id, user_id, company_id, title, problem_statement, language, domain, intent, agent_mode, pinned, archived, share_status, tender_id, tender_external_id, status, active_step, confidence, pending_clarification_json, company_profile_json, report_summary_json, approval_request_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'government_tenders', ?, ?, 0, 0, 'private', ?, NULL, 'active', 'intent_understanding', 0.0, NULL, ?, '{}', NULL, ?, ?)`
  ).run(
    threadId,
    params.userId,
    companyId,
    title,
    cleanProblem,
    nlp.language,
    nlp.intent,
    mode,
    params.tenderId || null,
    JSON.stringify(profile),
    now,
    now
  );

  db.prepare(
    `INSERT INTO agent_messages
     (id, thread_id, user_id, role, content, language, agent_mode, execution_status, step_events_json, citations_json, follow_up_prompts_json, created_at)
     VALUES (?, ?, ?, 'user', ?, ?, ?, 'completed', '[]', '[]', '[]', ?)`
  ).run(generateId('msg'), threadId, params.userId, cleanProblem, nlp.language, mode, now);

  return runSupervisorPipeline({
    threadId,
    userId: params.userId,
    companyId,
    userMessage: cleanProblem,
    tenderId: params.tenderId || null,
    profile,
    agentMode: mode,
  });
}

export async function continueInvestigationChat(params: {
  threadId: string;
  userId: string;
  message: string;
  companyProfileUpdate?: Partial<AgentCompanyProfile> | null;
  agentMode?: AgentMode;
}): Promise<AgentFullReport | null> {
  const db = getDb();
  const inv = db
    .prepare(`SELECT * FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
    .get(params.threadId, params.userId) as Record<string, any> | undefined;

  if (!inv) return null;

  const mode = normalizeAgentMode(params.agentMode || inv.agent_mode);
  const existingProfile = safeJsonParse<AgentCompanyProfile>(
    inv.company_profile_json,
    defaultCompanyProfile()
  );
  const pendingClarification = safeJsonParse<AgentPendingClarification | null>(
    inv.pending_clarification_json,
    null
  );

  let nextProfile = mergeProfiles(existingProfile, params.companyProfileUpdate);

  // If user directly answered a pending clarification question with a plain number
  const trimmed = params.message.trim();
  const numericOnly = trimmed.match(/^([\d]+(?:\.\d+)?)$/);
  if (pendingClarification && numericOnly) {
    const val = Number(numericOnly[1]);
    if (pendingClarification.field === 'turnoverCr') {
      nextProfile = { ...nextProfile, turnoverCr: val };
    } else if (pendingClarification.field === 'yearsExperience') {
      nextProfile = { ...nextProfile, yearsExperience: val };
    }
  }

  const nlp = analyzeNaturalQuery(trimmed);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO agent_messages
     (id, thread_id, user_id, role, content, language, agent_mode, execution_status, step_events_json, citations_json, follow_up_prompts_json, created_at)
     VALUES (?, ?, ?, 'user', ?, ?, ?, 'completed', '[]', '[]', '[]', ?)`
  ).run(generateId('msg'), params.threadId, params.userId, trimmed, nlp.language, mode, now);

  return runSupervisorPipeline({
    threadId: params.threadId,
    userId: params.userId,
    companyId: inv.company_id,
    userMessage: `${inv.problem_statement}\nFollow-up: ${trimmed}`,
    tenderId: inv.tender_id,
    profile: nextProfile,
    agentMode: mode,
    isReassessment: nlp.intent === 'reassessment',
  });
}

export async function reassessInvestigation(params: {
  threadId: string;
  userId: string;
  companyProfileUpdate?: Partial<AgentCompanyProfile> | null;
  agentMode?: AgentMode;
}): Promise<AgentFullReport | null> {
  const db = getDb();
  const inv = db
    .prepare(`SELECT * FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
    .get(params.threadId, params.userId) as Record<string, any> | undefined;
  if (!inv) return null;

  const existingProfile = safeJsonParse<AgentCompanyProfile>(
    inv.company_profile_json,
    defaultCompanyProfile()
  );
  const merged = mergeProfiles(existingProfile, params.companyProfileUpdate);

  return runSupervisorPipeline({
    threadId: params.threadId,
    userId: params.userId,
    companyId: inv.company_id,
    userMessage: `${inv.problem_statement} (Reassess after updated documents/profile)`,
    tenderId: inv.tender_id,
    profile: merged,
    agentMode: normalizeAgentMode(params.agentMode || inv.agent_mode),
    isReassessment: true,
  });
}

export function getInvestigationReport(threadId: string, userId: string): AgentFullReport | null {
  const db = getDb();
  const inv = db
    .prepare(`SELECT * FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
    .get(threadId, userId) as Record<string, any> | undefined;
  if (!inv) return null;

  const probRow = db
    .prepare(`SELECT * FROM agent_probability_assessments WHERE thread_id = ? AND user_id = ?`)
    .get(threadId, userId) as Record<string, any> | undefined;

  const msgRows = db
    .prepare(`SELECT * FROM agent_messages WHERE thread_id = ? AND user_id = ? ORDER BY created_at ASC`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const evRows = db
    .prepare(`SELECT * FROM agent_evidence WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const chkRows = db
    .prepare(`SELECT * FROM agent_eligibility_checks WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const riskRows = db
    .prepare(`SELECT * FROM agent_risks WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const solRows = db
    .prepare(`SELECT * FROM agent_solutions WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const taskRows = db
    .prepare(`SELECT * FROM agent_tasks WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const eventRows = db
    .prepare(`SELECT * FROM agent_events WHERE thread_id = ? AND user_id = ? ORDER BY created_at ASC LIMIT 100`)
    .all(threadId, userId) as Array<Record<string, any>>;

  const summaryObj = safeJsonParse<{ executiveSummary?: string; matchedTenders?: AgentFullReport['matchedTenders'] }>(
    inv.report_summary_json,
    {}
  );

  const probability: AgentProbabilityAssessment = probRow
    ? {
        eligibilityScore: Number(probRow.eligibility_score),
        eligibilityStatus: probRow.eligibility_status,
        bidReadinessScore: Number(probRow.bid_readiness_score),
        readinessBreakdown: safeJsonParse(probRow.readiness_breakdown_json, {
          documentCompleteness: 0,
          financialCapacity: 0,
          technicalQualification: 0,
          complianceAndCertifications: 0,
          timelinePreparedness: 0,
        }),
        winningProbability:
          probRow.winning_probability !== null && probRow.winning_probability !== undefined
            ? Number(probRow.winning_probability)
            : null,
        winningProbabilityStatus: probRow.winning_probability_status,
        winningProbabilityNote: probRow.winning_probability_note,
        sampleSize: Number(probRow.sample_size),
        modelMethod: probRow.model_method,
        updatedAt: probRow.updated_at,
      }
    : {
        eligibilityScore: 0,
        eligibilityStatus: 'INSUFFICIENT_DATA',
        bidReadinessScore: 0,
        readinessBreakdown: {
          documentCompleteness: 0,
          financialCapacity: 0,
          technicalQualification: 0,
          complianceAndCertifications: 0,
          timelinePreparedness: 0,
        },
        winningProbability: null,
        winningProbabilityStatus: 'INSUFFICIENT_HISTORICAL_DATA',
        winningProbabilityNote: 'Insufficient reliable historical data to estimate winning probability.',
        sampleSize: 0,
        modelMethod: 'Pending evaluation',
        updatedAt: inv.updated_at,
      };

  const feedbackRows = db
    .prepare(`SELECT message_id, rating FROM agent_message_feedback WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<{ message_id: string; rating: MessageFeedbackRating }>;
  const feedbackMap = new Map(feedbackRows.map((f) => [f.message_id, f.rating]));

  const investigation: AgentInvestigationSummary = {
    threadId: inv.thread_id,
    companyId: inv.company_id,
    title: inv.title,
    problemStatement: inv.problem_statement,
    language: inv.language,
    domain: inv.domain,
    intent: inv.intent,
    agentMode: normalizeAgentMode(inv.agent_mode),
    pinned: Boolean(inv.pinned),
    archived: Boolean(inv.archived),
    shareStatus: inv.share_status === 'shared' ? 'shared' : 'private',
    tenderId: inv.tender_id,
    tenderExternalId: inv.tender_external_id,
    status: inv.status,
    activeStep: inv.active_step,
    confidence: Number(inv.confidence),
    eligibilityStatus: probability.eligibilityStatus,
    bidReadinessScore: probability.bidReadinessScore,
    updatedAt: inv.updated_at,
    createdAt: inv.created_at,
  };

  return {
    investigation,
    companyProfile: safeJsonParse(inv.company_profile_json, defaultCompanyProfile()),
    pendingClarification: safeJsonParse(inv.pending_clarification_json, null),
    approvalRequest: safeJsonParse(inv.approval_request_json, null),
    executiveSummary: summaryObj.executiveSummary || '',
    matchedTenders: summaryObj.matchedTenders || [],
    messages: msgRows.map((m): AgentMessage => ({
      id: m.id,
      threadId: m.thread_id,
      role: m.role,
      content: m.content,
      language: m.language,
      agentMode: normalizeAgentMode(m.agent_mode || inv.agent_mode),
      executionStatus:
        m.execution_status === 'partial' || m.execution_status === 'interrupted'
          ? m.execution_status
          : 'completed',
      feedback: feedbackMap.get(m.id) ?? null,
      stepEvents: safeJsonParse(m.step_events_json, []),
      citations: safeJsonParse(m.citations_json, []),
      followUpPrompts: safeJsonParse(m.follow_up_prompts_json, []),
      createdAt: m.created_at,
    })),
    documents: loadThreadDocuments(threadId, userId),
    evidence: evRows.map((e): AgentEvidenceItem => ({
      id: e.id,
      threadId: e.thread_id,
      documentId: e.document_id,
      sourceName: e.source_name,
      sourceUrl: e.source_url,
      documentTitle: e.document_title,
      pageNumber: e.page_number !== null ? Number(e.page_number) : null,
      clauseRef: e.clause_ref,
      quoteText: e.quote_text,
      highlightedSpan: e.highlighted_span,
      verificationStatus: e.verification_status,
      confidence: Number(e.confidence),
      metadata: safeJsonParse(e.metadata_json, {}),
      createdAt: e.created_at,
    })),
    eligibilityChecks: chkRows.map((c): AgentEligibilityCheck => ({
      id: c.id,
      criterionCode: c.criterion_code,
      criterionTitle: c.criterion_title,
      requiredValue: c.required_value,
      companyValue: c.company_value,
      status: c.status,
      clauseRef: c.clause_ref,
      evidenceId: c.evidence_id,
      explanation: c.explanation,
      remediationHint: c.remediation_hint,
    })),
    probability,
    risks: riskRows.map((r): AgentRiskItem => ({
      id: r.id,
      title: r.title,
      category: r.category,
      severity: r.severity,
      likelihood: r.likelihood,
      impact: r.impact,
      evidenceId: r.evidence_id,
      mitigation: r.mitigation,
    })),
    solutions: solRows.map((s): AgentSolutionOption => ({
      id: s.id,
      title: s.title,
      strategyType: s.strategy_type,
      summary: s.summary,
      feasibilityScore: Number(s.feasibility_score),
      costImpact: s.cost_impact,
      timelineDays: Number(s.timeline_days),
      eligibilityImpact: s.eligibility_impact,
      pros: safeJsonParse(s.pros_json, []),
      cons: safeJsonParse(s.cons_json, []),
      requirements: safeJsonParse(s.requirements_json, []),
      isSelected: Boolean(s.is_selected),
    })),
    tasks: taskRows.map((t): AgentTaskItem => ({
      id: t.id,
      solutionId: t.solution_id,
      title: t.title,
      description: t.description,
      priority: t.priority,
      dueDate: t.due_date,
      dependencyTaskId: t.dependency_task_id,
      requiredDocument: t.required_document,
      status: t.status,
      completedAt: t.completed_at,
    })),
    events: eventRows.map((ev): AgentWorkflowEvent => ({
      id: ev.id,
      threadId: ev.thread_id,
      nodeName: ev.node_name,
      status: ev.status,
      message: ev.message,
      payload: safeJsonParse(ev.payload_json, {}),
      createdAt: ev.created_at,
    })),
    disclaimer:
      'NEXUS Intelligence Agent operates in ₹0 local mode. Official bid submissions and final qualification decisions rest solely with the procuring government authority.',
  };
}

function buildSnippet(text: string, query: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const idx = clean.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return clean.slice(0, 96);
  const start = Math.max(0, idx - 28);
  const end = Math.min(clean.length, idx + query.length + 52);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export function listInvestigationsForUser(
  userId: string,
  options?: { query?: string; includeArchived?: boolean }
): AgentInvestigationSummary[] {
  const db = getDb();
  const q = (options?.query || '').trim();
  const includeArchived = Boolean(options?.includeArchived);

  const archivedClause = includeArchived ? '' : 'AND i.archived = 0';
  const rows = q
    ? (db
        .prepare(
          `SELECT i.*, p.eligibility_status, p.bid_readiness_score,
                  (SELECT m.content FROM agent_messages m WHERE m.thread_id = i.thread_id AND m.user_id = i.user_id AND LOWER(m.content) LIKE '%' || LOWER(?) || '%' ORDER BY m.created_at DESC LIMIT 1) AS matched_msg
           FROM agent_investigations i
           LEFT JOIN agent_probability_assessments p ON p.thread_id = i.thread_id AND p.user_id = i.user_id
           WHERE i.user_id = ? ${archivedClause}
             AND (
               LOWER(i.title) LIKE '%' || LOWER(?) || '%'
               OR LOWER(i.problem_statement) LIKE '%' || LOWER(?) || '%'
               OR LOWER(COALESCE(i.tender_external_id, '')) LIKE '%' || LOWER(?) || '%'
               OR EXISTS (
                 SELECT 1 FROM agent_messages m2
                 WHERE m2.thread_id = i.thread_id AND m2.user_id = i.user_id
                   AND LOWER(m2.content) LIKE '%' || LOWER(?) || '%'
               )
             )
           ORDER BY i.pinned DESC, i.updated_at DESC
           LIMIT 100`
        )
        .all(q, userId, q, q, q, q) as Array<Record<string, any>>)
    : (db
        .prepare(
          `SELECT i.*, p.eligibility_status, p.bid_readiness_score, NULL AS matched_msg
           FROM agent_investigations i
           LEFT JOIN agent_probability_assessments p ON p.thread_id = i.thread_id AND p.user_id = i.user_id
           WHERE i.user_id = ? ${archivedClause}
           ORDER BY i.pinned DESC, i.updated_at DESC
           LIMIT 100`
        )
        .all(userId) as Array<Record<string, any>>);

  return rows.map((r) => ({
    threadId: r.thread_id,
    companyId: r.company_id,
    title: r.title,
    problemStatement: r.problem_statement,
    language: r.language,
    domain: r.domain,
    intent: r.intent,
    agentMode: normalizeAgentMode(r.agent_mode),
    pinned: Boolean(r.pinned),
    archived: Boolean(r.archived),
    shareStatus: r.share_status === 'shared' ? 'shared' : 'private',
    preview: String(r.problem_statement || '').replace(/\s+/g, ' ').slice(0, 96),
    matchSnippet: q && r.matched_msg ? buildSnippet(String(r.matched_msg), q) : null,
    tenderId: r.tender_id,
    tenderExternalId: r.tender_external_id,
    status: r.status,
    activeStep: r.active_step,
    confidence: Number(r.confidence),
    eligibilityStatus: r.eligibility_status || 'INSUFFICIENT_DATA',
    bidReadinessScore: Number(r.bid_readiness_score ?? 0),
    updatedAt: r.updated_at,
    createdAt: r.created_at,
  }));
}

export function deleteInvestigationForUser(threadId: string, userId: string): { deleted: boolean; filesRemoved: number } {
  const db = getDb();
  const inv = db
    .prepare(`SELECT thread_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
    .get(threadId, userId) as { thread_id: string } | undefined;

  if (!inv) return { deleted: false, filesRemoved: 0 };

  const docRows = db
    .prepare(`SELECT stored_name FROM agent_documents WHERE thread_id = ? AND user_id = ?`)
    .all(threadId, userId) as Array<{ stored_name: string }>;

  const agentDocsDir = path.join(getUploadBaseDir(), 'agent_documents');
  let filesRemoved = 0;
  for (const doc of docRows) {
    try {
      const target = safeResolveInside(agentDocsDir, doc.stored_name);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        filesRemoved += 1;
      }
    } catch {
      // Ignore missing or invalid file paths safely
    }
  }

  db.prepare(`DELETE FROM agent_investigations WHERE thread_id = ? AND user_id = ?`).run(threadId, userId);
  return { deleted: true, filesRemoved };
}

export function getPublicSharedConversation(tokenHash: string): {
  status: 'ok' | 'not_found' | 'revoked' | 'expired';
  payload?: SharedConversationPayload;
} {
  const db = getDb();
  const share = db
    .prepare(`SELECT * FROM shared_conversations WHERE token_hash = ?`)
    .get(tokenHash) as Record<string, any> | undefined;

  if (!share) return { status: 'not_found' };
  if (share.revoked_at) return { status: 'revoked' };
  if (share.expires_at && new Date(share.expires_at).getTime() < Date.now()) {
    return { status: 'expired' };
  }

  const inv = db
    .prepare(`SELECT title, agent_mode, language, created_at, updated_at, report_summary_json FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
    .get(share.thread_id, share.user_id) as Record<string, any> | undefined;

  if (!inv) return { status: 'not_found' };

  const prob = db
    .prepare(`SELECT eligibility_status, bid_readiness_score, winning_probability_note FROM agent_probability_assessments WHERE thread_id = ? AND user_id = ?`)
    .get(share.thread_id, share.user_id) as Record<string, any> | undefined;

  const msgRows = db
    .prepare(`SELECT id, role, content, agent_mode, citations_json, created_at FROM agent_messages WHERE thread_id = ? AND user_id = ? ORDER BY created_at ASC`)
    .all(share.thread_id, share.user_id) as Array<Record<string, any>>;

  const evRows = db
    .prepare(`SELECT source_name, source_url, document_title, page_number, clause_ref, quote_text, verification_status FROM agent_evidence WHERE thread_id = ? AND user_id = ?`)
    .all(share.thread_id, share.user_id) as Array<Record<string, any>>;

  const summaryObj = safeJsonParse<{ executiveSummary?: string }>(inv.report_summary_json, {});

  const payload: SharedConversationPayload = {
    title: inv.title,
    agentMode: normalizeAgentMode(inv.agent_mode),
    language: inv.language,
    createdAt: inv.created_at,
    updatedAt: inv.updated_at,
    expiresAt: share.expires_at || null,
    executiveSummary: summaryObj.executiveSummary || '',
    eligibilityStatus: prob?.eligibility_status || 'INSUFFICIENT_DATA',
    bidReadinessScore: Number(prob?.bid_readiness_score ?? 0),
    winningProbabilityNote:
      prob?.winning_probability_note || 'Insufficient reliable historical data to estimate winning probability.',
    messages: msgRows.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      agentMode: normalizeAgentMode(m.agent_mode || inv.agent_mode),
      citations: safeJsonParse<Array<{ label: string; quote: string; verificationStatus: any }>>(
        m.citations_json,
        []
      ).map((c) => ({
        label: c.label,
        quote: c.quote,
        verificationStatus: c.verificationStatus,
      })),
      createdAt: m.created_at,
    })),
    evidence: evRows.map((e) => ({
      sourceName: e.source_name,
      sourceUrl: e.source_url || '',
      documentTitle: e.document_title,
      pageNumber: e.page_number !== null ? Number(e.page_number) : null,
      clauseRef: e.clause_ref || '',
      quoteText: e.quote_text,
      verificationStatus: e.verification_status,
    })),
    disclaimer:
      'Shared read-only snapshot from NEXUS AI. Personal account details, credentials, and private company profiles are excluded.',
  };

  if (Number(share.include_documents) === 1) {
    const docs = db
      .prepare(`SELECT file_name, mime_type, size_bytes, page_count, uploaded_at FROM agent_documents WHERE thread_id = ? AND user_id = ? ORDER BY uploaded_at DESC`)
      .all(share.thread_id, share.user_id) as Array<Record<string, any>>;
    payload.documents = docs.map((d) => ({
      fileName: d.file_name,
      mimeType: d.mime_type,
      sizeBytes: Number(d.size_bytes),
      pageCount: Number(d.page_count),
      uploadedAt: d.uploaded_at,
    }));
  }

  return { status: 'ok', payload };
}
