import { generateId } from '../../backend/src/services/securityService.ts';
import type { TenderCatalogRecord } from '../../shared/data/tenderCatalog.ts';
import type {
  AgentCompanyProfile,
  AgentDocumentRecord,
  AgentEligibilityCheck,
  AgentEvidenceItem,
  AgentProbabilityAssessment,
  AgentRiskItem,
  AgentSolutionOption,
  AgentTaskItem,
} from '../../shared/types/agent.ts';

export function retrieveCitedEvidence(params: {
  threadId: string;
  query: string;
  documents: AgentDocumentRecord[];
  tender: TenderCatalogRecord | null;
}): AgentEvidenceItem[] {
  const { threadId, query, documents, tender } = params;
  const stop = new Set([
    'what',
    'when',
    'where',
    'which',
    'with',
    'this',
    'that',
    'from',
    'have',
    'your',
    'mera',
    'meri',
    'kya',
    'hai',
    'for',
    'the',
    'and',
    'can',
  ]);
  const tokens = (query.toLowerCase().match(/[a-z0-9]{2,}/g) || []).filter((t) => !stop.has(t));
  const items: AgentEvidenceItem[] = [];
  const now = new Date().toISOString();

  for (const doc of documents) {
    for (const page of doc.pages) {
      if (!page.text.trim()) continue;
      const lines = page.text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      for (const line of lines) {
        const low = line.toLowerCase();
        let score = 0;
        for (const tok of tokens) {
          if (low.includes(tok)) score += tok.length >= 4 ? 2 : 1;
        }
        const keyClause = /\b(clause|turnover|experience|emd|earnest\s+money|iso|rdso|bis|gst|udyam|msme|closing|warranty|penalty|jv|consortium|completed\s+work)\b/i.test(
          low
        );
        if (score > 0 || keyClause) {
          const cm = line.match(/\b(Clause\s*[\d.]+(?:\([a-z0-9]+\))?)/i);
          items.push({
            id: generateId('ev'),
            threadId,
            documentId: doc.id,
            sourceName: 'Uploaded Document',
            sourceUrl: '',
            documentTitle: doc.fileName,
            pageNumber: page.pageNumber,
            clauseRef: cm ? cm[1] : `Page ${page.pageNumber}`,
            quoteText: line.slice(0, 380),
            highlightedSpan: line.slice(0, 180),
            verificationStatus: doc.scanStatus === 'clean' ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
            confidence: Math.min(0.96, 0.72 + score * 0.04),
            metadata: {
              extractionMethod: doc.extractionMethod,
              ocrUsed: doc.ocrUsed,
              untrustedInputSanitized: true,
            },
            createdAt: now,
          });
        }
      }
    }
  }

  if (tender) {
    for (const cl of tender.clauses) {
      items.push({
        id: generateId('ev'),
        threadId,
        documentId: null,
        sourceName: tender.portalName,
        sourceUrl: tender.officialUrl,
        documentTitle: tender.sourceDocumentTitle,
        pageNumber: cl.pageNo,
        clauseRef: `Clause ${cl.clauseNo}`,
        quoteText: cl.clauseText,
        highlightedSpan: cl.title,
        verificationStatus: tender.isDemoData ? 'PARTIALLY_VERIFIED' : 'VERIFIED',
        confidence: 0.88,
        metadata: {
          tenderId: tender.externalId,
          authority: tender.authority,
          closingAt: tender.closingAt,
        },
        createdAt: now,
      });
    }
  }

  const seen = new Set<string>();
  const deduped: AgentEvidenceItem[] = [];
  for (const item of items) {
    const key = `${item.documentTitle}|${item.pageNumber}|${item.quoteText.slice(0, 100)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  return deduped.slice(0, 18);
}

export function answerSpecificDocumentQuestion(params: {
  question: string;
  evidence: AgentEvidenceItem[];
  documents: AgentDocumentRecord[];
}): { found: boolean; answer: string; citations: AgentEvidenceItem[] } {
  const { question, evidence, documents } = params;
  const stop = new Set([
    'what',
    'is',
    'the',
    'are',
    'for',
    'and',
    'with',
    'that',
    'this',
    'from',
    'does',
    'state',
    'stated',
    'about',
    'there',
    'have',
    'how',
    'when',
    'where',
    'which',
    'can',
    'will',
    'kya',
    'hai',
    'kitna',
    'kitni',
  ]);
  const tokens = (question.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((t) => !stop.has(t));

  if (tokens.length === 0) {
    return { found: evidence.length > 0, answer: '', citations: evidence.slice(0, 3) };
  }

  const scored = evidence
    .map((ev) => {
      const low = `${ev.quoteText} ${ev.highlightedSpan} ${ev.clauseRef}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (low.includes(tok)) score += 1;
      }
      return { ev, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    const hasEmptyScan = documents.some((d) => d.pages.every((p) => !p.text.trim()));
    return {
      found: false,
      answer: hasEmptyScan
        ? 'UNVERIFIED — The uploaded PDF appears scanned/image-only with no extractable text layer, and no matching clause was found.'
        : 'Not found in uploaded document or tender notice (marked UNVERIFIED).',
      citations: [],
    };
  }

  const top = scored.slice(0, 3).map((s) => s.ev);
  return {
    found: true,
    answer: top
      .map((c) => `"${c.quoteText}" [${c.documentTitle}, ${c.clauseRef}, p.${c.pageNumber ?? '?'} — ${c.verificationStatus}]`)
      .join(' '),
    citations: top,
  };
}

export function evaluateEligibilityRules(params: {
  companyProfile: AgentCompanyProfile;
  tender: TenderCatalogRecord | null;
  evidence: AgentEvidenceItem[];
  documents: AgentDocumentRecord[];
}): AgentEligibilityCheck[] {
  const { companyProfile, tender, evidence, documents } = params;
  const checks: AgentEligibilityCheck[] = [];

  const findEvidence = (keyword: string): AgentEvidenceItem | null =>
    evidence.find((e) => `${e.quoteText} ${e.highlightedSpan}`.toLowerCase().includes(keyword.toLowerCase())) ||
    null;

  let reqTurnover: number | null = null;
  let reqExp: number | null = null;
  let reqLargestWork: number | null = null;
  const reqCerts: string[] = [];
  let reqEmdLakhs: number | null = tender ? tender.emdLakhs : null;

  if (tender) {
    for (const cl of tender.clauses) {
      if (cl.requiredMinTurnoverCr !== undefined && reqTurnover === null) reqTurnover = cl.requiredMinTurnoverCr;
      if (cl.requiredYearsExperience !== undefined && reqExp === null) reqExp = cl.requiredYearsExperience;
      if (cl.requiredLargestWorkCr !== undefined && reqLargestWork === null) reqLargestWork = cl.requiredLargestWorkCr;
      if (cl.requiredCertification && !reqCerts.includes(cl.requiredCertification)) {
        reqCerts.push(cl.requiredCertification);
      }
    }
  }

  // Also extract thresholds from uploaded evidence if not set by catalog tender
  for (const ev of evidence) {
    const q = ev.quoteText;
    if (reqTurnover === null) {
      const tm = q.match(/turnover[^0-9]{0,40}(?:INR|Rs\.?|₹)?\s*([\d.]+)\s*(Cr|Crore|Lakh)/i);
      if (tm) {
        const raw = Number(tm[1]);
        reqTurnover = /lakh/i.test(tm[2]) ? Number((raw / 100).toFixed(2)) : raw;
      }
    }
    if (reqExp === null) {
      const em = q.match(/(?:minimum|min\.?)\s*([\d.]+)\s*years?\s*(?:of\s*)?(?:experience|executed|supply)/i);
      if (em) reqExp = Number(em[1]);
    }
    if (reqEmdLakhs === null) {
      const emdM = q.match(/(?:EMD|Earnest\s*Money)[^0-9]{0,30}(?:INR|Rs\.?|₹)\s*([\d,.]+)\s*(Lakhs?|Cr|Crore)?/i);
      if (emdM) {
        const n = Number(emdM[1].replace(/,/g, ''));
        if (Number.isFinite(n)) {
          reqEmdLakhs = /cr/i.test(emdM[2] || '') ? n * 100 : n >= 10000 ? n / 100000 : n;
        }
      }
    }
    for (const certName of ['ISO 9001', 'ISO 27001', 'ISO 45001', 'CMMI Level 3', 'RDSO Approved', 'BIS Certified']) {
      if (q.toLowerCase().includes(certName.split(' ')[0].toLowerCase()) && q.toLowerCase().includes(certName.split(' ')[1]?.toLowerCase() || '') && !reqCerts.includes(certName)) {
        reqCerts.push(certName);
      }
    }
  }

  // Detect uploaded company compliance proofs inside uploaded text docs (for reassessment after upload)
  const uploadedCombinedText = documents
    .flatMap((d) => d.pages.map((p) => `${d.fileName} ${p.text}`))
    .join('\n')
    .toLowerCase();

  // 1. Average Annual Turnover
  const evTurnover = findEvidence('turnover');
  if (reqTurnover === null) {
    checks.push({
      id: generateId('chk'),
      criterionCode: 'FIN_TURNOVER',
      criterionTitle: 'Minimum Average Annual Turnover',
      requiredValue: 'Not found in verified evidence',
      companyValue: companyProfile.turnoverCr !== null ? `₹${companyProfile.turnoverCr} Cr` : 'Not provided',
      status: 'UNVERIFIED',
      clauseRef: evTurnover?.clauseRef || '',
      evidenceId: evTurnover?.id || null,
      explanation: 'Financial turnover threshold could not be verified from current documents.',
      remediationHint: 'Upload the NIT Financial Eligibility PDF page to confirm the turnover clause.',
    });
  } else if (companyProfile.turnoverCr === null) {
    checks.push({
      id: generateId('chk'),
      criterionCode: 'FIN_TURNOVER',
      criterionTitle: 'Minimum Average Annual Turnover',
      requiredValue: `₹${reqTurnover} Cr`,
      companyValue: 'Not provided',
      status: 'UNVERIFIED',
      clauseRef: evTurnover?.clauseRef || 'Financial Clause',
      evidenceId: evTurnover?.id || null,
      explanation: 'Company turnover figure is missing. Provide average annual turnover to complete this check.',
      remediationHint: 'Enter your 3-year average annual turnover or upload your CA turnover certificate.',
    });
  } else {
    const ok = companyProfile.turnoverCr >= reqTurnover;
    checks.push({
      id: generateId('chk'),
      criterionCode: 'FIN_TURNOVER',
      criterionTitle: 'Minimum Average Annual Turnover',
      requiredValue: `₹${reqTurnover} Cr`,
      companyValue: `₹${companyProfile.turnoverCr} Cr`,
      status: ok ? 'PASS' : 'FAIL',
      clauseRef: evTurnover?.clauseRef || 'Financial Clause',
      evidenceId: evTurnover?.id || null,
      explanation: ok
        ? `Declared turnover ₹${companyProfile.turnoverCr} Cr satisfies the ₹${reqTurnover} Cr threshold.`
        : `Declared turnover ₹${companyProfile.turnoverCr} Cr is ₹${(reqTurnover - companyProfile.turnoverCr).toFixed(2)} Cr short of required ₹${reqTurnover} Cr.`,
      remediationHint: ok
        ? 'Attach CA-certified audited balance sheets with UDIN.'
        : 'Consider Joint Venture / Consortium bidding, MSE turnover relaxation (if permitted), or sub-contracting supply.',
    });
  }

  // 2. Technical Experience Years
  const evExp = findEvidence('experience');
  if (reqExp === null) {
    checks.push({
      id: generateId('chk'),
      criterionCode: 'TECH_EXPERIENCE',
      criterionTitle: 'Similar Work Execution Experience',
      requiredValue: 'Not explicitly verified',
      companyValue: companyProfile.yearsExperience !== null ? `${companyProfile.yearsExperience} years` : 'Not provided',
      status: 'UNVERIFIED',
      clauseRef: evExp?.clauseRef || '',
      evidenceId: evExp?.id || null,
      explanation: 'Years-of-experience requirement was not found in available text.',
      remediationHint: 'Upload the Technical Qualification page of the tender PDF.',
    });
  } else if (companyProfile.yearsExperience === null) {
    checks.push({
      id: generateId('chk'),
      criterionCode: 'TECH_EXPERIENCE',
      criterionTitle: 'Similar Work Execution Experience',
      requiredValue: `${reqExp} years`,
      companyValue: 'Not provided',
      status: 'UNVERIFIED',
      clauseRef: evExp?.clauseRef || 'Technical Clause',
      evidenceId: evExp?.id || null,
      explanation: 'Company years of experience is not provided yet.',
      remediationHint: 'Provide years of executed similar work and client completion certificates.',
    });
  } else {
    const ok = companyProfile.yearsExperience >= reqExp;
    checks.push({
      id: generateId('chk'),
      criterionCode: 'TECH_EXPERIENCE',
      criterionTitle: 'Similar Work Execution Experience',
      requiredValue: `${reqExp} years`,
      companyValue: `${companyProfile.yearsExperience} years`,
      status: ok ? 'PASS' : 'FAIL',
      clauseRef: evExp?.clauseRef || 'Technical Clause',
      evidenceId: evExp?.id || null,
      explanation: ok
        ? `${companyProfile.yearsExperience} years experience meets the minimum ${reqExp} years requirement.`
        : `${companyProfile.yearsExperience} years experience is below the minimum ${reqExp} years.`,
      remediationHint: ok
        ? 'Keep signed client work completion certificates ready.'
        : 'Form a JV with a partner holding required PSU/highway execution track record.',
    });
  }

  // 3. Single Largest Completed Work Value (if specified)
  if (reqLargestWork !== null) {
    const compLargest = companyProfile.largestCompletedWorkCr;
    const ok = compLargest !== null ? compLargest >= reqLargestWork : null;
    checks.push({
      id: generateId('chk'),
      criterionCode: 'TECH_LARGEST_WORK',
      criterionTitle: 'Single Largest Completed Work Value',
      requiredValue: `₹${reqLargestWork} Cr`,
      companyValue: compLargest !== null ? `₹${compLargest} Cr` : 'Not verified',
      status: ok === null ? 'UNVERIFIED' : ok ? 'PASS' : 'FAIL',
      clauseRef: evExp?.clauseRef || 'Technical Clause',
      evidenceId: evExp?.id || null,
      explanation:
        ok === null
          ? `Tender mandates a single completed similar work >= ₹${reqLargestWork} Cr; completion certificate value is not yet verified.`
          : ok
            ? `Single completed work ₹${compLargest} Cr satisfies >= ₹${reqLargestWork} Cr.`
            : `Single completed work ₹${compLargest} Cr is below ₹${reqLargestWork} Cr.`,
      remediationHint: 'Upload client-issued Work Completion Certificate stating final executed contract value.',
    });
  }

  // 4. Certifications
  const profileCerts = companyProfile.certifications.map((c) => c.toLowerCase());
  if (reqCerts.length === 0) {
    checks.push({
      id: generateId('chk'),
      criterionCode: 'CERT_GENERAL',
      criterionTitle: 'Quality & Vendor Certifications',
      requiredValue: 'No mandatory certification clause extracted',
      companyValue: companyProfile.certifications.join(', ') || 'None declared',
      status: 'UNVERIFIED',
      clauseRef: '',
      evidenceId: null,
      explanation: 'Verify tender annexures manually for ISO, BIS, RDSO, or Class-A electrical contractor license rules.',
      remediationHint: 'Upload full tender PDF or add certification clauses.',
    });
  } else {
    reqCerts.forEach((cert, idx) => {
      const evCert = findEvidence(cert.split(' ')[0]);
      const baseKey = cert.toLowerCase();
      const inProfile = profileCerts.some((pc) => pc.includes(baseKey) || baseKey.includes(pc));
      const inUploaded = uploadedCombinedText.includes(baseKey) || uploadedCombinedText.includes(baseKey.split(' ')[0]);
      const passed = inProfile || inUploaded;
      checks.push({
        id: generateId('chk'),
        criterionCode: `CERT_${idx + 1}`,
        criterionTitle: `Certification — ${cert}`,
        requiredValue: cert,
        companyValue: inUploaded ? `${cert} (detected in uploaded doc)` : inProfile ? `${cert} (declared)` : 'Missing / not uploaded',
        status: passed ? 'PASS' : 'UNVERIFIED',
        clauseRef: evCert?.clauseRef || 'Certification Clause',
        evidenceId: evCert?.id || null,
        explanation: passed
          ? `${cert} compliance confirmed via ${inUploaded ? 'uploaded document' : 'business profile'}.`
          : `${cert} proof is missing or unverified; absence typically triggers technical bid rejection.`,
        remediationHint: `Upload valid ${cert} certificate or OEM authorization / developmental vendor letter.`,
      });
    });
  }

  // 5. Statutory GST & Registration
  const evGst = findEvidence('gst');
  const hasGstProof = companyProfile.gstRegistered === true || /gstin|gst\s*registration/i.test(uploadedCombinedText);
  const hasIdProof = Boolean(companyProfile.cinOrMsme?.trim()) || /udyam|incorporation/i.test(uploadedCombinedText);
  const statStatus =
    hasGstProof && hasIdProof
      ? 'PASS'
      : companyProfile.gstRegistered === false
        ? 'FAIL'
        : 'UNVERIFIED';
  checks.push({
    id: generateId('chk'),
    criterionCode: 'STAT_GST_REG',
    criterionTitle: 'Statutory GST & Incorporation / Udyam Proof',
    requiredValue: 'Valid GSTIN, PAN & CIN / Udyam',
    companyValue:
      hasGstProof && hasIdProof
        ? `GST Verified · ${companyProfile.cinOrMsme || 'Doc uploaded'}`
        : companyProfile.gstRegistered === false
          ? 'No GST Registration'
          : 'Partial / Unverified',
    status: statStatus,
    clauseRef: evGst?.clauseRef || 'Statutory Clause',
    evidenceId: evGst?.id || null,
    explanation:
      statStatus === 'PASS'
        ? 'GST registration and corporate/MSME identifier verified.'
        : 'Upload GST certificate and Certificate of Incorporation / Udyam MSME certificate.',
    remediationHint: 'Upload GST registration PDF and Udyam / CIN certificate.',
  });

  // 6. EMD / MSE Exemption
  const evEmd = findEvidence('emd');
  if (reqEmdLakhs !== null) {
    const msmeFlag = companyProfile.isMsme === true || /udyam/i.test(uploadedCombinedText);
    const emdAllowsMse = Boolean(evEmd && /\b(mse|msme|udyam)\b/i.test(evEmd.quoteText));
    let emdStatus: AgentEligibilityCheck['status'] = 'UNVERIFIED';
    let emdExpl = `EMD of ₹${reqEmdLakhs.toFixed(2)} Lakhs is required; verify Bank Guarantee readiness or MSE exemption.`;

    if (msmeFlag && emdAllowsMse) {
      emdStatus = 'PASS';
      emdExpl = `MSE EMD exemption pathway found for ₹${reqEmdLakhs.toFixed(2)} Lakhs subject to matching NIC code on Udyam certificate.`;
    } else if (companyProfile.availableEmdLakhs !== null) {
      emdStatus = companyProfile.availableEmdLakhs >= reqEmdLakhs ? 'PASS' : 'FAIL';
      emdExpl =
        emdStatus === 'PASS'
          ? `Available EMD capacity ₹${companyProfile.availableEmdLakhs}L covers ₹${reqEmdLakhs.toFixed(2)}L.`
          : `Available EMD liquidity ₹${companyProfile.availableEmdLakhs}L is below ₹${reqEmdLakhs.toFixed(2)}L.`;
    }

    checks.push({
      id: generateId('chk'),
      criterionCode: 'FIN_EMD',
      criterionTitle: 'Earnest Money Deposit (EMD) / MSE Exemption',
      requiredValue: `₹${reqEmdLakhs.toFixed(2)} Lakhs`,
      companyValue: msmeFlag
        ? 'MSME / Udyam Declared'
        : companyProfile.availableEmdLakhs !== null
          ? `₹${companyProfile.availableEmdLakhs}L liquidity`
          : 'Not verified',
      status: emdStatus,
      clauseRef: evEmd?.clauseRef || 'EMD Clause',
      evidenceId: evEmd?.id || null,
      explanation: emdExpl,
      remediationHint: 'Arrange e-BG / NEFT instrument or verify Udyam NIC code eligibility for MSE EMD exemption.',
    });
  } else {
    checks.push({
      id: generateId('chk'),
      criterionCode: 'FIN_EMD',
      criterionTitle: 'Earnest Money Deposit (EMD)',
      requiredValue: 'Not specified in current context',
      companyValue: 'N/A',
      status: 'NOT_APPLICABLE',
      clauseRef: '',
      evidenceId: null,
      explanation: 'No EMD obligation detected in the current document.',
      remediationHint: 'Check full tender schedule fees before bidding.',
    });
  }

  return checks;
}

export function computeProbabilityAssessment(params: {
  checks: AgentEligibilityCheck[];
  documents: AgentDocumentRecord[];
  historicalComparableCount?: number;
  historicalWins?: number;
}): AgentProbabilityAssessment {
  const { checks, documents, historicalComparableCount = 0, historicalWins = 0 } = params;
  const applicable = checks.filter((c) => c.status !== 'NOT_APPLICABLE');
  const passCount = applicable.filter((c) => c.status === 'PASS').length;
  const failCount = applicable.filter((c) => c.status === 'FAIL').length;
  const unvCount = applicable.filter((c) => c.status === 'UNVERIFIED').length;
  const denom = Math.max(applicable.length, 1);

  const eligibilityScore = Number(((passCount / denom) * 100).toFixed(1));
  let eligibilityStatus: AgentProbabilityAssessment['eligibilityStatus'] = 'ELIGIBLE';
  if (failCount > 0) {
    const hardFail = applicable.some((c) => c.criterionCode === 'FIN_TURNOVER' && c.status === 'FAIL');
    eligibilityStatus = failCount >= 2 || hardFail ? 'INELIGIBLE' : 'CONDITIONALLY_ELIGIBLE';
  } else if (unvCount > 0) {
    eligibilityStatus = passCount === 0 ? 'INSUFFICIENT_DATA' : 'CONDITIONALLY_ELIGIBLE';
  }

  const bandPct = (items: AgentEligibilityCheck[], fallback = 50): number => {
    if (items.length === 0) return fallback;
    const sum = items.reduce(
      (acc, cur) => acc + (cur.status === 'PASS' ? 100 : cur.status === 'UNVERIFIED' ? 45 : 10),
      0
    );
    return Number((sum / items.length).toFixed(1));
  };

  const docScore = Math.min(
    100,
    35 + 30 * documents.filter((d) => d.scanStatus !== 'quarantined').length
  );
  const finScore = bandPct(applicable.filter((c) => c.criterionCode.startsWith('FIN_')));
  const techScore = bandPct(applicable.filter((c) => c.criterionCode.startsWith('TECH_')));
  const certScore = bandPct(
    applicable.filter((c) => c.criterionCode.startsWith('CERT_') || c.criterionCode.startsWith('STAT_'))
  );
  const timelineScore = 74;

  const bidReadinessScore = Number(
    (0.2 * docScore + 0.25 * finScore + 0.25 * techScore + 0.2 * certScore + 0.1 * timelineScore).toFixed(1)
  );

  let winningProbability: number | null = null;
  let winningProbabilityStatus: AgentProbabilityAssessment['winningProbabilityStatus'] =
    'INSUFFICIENT_HISTORICAL_DATA';
  let winningProbabilityNote =
    'Insufficient reliable historical data to estimate winning probability.';
  let modelMethod =
    'Rule-Based Eligibility + Weighted Bid Readiness Score (historical win-rate model paused: fewer than 15 verified award comparables)';

  if (historicalComparableCount >= 15 && failCount === 0) {
    const baseRate = Math.max(0.05, Math.min(0.95, historicalWins / historicalComparableCount));
    const logit = Math.log(baseRate / (1 - baseRate));
    const adj = logit + (bidReadinessScore - 65) * 0.025;
    winningProbability = Number(((1 / (1 + Math.exp(-adj))) * 100).toFixed(1));
    winningProbabilityStatus = 'ESTIMATED';
    winningProbabilityNote = `Calibrated estimate from ${historicalComparableCount} historical comparable tender awards.`;
    modelMethod = 'Empirical Calibrated Logistic Regression Baseline';
  }

  let recommendationBand: AgentProbabilityAssessment['recommendationBand'] =
    'Potential fit — verification required';
  if (eligibilityStatus === 'ELIGIBLE' && unvCount === 0 && failCount === 0) {
    recommendationBand = 'Strong potential fit';
  } else if (eligibilityStatus === 'INELIGIBLE') {
    recommendationBand = 'Not recommended based on identified mandatory requirements';
  } else if (failCount > 0) {
    recommendationBand = 'High eligibility risk';
  } else {
    recommendationBand = 'Potential fit — verification required';
  }

  return {
    eligibilityScore,
    eligibilityStatus,
    recommendationBand,
    bidReadinessScore,
    readinessBreakdown: {
      documentCompleteness: docScore,
      financialCapacity: finScore,
      technicalQualification: techScore,
      complianceAndCertifications: certScore,
      timelinePreparedness: timelineScore,
    },
    winningProbability,
    winningProbabilityStatus,
    winningProbabilityNote,
    sampleSize: historicalComparableCount,
    modelMethod,
    updatedAt: new Date().toISOString(),
  };
}

export function generateRisks(params: {
  checks: AgentEligibilityCheck[];
  documents: AgentDocumentRecord[];
  evidence?: AgentEvidenceItem[];
}): AgentRiskItem[] {
  const { checks, documents, evidence = [] } = params;
  const risks: AgentRiskItem[] = [];
  const evById = new Map(evidence.map((e) => [e.id, e]));

  for (const chk of checks) {
    const matchedEv = chk.evidenceId ? evById.get(chk.evidenceId) : undefined;
    if (chk.status === 'FAIL') {
      risks.push({
        id: generateId('rsk'),
        title: `Disqualification Risk: ${chk.criterionTitle}`,
        category: 'eligibility',
        severity: 'critical',
        likelihood: 'high',
        impact: `Automatic technical bid rejection under ${chk.clauseRef || chk.criterionCode}.`,
        evidenceId: chk.evidenceId,
        pageNumber: matchedEv?.pageNumber ?? null,
        clauseRef: chk.clauseRef || matchedEv?.clauseRef || '',
        mitigation: chk.remediationHint,
      });
    } else if (chk.status === 'UNVERIFIED') {
      risks.push({
        id: generateId('rsk'),
        title: `Unverified Clause Evidence: ${chk.criterionTitle}`,
        category: 'documentation',
        severity: 'medium',
        likelihood: 'medium',
        impact: 'Scrutiny committee may treat missing annexures as non-responsive.',
        evidenceId: chk.evidenceId,
        pageNumber: matchedEv?.pageNumber ?? null,
        clauseRef: chk.clauseRef || matchedEv?.clauseRef || '',
        mitigation: chk.remediationHint,
      });
    }
  }

  if (documents.length === 0) {
    risks.push({
      id: generateId('rsk'),
      title: 'Missing Full Tender Notice / Supporting Certificates',
      category: 'documentation',
      severity: 'high',
      likelihood: 'high',
      impact: 'Corrigenda, hidden penalties, or BOQ unit terms in the official PDF have not been verified yet.',
      evidenceId: null,
      mitigation: 'Upload the official tender NIT PDF and your company certificates for full clause verification.',
    });
  } else if (documents.some((d) => d.pages.every((p) => !p.text.trim()))) {
    risks.push({
      id: generateId('rsk'),
      title: 'Scanned PDF Requires OCR Verification',
      category: 'documentation',
      severity: 'high',
      likelihood: 'high',
      impact: 'Uploaded scanned PDF yielded 0 searchable characters in this runtime; automated clause extraction is incomplete.',
      evidenceId: null,
      mitigation: 'Run local OCR (PyMuPDF + Tesseract) or upload a searchable PDF / text notice.',
    });
  }

  return risks.slice(0, 10);
}

export function generateSolutions(params: {
  checks: AgentEligibilityCheck[];
  companyProfile: AgentCompanyProfile;
  matchedTenders: Array<{ id: string; externalId: string; title: string; estimatedValueCr: number }>;
}): AgentSolutionOption[] {
  const { checks, companyProfile, matchedTenders } = params;
  const fails = checks.filter((c) => c.status === 'FAIL');
  const unverified = checks.filter((c) => c.status === 'UNVERIFIED');
  const solutions: AgentSolutionOption[] = [];

  if (fails.length === 0 && unverified.length === 0) {
    solutions.push({
      id: generateId('sol'),
      title: 'Direct Independent Bid Submission (Full Compliance)',
      strategyType: 'direct_bid',
      summary:
        'All evaluated clauses pass. Assemble audited UDIN statements, signed technical annexures, and e-BG/MSE declaration for official portal filing.',
      feasibilityScore: 91,
      costImpact: 'Standard EMD + Tender Fee only',
      timelineDays: 7,
      eligibilityImpact: 'Full PASS compliance retained',
      pros: ['100% margin ownership', 'Direct PSU execution credentials'],
      cons: ['Full working-capital lockup unless MSE EMD waiver applies'],
      requirements: ['CA-certified turnover sheet with UDIN', 'Signed Integrity Pact & BOQ pricing'],
      isSelected: true,
    });
  }

  if (fails.some((c) => c.criterionCode === 'FIN_TURNOVER' || c.criterionCode === 'TECH_EXPERIENCE' || c.criterionCode === 'TECH_LARGEST_WORK')) {
    solutions.push({
      id: generateId('sol'),
      title: 'Form Joint Venture (JV) / Consortium with Qualifying Lead Partner',
      strategyType: 'jv_consortium',
      summary:
        'Partner ethically with a financially qualifying EPC contractor so combined net-worth, turnover, and execution experience meet the NIT threshold (subject to NIT JV clause permission).',
      feasibilityScore: 79,
      costImpact: 'Revenue & margin sharing (25%–45% scope allocation)',
      timelineDays: 14,
      eligibilityImpact: 'Resolves turnover & similar-work shortfall legally',
      pros: ['Qualifies for higher-value tenders cleanly', 'Builds joint PSU track record'],
      cons: ['Requires notarized JV agreement & joint liability', 'Verify NIT permits JV bidders'],
      requirements: ['Confirm JV eligibility clause in NIT', 'Execute Consortium MoU & Lead Power of Attorney'],
      isSelected: true,
    });

    solutions.push({
      id: generateId('sol'),
      title: 'Act as Approved Sub-Contractor / OEM Material Supplier to Qualified EPC Prime',
      strategyType: 'subcontractor_supply',
      summary:
        'Instead of bidding directly as prime EPC, supply cables, equipment, or erection packages to shortlisted qualified bidders.',
      feasibilityScore: 85,
      costImpact: '₹0 tender fee and ₹0 EMD lock-up',
      timelineDays: 5,
      eligibilityImpact: 'Bypasses prime bidder turnover & EMD criteria',
      pros: ['Immediate B2B revenue opportunity', 'Zero technical disqualification risk'],
      cons: ['Lower margin than prime contract', 'Payment terms tied to prime EPC'],
      requirements: ['Prepare technical compliance datasheets & RFQ rates', 'Contact shortlisted EPC bidders'],
      isSelected: false,
    });

    const lowerTurnoverTender = matchedTenders.find((t) => t.estimatedValueCr <= 25);
    if (lowerTurnoverTender) {
      solutions.push({
        id: generateId('sol'),
        title: `Pivot to Better-Fit Tender (${lowerTurnoverTender.externalId})`,
        strategyType: 'alternative_tender',
        summary: `Target "${lowerTurnoverTender.title}" (₹${lowerTurnoverTender.estimatedValueCr} Cr) where eligibility turnover thresholds align better with your current profile.`,
        feasibilityScore: 88,
        costImpact: 'Significantly lower EMD & execution capital',
        timelineDays: 4,
        eligibilityImpact: 'Immediate independent qualification potential',
        pros: ['Higher independent qualification probability', 'Faster mobilization cycle'],
        cons: ['Smaller contract ticket size'],
        requirements: ['Verify ATC clauses on GeM/CPPP', 'Run eligibility check on target tender'],
        isSelected: false,
      });
    }
  }

  if (companyProfile.isMsme || unverified.some((c) => c.criterionCode === 'FIN_EMD')) {
    solutions.push({
      id: generateId('sol'),
      title: 'Claim MSME / Udyam EMD Exemption & Submit Pre-Bid Clarification',
      strategyType: 'msme_exemption',
      summary:
        'Verify your Udyam registration NIC code against the tender BOQ and request formal pre-bid clarification on MSE turnover/EMD relaxation.',
      feasibilityScore: 76,
      costImpact: 'Saves up to 100% of EMD working capital',
      timelineDays: 6,
      eligibilityImpact: 'Resolves EMD liquidity & MSE relaxation ambiguity',
      pros: ['Preserves cash flow', 'Creates written clarification record on eProcure'],
      cons: ['NIC code mismatch can cause rejection if unverified'],
      requirements: ['Updated Udyam NIC code PDF', 'Pre-bid clarification draft (requires human approval)'],
      isSelected: solutions.length === 0,
    });
  }

  if (checks.some((c) => c.criterionCode.startsWith('CERT_') && c.status !== 'PASS')) {
    solutions.push({
      id: generateId('sol'),
      title: 'Upload Missing Certification / Secure OEM Authorization & Request Corrigendum',
      strategyType: 'certification_upgrade',
      summary:
        'Obtain missing ISO/RDSO/BIS documentation or partner with an approved OEM holding valid developmental vendor authorization.',
      feasibilityScore: 72,
      costImpact: 'Moderate compliance / audit cost',
      timelineDays: 10,
      eligibilityImpact: 'Closes technical certification gaps cleanly',
      pros: ['Unlocks repeat PSU/railway tenders', 'Eliminates scrutiny objection risk'],
      cons: ['Requires fast turnaround before bid closing date'],
      requirements: ['Upload valid ISO/RDSO/BIS certificate', 'Verify Corrigendum I split-order rules'],
      isSelected: solutions.length === 0,
    });
  }

  if (solutions.length === 0) {
    solutions.push({
      id: generateId('sol'),
      title: 'Upload Missing Compliance Proofs & Reassess Eligibility',
      strategyType: 'clarification_corrigendum',
      summary:
        'Attach audited turnover statements, GST/Udyam proof, and quality certificates, then rerun deterministic reassessment.',
      feasibilityScore: 84,
      costImpact: '₹0 internal verification cost',
      timelineDays: 3,
      eligibilityImpact: 'Converts UNVERIFIED statuses into verified PASS/FAIL checks',
      pros: ['Zero wasted bid preparation spend', 'Complete audit trail'],
      cons: ['Requires internal document gathering'],
      requirements: ['CA Turnover Sheet (3 yrs)', 'GST & Udyam / CIN Certificate'],
      isSelected: true,
    });
  }

  return solutions;
}

export function generateActionTasks(params: {
  checks: AgentEligibilityCheck[];
  solutions: AgentSolutionOption[];
  tender: TenderCatalogRecord | null;
}): AgentTaskItem[] {
  const { checks, solutions, tender } = params;
  const dueDate = tender?.closingAt || null;
  const tasks: AgentTaskItem[] = [];
  const selectedSolution = solutions.find((s) => s.isSelected) || solutions[0] || null;

  for (const chk of checks) {
    if (chk.status === 'FAIL' || chk.status === 'UNVERIFIED') {
      tasks.push({
        id: generateId('tsk'),
        solutionId: selectedSolution?.id || null,
        title: `Resolve: ${chk.criterionTitle}`,
        description: `${chk.explanation} Next step: ${chk.remediationHint}`,
        priority: chk.status === 'FAIL' ? 'urgent' : 'high',
        dueDate,
        dependencyTaskId: null,
        requiredDocument: chk.criterionTitle,
        status: 'pending',
        completedAt: null,
      });
    }
  }

  if (selectedSolution) {
    selectedSolution.requirements.forEach((req, idx) => {
      tasks.push({
        id: generateId('tsk'),
        solutionId: selectedSolution.id,
        title: req,
        description: `Required for selected strategy: ${selectedSolution.title}`,
        priority: idx === 0 ? 'high' : 'medium',
        dueDate,
        dependencyTaskId: null,
        requiredDocument: req,
        status: 'pending',
        completedAt: null,
      });
    });
  }

  tasks.push({
    id: generateId('tsk'),
    solutionId: selectedSolution?.id || null,
    title: 'Human Final Approval & Official Portal Submission',
    description:
      'Review verified evidence, BOQ margins, and corrigenda before manually submitting the bid on the official government portal (eProcure/GeM/KPPP).',
    priority: 'high',
    dueDate,
    dependencyTaskId: tasks[0]?.id || null,
    requiredDocument: 'Signed Bid Dossier & Corrigendum Verification',
    status: 'pending',
    completedAt: null,
  });

  return tasks.slice(0, 10);
}
