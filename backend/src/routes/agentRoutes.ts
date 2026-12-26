import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { z } from 'zod';
import { getDb, getUploadBaseDir, writeAuthAudit } from '../config/database.ts';
import { requireAuth, requireCsrfOrigin, type AuthedRequest } from '../middleware/authMiddleware.ts';
import {
  checkRateLimit,
  generateId,
  generateOpaqueToken,
  safeResolveInside,
  sha256Hex,
  validateAndScanDocument,
} from '../services/securityService.ts';
import { getClientIp, safeJsonParse } from '../services/sessionService.ts';
import { parseUploadedDocumentBuffer } from '../../../ai-engine/agent/documentParser.ts';
import {
  continueInvestigationChat,
  deleteInvestigationForUser,
  getInvestigationReport,
  getPublicSharedConversation,
  listInvestigationsForUser,
  reassessInvestigation,
  runSupervisorPipeline,
  startInvestigation,
  subscribeThreadEvents,
} from '../../../ai-engine/agent/supervisorGraph.ts';
import { analyzeNaturalQuery } from '../../../ai-engine/agent/nlpHinglish.ts';
import {
  computeProbabilityAssessment,
  evaluateEligibilityRules,
  retrieveCitedEvidence,
} from '../../../ai-engine/agent/domainEngines.ts';
import {
  INSUFFICIENT_WIN_PROBABILITY_DISCLOSURE,
  streamBidMitraResponse,
  ZERO_DOCS_DISCLOSURE,
} from '../../../ai-engine/llm/geminiClient.ts';
import { resolveAiProviderStatus } from '../../../ai-engine/llm/providerConfig.ts';
import { AGENT_TENDER_CATALOG } from '../../../shared/data/tenderCatalog.ts';
import {
  calculateEmdAndFinancials,
  compareCatalogTenders,
  queryHistoricalWinners,
} from '../../../shared/data/platformIntel.ts';
import type { AgentCompanyProfile, AgentDocumentRecord } from '../../../shared/types/agent.ts';

const agentModeSchema = z.enum(['quick', 'research', 'analysis', 'agent']).optional();

const companyProfileSchema = z
  .object({
    companyId: z.string().max(80).optional(),
    legalName: z.string().max(180).optional(),
    businessType: z.string().max(180).optional(),
    state: z.string().max(80).optional(),
    turnoverCr: z.number().min(0).max(1_000_000).nullable().optional(),
    yearsExperience: z.number().min(0).max(200).nullable().optional(),
    certifications: z.array(z.string().max(100)).max(30).optional(),
    serviceCategories: z.array(z.string().max(100)).max(30).optional(),
    gstRegistered: z.boolean().nullable().optional(),
    cinOrMsme: z.string().max(80).optional(),
    pastSimilarWorksCount: z.number().int().min(0).max(1000).nullable().optional(),
    largestCompletedWorkCr: z.number().min(0).max(1_000_000).nullable().optional(),
    availableEmdLakhs: z.number().min(0).max(1_000_000).nullable().optional(),
    isMsme: z.boolean().nullable().optional(),
  })
  .optional();

const startSchema = z.object({
  problem_statement: z.string().trim().min(3).max(4000),
  tender_id: z.string().max(100).nullable().optional(),
  company_id: z.string().max(100).optional(),
  company_profile: companyProfileSchema,
  agent_mode: agentModeSchema,
});

const chatSchema = z.object({
  thread_id: z.string().trim().min(3).max(120),
  message: z.string().trim().min(1).max(4000),
  company_profile: companyProfileSchema,
  agent_mode: agentModeSchema,
});

const uploadSchema = z.object({
  thread_id: z.string().trim().min(3).max(120),
  fileName: z.string().trim().min(1).max(180),
  fileBase64: z.string().min(4),
  reassess: z.boolean().optional(),
});

const updateThreadSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  pinned: z.boolean().optional(),
  archived: z.boolean().optional(),
});

const feedbackSchema = z.object({
  rating: z.enum(['helpful', 'not_helpful']),
  comment: z.string().max(500).optional(),
});

const shareCreateSchema = z.object({
  expiresInHours: z.number().int().min(1).max(24 * 365).nullable().optional(),
  includeDocuments: z.boolean().optional(),
});

export function mountAgentRoutes(app: express.Express) {
  app.post('/api/agent/start', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const rl = checkRateLimit(`agent:${req.authUser!.id}`, 30, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Agent request rate limit reached. Please wait a moment.' });
      return;
    }

    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid investigation request.' });
      return;
    }

    try {
      const report = await startInvestigation({
        userId: req.authUser!.id,
        companyId: parsed.data.company_id || parsed.data.company_profile?.companyId,
        problemStatement: parsed.data.problem_statement,
        tenderId: parsed.data.tender_id ?? null,
        companyProfile: parsed.data.company_profile ?? null,
        agentMode: parsed.data.agent_mode,
      });

      writeAuthAudit({
        actorUserId: req.authUser!.id,
        action: 'AGENT_INVESTIGATION_STARTED',
        metadata: { threadId: report.investigation.threadId, intent: report.investigation.intent },
        ipAddress: getClientIp(req),
      });

      res.status(201).json({ report });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start investigation.' });
    }
  });

  app.post('/api/agent/chat', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const rl = checkRateLimit(`agent:${req.authUser!.id}`, 45, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Agent chat rate limit reached. Please wait a moment.' });
      return;
    }

    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat message payload.' });
      return;
    }

    try {
      const report = await continueInvestigationChat({
        threadId: parsed.data.thread_id,
        userId: req.authUser!.id,
        message: parsed.data.message,
        companyProfileUpdate: parsed.data.company_profile ?? null,
        agentMode: parsed.data.agent_mode,
      });
      if (!report) {
        res.status(404).json({ error: 'Investigation thread not found or access denied.' });
        return;
      }
      res.json({ report });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Agent chat failed.' });
    }
  });

  app.get('/api/agent/provider-status', async (req, res) => {
    try {
      const fresh = req.query['fresh'] === '1' || req.query['fresh'] === 'true';
      const status = await resolveAiProviderStatus({ fresh });
      res.json({ provider: status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to determine AI provider status.',
      });
    }
  });

  // Provider-aware SSE Streaming endpoint for BidMitra · NEXUS AI Copilot
  app.post('/api/agent/bidmitra/stream', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const rl = checkRateLimit(`bidmitra:${req.authUser!.id}`, 60, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'BidMitra rate limit reached. Please wait a moment.' });
      return;
    }

    const bodySchema = z.object({
      thread_id: z.string().trim().min(3).max(120).nullable().optional(),
      message: z.string().trim().min(1).max(4000),
      tender_id: z.string().max(100).nullable().optional(),
      company_profile: companyProfileSchema,
      agent_mode: agentModeSchema,
      regenerate: z.boolean().optional(),
    });

    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat request.' });
      return;
    }

    const userId = req.authUser!.id;
    const db = getDb();
    const messageText = parsed.data.message;
    const mode = parsed.data.agent_mode || 'agent';
    const nlp = analyzeNaturalQuery(messageText);
    const now = new Date().toISOString();

    let threadId = parsed.data.thread_id || null;
    let tenderId = parsed.data.tender_id || null;
    let existingProfile: Record<string, any> = parsed.data.company_profile || {};

    if (threadId) {
      const inv = db
        .prepare(`SELECT * FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
        .get(threadId, userId) as Record<string, any> | undefined;
      if (!inv) {
        res.status(404).json({ error: 'Conversation not found or access denied.' });
        return;
      }
      if (!tenderId && inv.tender_id) tenderId = String(inv.tender_id);
      const savedProf = safeJsonParse<Record<string, any>>(inv.company_profile_json, {});
      existingProfile = { ...savedProf, ...(parsed.data.company_profile || {}) };
    } else {
      threadId = generateId('thr');
      const title = messageText.length > 72 ? `${messageText.slice(0, 69)}...` : messageText;
      db.prepare(
        `INSERT INTO agent_investigations
         (thread_id, user_id, company_id, title, problem_statement, language, domain, intent, agent_mode, pinned, archived, share_status, tender_id, tender_external_id, status, active_step, confidence, pending_clarification_json, company_profile_json, report_summary_json, approval_request_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'government_tenders', ?, ?, 0, 0, 'private', ?, NULL, 'active', 'thinking', 0.0, NULL, ?, '{}', NULL, ?, ?)`
      ).run(
        threadId,
        userId,
        existingProfile.companyId || 'cmp_primary',
        title,
        messageText,
        nlp.language,
        nlp.intent,
        mode,
        tenderId,
        JSON.stringify(existingProfile),
        now,
        now
      );
    }

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    const userMsgId = generateId('msg');
    if (!parsed.data.regenerate) {
      db.prepare(
        `INSERT INTO agent_messages
         (id, thread_id, user_id, role, content, language, agent_mode, execution_status, step_events_json, citations_json, follow_up_prompts_json, created_at)
         VALUES (?, ?, ?, 'user', ?, ?, ?, 'completed', '[]', '[]', '[]', ?)`
      ).run(userMsgId, threadId, userId, messageText, nlp.language, mode, now);
    }

    sendEvent('thread', { threadId, userMessageId: userMsgId });

    try {
      const providerStatus = await resolveAiProviderStatus();

      // Strictly enforce Gemini billing lock & key check BEFORE any network request
      if (providerStatus.configuredProvider === 'gemini' && providerStatus.activeMode === 'gemini-blocked') {
        sendEvent('error', { error: providerStatus.message, threadId, providerStatus });
        res.end();
        return;
      }

      // If AI_PROVIDER=ollama or local, NEVER call Gemini or emit Gemini auth errors.
      if (providerStatus.configuredProvider !== 'gemini') {
        const localStatusLabel =
          providerStatus.activeMode === 'ollama'
            ? `Running via Ollama (${providerStatus.model})…`
            : 'Running local fallback engine…';
        sendEvent('status', { label: localStatusLabel });

        const localProfile: AgentCompanyProfile = {
          companyId: existingProfile.companyId || 'cmp_primary',
          legalName: existingProfile.legalName || '',
          businessType: existingProfile.businessType || '',
          state: existingProfile.state || '',
          turnoverCr: existingProfile.turnoverCr ?? null,
          yearsExperience: existingProfile.yearsExperience ?? null,
          certifications: Array.isArray(existingProfile.certifications) ? existingProfile.certifications : [],
          serviceCategories: Array.isArray(existingProfile.serviceCategories) ? existingProfile.serviceCategories : [],
          gstRegistered: existingProfile.gstRegistered ?? null,
          cinOrMsme: existingProfile.cinOrMsme || '',
          pastSimilarWorksCount: existingProfile.pastSimilarWorksCount ?? null,
          largestCompletedWorkCr: existingProfile.largestCompletedWorkCr ?? null,
          availableEmdLakhs: existingProfile.availableEmdLakhs ?? null,
          isMsme: existingProfile.isMsme ?? null,
        };

        const fullReport = await runSupervisorPipeline({
          threadId,
          userId,
          companyId: localProfile.companyId || 'cmp_primary',
          userMessage: messageText,
          tenderId,
          profile: localProfile,
          agentMode: mode,
          isReassessment: nlp.intent === 'reassessment',
        });

        const latestAssistant = [...fullReport.messages].reverse().find((m) => m.role === 'assistant');
        const replyText = latestAssistant?.content || fullReport.executiveSummary || '';
        const providerNote =
          providerStatus.statusCode === 'ollama_unavailable_fallback'
            ? `\n\n> **Provider:** Ollama server unavailable — generated via local fallback engine (no paid cloud AI called).`
            : '';
        const streamedReply = `${replyText}${providerNote}`.trim();

        if (streamedReply) {
          sendEvent('delta', { text: streamedReply });
        }

        const sources = (fullReport.evidence || [])
          .filter((ev) => ev.sourceUrl)
          .map((ev) => ({ url: ev.sourceUrl!, title: ev.documentTitle || ev.sourceName || ev.sourceUrl! }));

        sendEvent('done', {
          report: fullReport,
          model: providerStatus.model,
          sources,
          incomplete: false,
          executionStatus: 'completed',
          providerStatus,
        });
        res.end();
        return;
      }

      // Load prior messages for context
      const priorRows = db
        .prepare(
          `SELECT role, content FROM agent_messages WHERE thread_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 8`
        )
        .all(threadId, userId) as Array<{ role: 'user' | 'assistant'; content: string }>;
      const history = priorRows.reverse().slice(0, -1);

      // Build reference context strictly from real catalog tender & uploaded documents
      const contextParts: string[] = [];

      if (existingProfile && Object.keys(existingProfile).length > 0) {
        contextParts.push(`Company Profile: ${JSON.stringify(existingProfile)}`);
      }

      const selectedTender = tenderId
        ? AGENT_TENDER_CATALOG.find((t) => t.id === tenderId || t.externalId === tenderId) || null
        : AGENT_TENDER_CATALOG.find(
            (t) =>
              messageText.toLowerCase().includes(t.externalId.toLowerCase()) ||
              messageText.toLowerCase().includes(t.id.toLowerCase())
          ) || null;

      // Include uploaded document pages with exact document name & page number citations
      const docRows = db
        .prepare(`SELECT * FROM agent_documents WHERE thread_id = ? AND user_id = ? ORDER BY uploaded_at DESC LIMIT 3`)
        .all(threadId, userId) as Array<Record<string, any>>;

      const parsedDocs: AgentDocumentRecord[] = docRows.map((r) => ({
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

      const normalizedProfile: AgentCompanyProfile = {
        companyId: existingProfile.companyId || 'cmp_primary',
        legalName: existingProfile.legalName || '',
        businessType: existingProfile.businessType || '',
        state: existingProfile.state || '',
        turnoverCr: existingProfile.turnoverCr ?? null,
        yearsExperience: existingProfile.yearsExperience ?? null,
        certifications: Array.isArray(existingProfile.certifications) ? existingProfile.certifications : [],
        serviceCategories: Array.isArray(existingProfile.serviceCategories) ? existingProfile.serviceCategories : [],
        gstRegistered: existingProfile.gstRegistered ?? null,
        cinOrMsme: existingProfile.cinOrMsme || '',
        pastSimilarWorksCount: existingProfile.pastSimilarWorksCount ?? null,
        largestCompletedWorkCr: existingProfile.largestCompletedWorkCr ?? null,
        availableEmdLakhs: existingProfile.availableEmdLakhs ?? null,
        isMsme: existingProfile.isMsme ?? null,
      };

      contextParts.push(`Company Profile: ${JSON.stringify(normalizedProfile)}`);
      contextParts.push(
        parsedDocs.length === 0
          ? `Documents Analyzed: 0 (${ZERO_DOCS_DISCLOSURE})`
          : `Documents Analyzed: ${parsedDocs.length} (${parsedDocs.map((d) => `${d.fileName} · ${d.pageCount} pages`).join(', ')})`
      );

      if (selectedTender) {
        const textDocs = parsedDocs.filter((d) => !d.isImage);
        const evItems = retrieveCitedEvidence({
          threadId,
          query: messageText,
          documents: textDocs,
          tender: selectedTender,
        });
        const checks = evaluateEligibilityRules({
          companyProfile: normalizedProfile,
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

        contextParts.push(
          `Selected Tender Record:\n` +
            `Title: ${selectedTender.title}\n` +
            `ID: ${selectedTender.externalId}\n` +
            `Authority: ${selectedTender.authority}\n` +
            `State: ${selectedTender.state}\n` +
            `Category: ${selectedTender.category}\n` +
            `Estimated Value: ₹${selectedTender.estimatedValueCr} Crore\n` +
            `EMD: ₹${selectedTender.emdLakhs} Lakhs\n` +
            `Tender Fee: ₹${selectedTender.tenderFeeInr}\n` +
            `Closing Date: ${selectedTender.closingAt}\n` +
            `Source Document: ${selectedTender.sourceDocumentTitle}\n` +
            `Portal: ${selectedTender.portalName}\n` +
            `Official Portal URL: ${selectedTender.officialUrl}\n` +
            `Summary: ${selectedTender.summary}\n` +
            `Clauses: ${JSON.stringify(selectedTender.clauses || [])}\n` +
            `Deterministic Eligibility Pre-Check: ${JSON.stringify(checks.map((c) => ({ criterion: c.criterionTitle, required: c.requiredValue, company: c.companyValue, status: c.status, clause: c.clauseRef })))}\n` +
            `Bid Readiness Score: ${prob.bidReadinessScore}/100 (Overall: ${prob.eligibilityStatus})\n` +
            `Historical Win Data: ${INSUFFICIENT_WIN_PROBABILITY_DISCLOSURE}`
        );
      } else if (/\b(compare|list|open tenders?|government tenders?|it tenders?|opportunities)\b/i.test(messageText)) {
        const cmp = compareCatalogTenders(messageText);
        const briefCatalog = (cmp.length > 0 ? cmp : AGENT_TENDER_CATALOG.slice(0, 6)).map((t) => ({
          id: t.externalId,
          title: t.title,
          authority: t.authority,
          state: t.state,
          category: t.category,
          valueCr: t.estimatedValueCr,
          emdLakhs: t.emdLakhs,
          closingAt: t.closingAt,
          officialUrl: t.officialUrl,
        }));
        contextParts.push(`Platform Catalog Tenders (for reference/comparison):\n${JSON.stringify(briefCatalog)}`);
      }

      if (/\b(winner|winners|competitor|competition|won|awarded|history|historical|win prob)\b/i.test(messageText)) {
        const winners = queryHistoricalWinners(messageText);
        contextParts.push(
          `Verified Historical Award Lookup:\nConfirmed: ${JSON.stringify(winners.confirmed)}\nUnconfirmed/Candidate: ${JSON.stringify(winners.unconfirmed)}\nCoverage Note: ${winners.coverageNote}\nWin Probability Rule: If comparable verified sample size is <5, state "${INSUFFICIENT_WIN_PROBABILITY_DISCLOSURE}"`
        );
      }

      if (/\b(emd|earnest money|pbg|performance security|working capital|calculate)\b/i.test(messageText)) {
        const croreMatch = messageText.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/i);
        const pctMatch = messageText.match(/(\d+(?:\.\d+)?)\s*%\s*emd|emd\s*(?:of|at|@)?\s*(\d+(?:\.\d+)?)\s*%/i);
        const tvCr = croreMatch ? Number(croreMatch[1]) : selectedTender?.estimatedValueCr || 10;
        const emdPct = pctMatch ? Number(pctMatch[1] || pctMatch[2]) : 2;
        const calc = calculateEmdAndFinancials({
          tenderValueCr: tvCr,
          emdPct,
          pbgPct: 5,
          tenderFeeInr: selectedTender?.tenderFeeInr || 10000,
          workingCapitalBufferPct: 15,
          msmeExemptEmd: Boolean(normalizedProfile.isMsme),
        });
        contextParts.push(`Deterministic EMD/Financial Calculation (₹${tvCr} Cr @ ${emdPct}%): ${JSON.stringify(calc)}`);
      }

      for (const doc of parsedDocs) {
        const excerpt = doc.pages
          .slice(0, 12)
          .map((p) => `[Document: ${doc.fileName}, Page ${p.pageNumber}]\n${String(p.text || '').slice(0, 1600)}`)
          .join('\n\n');
        if (excerpt) {
          contextParts.push(excerpt);
        }
      }

      const initialStatus =
        docRows.length > 0
          ? 'Reading tender…'
          : /\b(find|search|latest|winner|award|open tender|current|recent)\b/i.test(messageText) || mode === 'research'
          ? 'Searching…'
          : 'Thinking…';

      sendEvent('status', { label: initialStatus });

      let streamedTextSoFar = '';
      const result = await streamBidMitraResponse({
        prompt: messageText,
        contextText: contextParts.join('\n\n'),
        history,
        agentMode: mode,
        onStatus: (label) => sendEvent('status', { label }),
        onDelta: (delta) => {
          streamedTextSoFar += delta;
          sendEvent('delta', { text: delta });
        },
        onReset: () => {
          streamedTextSoFar = '';
          sendEvent('reset', {});
        },
        signal: abortController.signal,
      });

      const doneAt = new Date().toISOString();
      const wasAborted = abortController.signal.aborted;
      const persistedText = (result.text || streamedTextSoFar).trim();

      if (wasAborted && !persistedText) {
        if (!res.writableEnded) res.end();
        return;
      }

      const executionStatus: 'completed' | 'partial' | 'interrupted' = wasAborted
        ? 'interrupted'
        : result.incomplete
        ? 'partial'
        : 'completed';

      const citations = result.sources.map((s, idx) => ({
        evidenceId: `web-${idx}`,
        label: s.title || s.url,
        url: s.url,
        quote: s.url,
        verificationStatus: 'VERIFIED',
      }));

      // Save assistant message and update investigation row
      const assistantMsgId = generateId('msg');
      db.prepare(
        `INSERT INTO agent_messages
         (id, thread_id, user_id, role, content, language, agent_mode, execution_status, step_events_json, citations_json, follow_up_prompts_json, created_at)
         VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?, ?, ?, '[]', ?)`
      ).run(
        assistantMsgId,
        threadId,
        userId,
        persistedText,
        nlp.language,
        mode,
        executionStatus,
        JSON.stringify([
          {
            nodeName: 'bidmitra_gemini',
            status: executionStatus === 'completed' ? 'completed' : 'failed',
            message:
              executionStatus === 'completed'
                ? `Answered via ${result.model}`
                : result.incompleteReason || `Response ${executionStatus} (${result.model})`,
          },
        ]),
        JSON.stringify(citations),
        doneAt
      );

      db.prepare(
        `UPDATE agent_investigations
         SET status = ?,
             active_step = ?,
             tender_external_id = COALESCE(?, tender_external_id),
             updated_at = ?
         WHERE thread_id = ? AND user_id = ?`
      ).run(
        executionStatus === 'completed' ? 'completed' : 'active',
        executionStatus === 'completed' ? 'completed' : executionStatus,
        selectedTender?.externalId || null,
        doneAt,
        threadId,
        userId
      );

      // Persist source links in agent_evidence table so Evidence Viewer works too
      for (const s of result.sources.slice(0, 8)) {
        db.prepare(
          `INSERT INTO agent_evidence
           (id, thread_id, user_id, document_id, source_name, source_url, document_title, page_number, clause_ref, quote_text, highlighted_span, verification_status, confidence, metadata_json, created_at)
           VALUES (?, ?, ?, NULL, 'Google Search Grounding', ?, ?, NULL, 'Web Source', ?, NULL, 'VERIFIED', 0.9, '{}', ?)`
        ).run(generateId('ev'), threadId, userId, s.url, s.title || s.url, s.url, doneAt);
      }

      const fullReport = getInvestigationReport(threadId, userId);
      sendEvent('done', {
        report: fullReport,
        model: result.model,
        sources: result.sources,
        incomplete: executionStatus !== 'completed',
        incompleteReason: result.incompleteReason,
        executionStatus,
        providerStatus,
      });
      res.end();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'BidMitra failed to generate a response.';
      sendEvent('error', { error: errorMsg, threadId });
      res.end();
    }
  });

  app.get('/api/agent/stream/:threadId', requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const userId = req.authUser!.id;
    const db = getDb();

    const ownerRow = db
      .prepare(`SELECT thread_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(threadId, userId);

    if (!ownerRow) {
      res.status(404).json({ error: 'Investigation thread not found or access denied.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const recentEvents = db
      .prepare(
        `SELECT * FROM agent_events WHERE thread_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 20`
      )
      .all(threadId, userId) as Array<Record<string, any>>;

    recentEvents.reverse().forEach((ev) => {
      const payload = {
        id: ev.id,
        threadId: ev.thread_id,
        nodeName: ev.node_name,
        status: ev.status,
        message: ev.message,
        payload: safeJsonParse(ev.payload_json, {}),
        createdAt: ev.created_at,
      };
      res.write(`event: workflow\ndata: ${JSON.stringify(payload)}\n\n`);
    });

    const unsub = subscribeThreadEvents(threadId, userId, (ev) => {
      res.write(`event: workflow\ndata: ${JSON.stringify(ev)}\n\n`);
    });

    const heartbeat = setInterval(() => {
      res.write(`: heartbeat\n\n`);
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsub();
    });
  });

  app.get('/api/agent/report/:threadId', requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const report = getInvestigationReport(threadId, req.authUser!.id);
    if (!report) {
      res.status(404).json({ error: 'Investigation thread not found or access denied.' });
      return;
    }
    res.json({ report });
  });

  app.post('/api/agent/upload', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const rl = checkRateLimit(`agent_upload:${req.authUser!.id}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Upload rate limit reached. Please try again shortly.' });
      return;
    }

    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Provide thread_id, fileName, and fileBase64.' });
      return;
    }

    const db = getDb();
    const inv = db
      .prepare(`SELECT thread_id, company_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(parsed.data.thread_id, req.authUser!.id) as { thread_id: string; company_id: string } | undefined;

    if (!inv) {
      res.status(404).json({ error: 'Investigation thread not found or access denied.' });
      return;
    }

    const cleanName = path.basename(parsed.data.fileName).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
    const cleanB64 = parsed.data.fileBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');

    const scan = validateAndScanDocument(cleanName, buffer);
    if (!scan.allowed) {
      writeAuthAudit({
        actorUserId: req.authUser!.id,
        action: 'AGENT_DOCUMENT_BLOCKED',
        metadata: { fileName: cleanName, reason: scan.scanDetail, threadId: inv.thread_id },
        ipAddress: getClientIp(req),
      });
      res.status(400).json({ error: scan.scanDetail, scanStatus: scan.scanStatus });
      return;
    }

    const agentDocsDir = path.join(getUploadBaseDir(), 'agent_documents');
    const docId = generateId('adoc');
    const storedName = `${docId}${scan.detectedExt}`;
    const dest = safeResolveInside(agentDocsDir, storedName);
    fs.writeFileSync(dest, buffer);

    const parsedDoc = parseUploadedDocumentBuffer(cleanName, buffer);
    const hash = sha256Hex(buffer);
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO agent_documents
       (id, thread_id, user_id, company_id, file_name, stored_name, mime_type, size_bytes, sha256_hash, extraction_method, ocr_used, page_count, pages_json, scan_status, scan_detail, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      docId,
      inv.thread_id,
      req.authUser!.id,
      inv.company_id,
      cleanName,
      storedName,
      scan.detectedMime,
      buffer.length,
      hash,
      parsedDoc.extractionMethod,
      parsedDoc.ocrUsed ? 1 : 0,
      parsedDoc.pageCount,
      JSON.stringify(parsedDoc.pages),
      scan.scanStatus,
      scan.scanDetail,
      now
    );

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'AGENT_DOCUMENT_UPLOADED',
      metadata: { threadId: inv.thread_id, docId, fileName: cleanName, pageCount: parsedDoc.pageCount },
      ipAddress: getClientIp(req),
    });

    const report =
      parsed.data.reassess !== false
        ? await reassessInvestigation({ threadId: inv.thread_id, userId: req.authUser!.id })
        : getInvestigationReport(inv.thread_id, req.authUser!.id);

    res.status(201).json({
      document: {
        id: docId,
        fileName: cleanName,
        pageCount: parsedDoc.pageCount,
        extractionMethod: parsedDoc.extractionMethod,
        ocrUsed: parsedDoc.ocrUsed,
        warning: parsedDoc.warning,
        scanStatus: scan.scanStatus,
      },
      report,
    });
  });

  app.get('/api/agent/evidence/:evidenceId', requireAuth, (req: AuthedRequest, res) => {
    const evidenceId = String(req.params['evidenceId'] || '');
    const db = getDb();
    const row = db
      .prepare(`SELECT * FROM agent_evidence WHERE id = ? AND user_id = ?`)
      .get(evidenceId, req.authUser!.id) as Record<string, any> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Evidence record not found or access denied.' });
      return;
    }

    let document: Record<string, unknown> | null = null;
    if (row.document_id) {
      const docRow = db
        .prepare(`SELECT * FROM agent_documents WHERE id = ? AND user_id = ?`)
        .get(row.document_id, req.authUser!.id) as Record<string, any> | undefined;
      if (docRow) {
        document = {
          id: docRow.id,
          fileName: docRow.file_name,
          pageCount: Number(docRow.page_count),
          extractionMethod: docRow.extraction_method,
          ocrUsed: Boolean(docRow.ocr_used),
          pages: safeJsonParse(docRow.pages_json, []),
          uploadedAt: docRow.uploaded_at,
        };
      }
    }

    res.json({
      evidence: {
        id: row.id,
        threadId: row.thread_id,
        documentId: row.document_id,
        sourceName: row.source_name,
        sourceUrl: row.source_url,
        documentTitle: row.document_title,
        pageNumber: row.page_number !== null ? Number(row.page_number) : null,
        clauseRef: row.clause_ref,
        quoteText: row.quote_text,
        highlightedSpan: row.highlighted_span,
        verificationStatus: row.verification_status,
        confidence: Number(row.confidence),
        metadata: safeJsonParse(row.metadata_json, {}),
        createdAt: row.created_at,
      },
      document,
    });
  });

  app.post('/api/agent/reassess/:threadId', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const parsedProfile = companyProfileSchema.safeParse(req.body?.company_profile);
    if (!parsedProfile.success) {
      res.status(400).json({ error: 'Invalid company profile update.' });
      return;
    }

    try {
      const report = await reassessInvestigation({
        threadId,
        userId: req.authUser!.id,
        companyProfileUpdate: parsedProfile.data ?? null,
        agentMode:
          req.body?.agent_mode === 'quick' ||
          req.body?.agent_mode === 'research' ||
          req.body?.agent_mode === 'analysis' ||
          req.body?.agent_mode === 'agent'
            ? req.body.agent_mode
            : undefined,
      });
      if (!report) {
        res.status(404).json({ error: 'Investigation thread not found or access denied.' });
        return;
      }
      res.json({ report });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Reassessment failed.' });
    }
  });

  app.post('/api/agent/tasks/:taskId/complete', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const taskId = String(req.params['taskId'] || '');
    const db = getDb();
    const row = db
      .prepare(`SELECT id, thread_id, status FROM agent_tasks WHERE id = ? AND user_id = ?`)
      .get(taskId, req.authUser!.id) as { id: string; thread_id: string; status: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Task not found or access denied.' });
      return;
    }

    const nextStatus = row.status === 'completed' ? 'pending' : 'completed';
    const completedAt = nextStatus === 'completed' ? new Date().toISOString() : null;

    db.prepare(`UPDATE agent_tasks SET status = ?, completed_at = ? WHERE id = ? AND user_id = ?`).run(
      nextStatus,
      completedAt,
      taskId,
      req.authUser!.id
    );

    const report = getInvestigationReport(row.thread_id, req.authUser!.id);
    res.json({ ok: true, taskId, status: nextStatus, completedAt, report });
  });

  app.post('/api/agent/solutions/:solutionId/select', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const solutionId = String(req.params['solutionId'] || '');
    const db = getDb();
    const row = db
      .prepare(`SELECT id, thread_id FROM agent_solutions WHERE id = ? AND user_id = ?`)
      .get(solutionId, req.authUser!.id) as { id: string; thread_id: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Solution not found or access denied.' });
      return;
    }

    db.prepare(`UPDATE agent_solutions SET is_selected = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE thread_id = ? AND user_id = ?`).run(
      solutionId,
      row.thread_id,
      req.authUser!.id
    );

    const report = getInvestigationReport(row.thread_id, req.authUser!.id);
    res.json({ ok: true, report });
  });

  app.post('/api/agent/approvals/:threadId', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const decision = req.body?.decision === 'approved' ? 'approved' : req.body?.decision === 'declined' ? 'declined' : null;
    if (!decision) {
      res.status(400).json({ error: 'Decision must be "approved" or "declined".' });
      return;
    }

    const db = getDb();
    const inv = db
      .prepare(`SELECT approval_request_json FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(threadId, req.authUser!.id) as { approval_request_json: string | null } | undefined;

    if (!inv || !inv.approval_request_json) {
      res.status(404).json({ error: 'Approval request not found.' });
      return;
    }

    const current = safeJsonParse<Record<string, unknown>>(inv.approval_request_json, {});
    const updated = {
      ...current,
      status: decision,
      decidedAt: new Date().toISOString(),
    };

    db.prepare(`UPDATE agent_investigations SET approval_request_json = ?, updated_at = ? WHERE thread_id = ? AND user_id = ?`).run(
      JSON.stringify(updated),
      new Date().toISOString(),
      threadId,
      req.authUser!.id
    );

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: `AGENT_APPROVAL_${decision.toUpperCase()}`,
      metadata: { threadId },
      ipAddress: getClientIp(req),
    });

    const report = getInvestigationReport(threadId, req.authUser!.id);
    res.json({ ok: true, report });
  });

  app.get('/api/agent/history', requireAuth, (req: AuthedRequest, res) => {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].slice(0, 160) : '';
    const includeArchived = req.query['includeArchived'] === 'true' || req.query['includeArchived'] === '1';
    const investigations = listInvestigationsForUser(req.authUser!.id, {
      query: q,
      includeArchived,
    });
    res.json({ investigations });
  });

  app.patch('/api/agent/threads/:threadId', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const parsed = updateThreadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid thread update payload.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare(`SELECT thread_id, title, pinned, archived FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(threadId, req.authUser!.id) as { thread_id: string; title: string; pinned: number; archived: number } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    const nextTitle = parsed.data.title !== undefined ? parsed.data.title : existing.title;
    const nextPinned = parsed.data.pinned !== undefined ? (parsed.data.pinned ? 1 : 0) : existing.pinned;
    const nextArchived = parsed.data.archived !== undefined ? (parsed.data.archived ? 1 : 0) : existing.archived;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE agent_investigations SET title = ?, pinned = ?, archived = ?, updated_at = ? WHERE thread_id = ? AND user_id = ?`
    ).run(nextTitle, nextPinned, nextArchived, now, threadId, req.authUser!.id);

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'AGENT_THREAD_UPDATED',
      metadata: { threadId, renamed: parsed.data.title !== undefined, pinned: Boolean(nextPinned), archived: Boolean(nextArchived) },
      ipAddress: getClientIp(req),
    });

    res.json({
      ok: true,
      threadId,
      title: nextTitle,
      pinned: Boolean(nextPinned),
      archived: Boolean(nextArchived),
      updatedAt: now,
    });
  });

  app.delete('/api/agent/threads/:threadId', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const result = deleteInvestigationForUser(threadId, req.authUser!.id);
    if (!result.deleted) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'AGENT_THREAD_DELETED',
      metadata: { threadId, filesRemoved: result.filesRemoved },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, deleted: true, filesRemoved: result.filesRemoved });
  });

  app.post('/api/agent/messages/:messageId/feedback', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const messageId = String(req.params['messageId'] || '');
    const parsed = feedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Rating must be helpful or not_helpful.' });
      return;
    }

    const db = getDb();
    const msg = db
      .prepare(`SELECT id, thread_id FROM agent_messages WHERE id = ? AND user_id = ?`)
      .get(messageId, req.authUser!.id) as { id: string; thread_id: string } | undefined;

    if (!msg) {
      res.status(404).json({ error: 'Message not found or access denied.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO agent_message_feedback (id, message_id, thread_id, user_id, rating, comment, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(message_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, updated_at = excluded.updated_at`
    ).run(
      generateId('fbk'),
      msg.id,
      msg.thread_id,
      req.authUser!.id,
      parsed.data.rating,
      parsed.data.comment || '',
      now,
      now
    );

    res.json({ ok: true, messageId: msg.id, rating: parsed.data.rating });
  });

  app.get('/api/agent/documents/:id/raw', requireAuth, (req: AuthedRequest, res) => {
    const docId = String(req.params['id'] || '');
    const db = getDb();
    const doc = db
      .prepare(`SELECT file_name, stored_name, mime_type FROM agent_documents WHERE id = ? AND user_id = ?`)
      .get(docId, req.authUser!.id) as { file_name: string; stored_name: string; mime_type: string } | undefined;

    if (!doc) {
      res.status(404).json({ error: 'Document not found or access denied.' });
      return;
    }

    const agentDocsDir = path.join(getUploadBaseDir(), 'agent_documents');
    let fullPath: string;
    try {
      fullPath = safeResolveInside(agentDocsDir, doc.stored_name);
    } catch {
      res.status(400).json({ error: 'Invalid document reference.' });
      return;
    }
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Stored file missing on disk.' });
      return;
    }

    const safeMime = String(doc.mime_type || 'application/octet-stream');
    const isRasterImage = ['image/png', 'image/jpeg', 'image/webp'].includes(safeMime);
    const safeDownloadName = path.basename(doc.file_name).replace(/["\r\n]/g, '_');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', safeMime);
    res.setHeader(
      'Content-Disposition',
      `${isRasterImage ? 'inline' : 'attachment'}; filename="${safeDownloadName}"`
    );
    fs.createReadStream(fullPath).pipe(res);
  });

  app.get('/api/agent/threads/:threadId/share', requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const db = getDb();
    const owner = db
      .prepare(`SELECT thread_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(threadId, req.authUser!.id);
    if (!owner) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    const share = db
      .prepare(
        `SELECT include_documents, permissions, expires_at, revoked_at, created_at
         FROM shared_conversations
         WHERE thread_id = ? AND user_id = ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(threadId, req.authUser!.id) as Record<string, any> | undefined;

    if (!share) {
      res.json({
        share: {
          isShared: false,
          permissions: 'read_only',
          includeDocuments: false,
          expiresAt: null,
          createdAt: null,
          revokedAt: null,
        },
      });
      return;
    }

    const isExpired = Boolean(share.expires_at && new Date(share.expires_at).getTime() < Date.now());
    res.json({
      share: {
        isShared: !share.revoked_at && !isExpired,
        permissions: 'read_only',
        includeDocuments: Boolean(share.include_documents),
        expiresAt: share.expires_at || null,
        createdAt: share.created_at,
        revokedAt: share.revoked_at || null,
      },
    });
  });

  app.post('/api/agent/threads/:threadId/share', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const rl = checkRateLimit(`share:${req.authUser!.id}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Share link rate limit reached. Try again later.' });
      return;
    }

    const threadId = String(req.params['threadId'] || '');
    const parsed = shareCreateSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid share options.' });
      return;
    }

    const db = getDb();
    const owner = db
      .prepare(`SELECT thread_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(threadId, req.authUser!.id);
    if (!owner) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    const nowIso = new Date().toISOString();
    // Revoke any previous active share link for clean single-link rotation
    db.prepare(
      `UPDATE shared_conversations SET revoked_at = ? WHERE thread_id = ? AND user_id = ? AND revoked_at IS NULL`
    ).run(nowIso, threadId, req.authUser!.id);

    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt =
      parsed.data.expiresInHours && parsed.data.expiresInHours > 0
        ? new Date(Date.now() + parsed.data.expiresInHours * 3600 * 1000).toISOString()
        : null;
    const includeDocuments = parsed.data.includeDocuments ? 1 : 0;

    db.prepare(
      `INSERT INTO shared_conversations (id, thread_id, user_id, token_hash, include_documents, permissions, expires_at, revoked_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'read_only', ?, NULL, ?)`
    ).run(generateId('shr'), threadId, req.authUser!.id, tokenHash, includeDocuments, expiresAt, nowIso);

    db.prepare(`UPDATE agent_investigations SET share_status = 'shared', updated_at = ? WHERE thread_id = ? AND user_id = ?`).run(
      nowIso,
      threadId,
      req.authUser!.id
    );

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'AGENT_CONVERSATION_SHARED',
      metadata: { threadId, includeDocuments: Boolean(includeDocuments), expiresAt },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      shareUrlPath: `/#/shared/${rawToken}`,
      token: rawToken,
      permissions: 'read_only',
      includeDocuments: Boolean(includeDocuments),
      expiresAt,
      createdAt: nowIso,
    });
  });

  app.delete('/api/agent/threads/:threadId/share', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const threadId = String(req.params['threadId'] || '');
    const db = getDb();
    const owner = db
      .prepare(`SELECT thread_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(threadId, req.authUser!.id);
    if (!owner) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE shared_conversations SET revoked_at = ? WHERE thread_id = ? AND user_id = ? AND revoked_at IS NULL`
    ).run(nowIso, threadId, req.authUser!.id);

    db.prepare(`UPDATE agent_investigations SET share_status = 'private', updated_at = ? WHERE thread_id = ? AND user_id = ?`).run(
      nowIso,
      threadId,
      req.authUser!.id
    );

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'AGENT_SHARE_REVOKED',
      metadata: { threadId },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, isShared: false, revokedAt: nowIso });
  });

  // Public read-only sanitized shared conversation route (no auth required)
  app.get('/api/shared/:token', (req, res) => {
    const token = String(req.params['token'] || '').trim();
    if (token.length < 24 || token.length > 128) {
      res.status(404).json({ error: 'Shared conversation link is invalid.' });
      return;
    }
    const tokenHash = sha256Hex(token);
    const result = getPublicSharedConversation(tokenHash);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Shared conversation not found.' });
      return;
    }
    if (result.status === 'revoked') {
      res.status(410).json({ error: 'This shared conversation link has been revoked by its owner.' });
      return;
    }
    if (result.status === 'expired') {
      res.status(410).json({ error: 'This shared conversation link has expired.' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.json({ conversation: result.payload });
  });
}
