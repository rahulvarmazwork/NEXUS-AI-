import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { z } from 'zod';
import {
  answerSpecificDocumentQuestion,
  computeProbabilityAssessment,
  evaluateEligibilityRules,
  generateActionTasks,
  generateRisks,
  generateSolutions,
  retrieveCitedEvidence,
} from '../../../ai-engine/agent/domainEngines.ts';
import { parseUploadedDocumentBuffer } from '../../../ai-engine/agent/documentParser.ts';
import { startInvestigation } from '../../../ai-engine/agent/supervisorGraph.ts';
import { AGENT_TENDER_CATALOG, type TenderCatalogRecord } from '../../../shared/data/tenderCatalog.ts';
import type { AgentCompanyProfile, AgentDocumentRecord } from '../../../shared/types/agent.ts';
import { ensureDefaultCompanyProfiles, getDb, getUploadBaseDir } from '../config/database.ts';
import { requireAuth, requireCsrfOrigin, type AuthedRequest } from '../middleware/authMiddleware.ts';
import {
  checkRateLimit,
  generateId,
  safeResolveInside,
  sha256Hex,
  validateAndScanDocument,
} from '../services/securityService.ts';
import { resolveSessionFromReq, safeJsonParse } from '../services/sessionService.ts';

function toAgentProfile(row: Record<string, any>): AgentCompanyProfile {
  return {
    companyId: String(row.id),
    legalName: String(row.legal_name),
    businessType: String(row.business_type || 'IT & Software Services'),
    state: String(row.state || 'Maharashtra'),
    turnoverCr: Number((Number(row.turnover_lakhs || 0) / 100).toFixed(2)),
    yearsExperience: Number(row.years_experience ?? 0),
    certifications: safeJsonParse<string[]>(row.certifications_json, []),
    serviceCategories: safeJsonParse<string[]>(row.service_categories_json, []),
    gstRegistered: Boolean(row.gst_registered),
    cinOrMsme: String(row.cin_or_msme || ''),
    pastSimilarWorksCount: Number(row.previous_projects_count ?? 0),
    largestCompletedWorkCr:
      row.largest_completed_work_cr !== null && row.largest_completed_work_cr !== undefined
        ? Number(row.largest_completed_work_cr)
        : null,
    availableEmdLakhs:
      row.available_emd_lakhs !== null && row.available_emd_lakhs !== undefined
        ? Number(row.available_emd_lakhs)
        : null,
    isMsme: Boolean(row.is_msme),
  };
}

function serializeCompanyProfile(row: Record<string, any>) {
  return {
    id: String(row.id),
    profileLabel: String(row.profile_label),
    legalName: String(row.legal_name),
    businessType: String(row.business_type),
    state: String(row.state),
    turnoverLakhs: Number(row.turnover_lakhs),
    turnoverCr: Number((Number(row.turnover_lakhs || 0) / 100).toFixed(2)),
    yearsExperience: Number(row.years_experience),
    certifications: safeJsonParse<string[]>(row.certifications_json, []),
    serviceCategories: safeJsonParse<string[]>(row.service_categories_json, []),
    gstRegistered: Boolean(row.gst_registered),
    cinOrMsme: String(row.cin_or_msme || ''),
    previousProjectsCount: Number(row.previous_projects_count ?? 0),
    largestCompletedWorkCr:
      row.largest_completed_work_cr !== null && row.largest_completed_work_cr !== undefined
        ? Number(row.largest_completed_work_cr)
        : null,
    availableEmdLakhs:
      row.available_emd_lakhs !== null && row.available_emd_lakhs !== undefined
        ? Number(row.available_emd_lakhs)
        : null,
    isMsme: Boolean(row.is_msme),
    isPrimary: Boolean(row.is_primary),
    isDemo: Boolean(row.is_demo),
    updatedAt: String(row.updated_at),
  };
}

function listAllTendersForUser(userId?: string): TenderCatalogRecord[] {
  const custom: TenderCatalogRecord[] = [];
  if (userId) {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM custom_tenders WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId) as Array<Record<string, any>>;
    for (const r of rows) {
      custom.push({
        id: String(r.id),
        externalId: String(r.external_id),
        title: String(r.title),
        authority: String(r.authority),
        portalName: String(r.portal_name),
        officialUrl: String(r.official_url),
        state: String(r.state),
        category: String(r.category),
        status: String(r.status),
        publishedAt: String(r.published_at),
        closingAt: String(r.closing_at),
        bidOpeningAt: String(r.closing_at),
        estimatedValueCr: Number(r.estimated_value_cr || 0),
        emdLakhs: Number(r.emd_lakhs || 0),
        tenderFeeInr: Number(r.tender_fee_inr || 0),
        summary: String(r.summary || ''),
        sourceDocumentTitle: String(r.source_document_title),
        clauses: safeJsonParse(r.clauses_json, []),
        isDemoData: false,
      });
    }
  }
  return [...custom, ...AGENT_TENDER_CATALOG];
}

function findTenderForUser(tenderId: string, userId?: string): TenderCatalogRecord | null {
  return listAllTendersForUser(userId).find((t) => t.id === tenderId || t.externalId === tenderId) || null;
}

function loadUserDocuments(userId: string, documentId?: string): AgentDocumentRecord[] {
  const db = getDb();
  const rows = documentId
    ? (db
        .prepare(`SELECT * FROM agent_documents WHERE id = ? AND user_id = ?`)
        .all(documentId, userId) as Array<Record<string, any>>)
    : (db
        .prepare(`SELECT * FROM agent_documents WHERE user_id = ? ORDER BY uploaded_at DESC LIMIT 20`)
        .all(userId) as Array<Record<string, any>>);
  return rows.map((r) => ({
    id: String(r.id),
    threadId: String(r.thread_id),
    fileName: String(r.file_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    sha256Hash: String(r.sha256_hash),
    extractionMethod: String(r.extraction_method),
    ocrUsed: Boolean(r.ocr_used),
    pageCount: Number(r.page_count),
    pages: safeJsonParse(r.pages_json, []),
    scanStatus: r.scan_status,
    scanDetail: String(r.scan_detail || ''),
    uploadedAt: String(r.uploaded_at),
  }));
}

function ensureChecklistRowsForTender(userId: string, tender: TenderCatalogRecord) {
  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM document_checklists WHERE user_id = ? AND tender_id = ? ORDER BY mandatory DESC, id ASC`)
    .all(userId, tender.id) as Array<Record<string, any>>;
  if (existing.length > 0) return existing;

  const now = new Date().toISOString();
  const defaults: Array<{ title: string; category: string; clauseRef: string; pageNumber: number | null; mandatory: number }> = [
    {
      title: 'Certificate of Incorporation / Udyam MSME Registration',
      category: 'statutory',
      clauseRef: 'Statutory',
      pageNumber: tender.clauses[0]?.pageNo ?? 1,
      mandatory: 1,
    },
    {
      title: 'Valid GST Registration Certificate & PAN Card',
      category: 'statutory',
      clauseRef: 'Tax Compliance',
      pageNumber: tender.clauses.find((c) => c.requiresGstCin)?.pageNo ?? 4,
      mandatory: 1,
    },
    {
      title: 'CA-Certified Audited Balance Sheets & UDIN Turnover Statement (Last 3 FYs)',
      category: 'financial',
      clauseRef: tender.clauses.find((c) => c.requiredMinTurnoverCr !== undefined)?.clauseNo || 'Financial',
      pageNumber: tender.clauses.find((c) => c.requiredMinTurnoverCr !== undefined)?.pageNo ?? 4,
      mandatory: 1,
    },
    {
      title: 'Executed Work Orders & Client Completion Certificates',
      category: 'technical',
      clauseRef: tender.clauses.find((c) => c.requiredYearsExperience !== undefined)?.clauseNo || 'Technical',
      pageNumber: tender.clauses.find((c) => c.requiredYearsExperience !== undefined)?.pageNo ?? 5,
      mandatory: 1,
    },
    {
      title: 'Earnest Money Deposit (e-BG / NEFT) or Udyam EMD Exemption Declaration',
      category: 'financial',
      clauseRef: tender.clauses.find((c) => c.type === 'emd')?.clauseNo || 'EMD',
      pageNumber: tender.clauses.find((c) => c.type === 'emd')?.pageNo ?? 10,
      mandatory: 1,
    },
    {
      title: 'Signed Integrity Pact, Non-Blacklisting Affidavit & Bid Cover Letter',
      category: 'submission',
      clauseRef: 'Annexure',
      pageNumber: null,
      mandatory: 1,
    },
  ];

  for (const cl of tender.clauses) {
    if (cl.requiredCertification) {
      defaults.push({
        title: `Valid ${cl.requiredCertification} Certificate Copy`,
        category: 'certification',
        clauseRef: `Clause ${cl.clauseNo}`,
        pageNumber: cl.pageNo,
        mandatory: 1,
      });
    }
  }

  for (const item of defaults) {
    db.prepare(
      `INSERT INTO document_checklists (id, user_id, tender_id, item_title, category, clause_ref, page_number, mandatory, status, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Missing', '', ?)`
    ).run(generateId('chklist'), userId, tender.id, item.title, item.category, item.clauseRef, item.pageNumber, item.mandatory, now);
  }

  return db
    .prepare(`SELECT * FROM document_checklists WHERE user_id = ? AND tender_id = ? ORDER BY mandatory DESC, id ASC`)
    .all(userId, tender.id) as Array<Record<string, any>>;
}

function evaluateTenderForProfile(
  tender: TenderCatalogRecord,
  profile: AgentCompanyProfile,
  docs: AgentDocumentRecord[]
) {
  const threadRef = `eval_${tender.id}_${profile.companyId}`;
  const evidence = retrieveCitedEvidence({
    threadId: threadRef,
    query: `${tender.title} turnover experience certification gst emd`,
    documents: docs,
    tender,
  });
  const checks = evaluateEligibilityRules({
    companyProfile: profile,
    tender,
    evidence,
    documents: docs,
  });
  const probability = computeProbabilityAssessment({
    checks,
    documents: docs,
  });
  const risks = generateRisks({ checks, documents: docs, evidence });
  const solutions = generateSolutions({
    checks,
    companyProfile: profile,
    matchedTenders: AGENT_TENDER_CATALOG.slice(0, 4).map((t) => ({
      id: t.id,
      externalId: t.externalId,
      title: t.title,
      estimatedValueCr: t.estimatedValueCr,
    })),
  });
  const tasks = generateActionTasks({ checks, solutions, tender });

  return {
    profile,
    checks,
    probability,
    risks,
    solutions,
    tasks,
    evidence,
  };
}

export function mountTenderIqRoutes(app: express.Express) {
  // ---------------- COMPANY PROFILE ENDPOINTS ----------------
  app.get('/api/company/profile', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    ensureDefaultCompanyProfiles(userId);
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM company_profiles WHERE user_id = ? ORDER BY is_primary DESC, updated_at DESC`)
      .all(userId) as Array<Record<string, any>>;

    const profiles = rows.map(serializeCompanyProfile);
    res.json({
      profile: profiles[0] || null,
      profiles,
    });
  });

  const profileBodySchema = z.object({
    id: z.string().max(80).optional(),
    profileLabel: z.string().trim().min(1).max(120).optional(),
    legalName: z.string().trim().min(2).max(180),
    businessType: z.string().trim().max(120).optional().default('IT & Software Services'),
    state: z.string().trim().max(80).optional().default('Maharashtra'),
    turnoverLakhs: z.number().min(0).max(10000000),
    yearsExperience: z.number().int().min(0).max(150),
    certifications: z.array(z.string().trim().max(80)).max(30).optional().default([]),
    serviceCategories: z.array(z.string().trim().max(100)).max(30).optional().default(['IT & Software Services']),
    gstRegistered: z.boolean().optional().default(true),
    cinOrMsme: z.string().trim().max(80).optional().default(''),
    previousProjectsCount: z.number().int().min(0).max(5000).optional().default(0),
    largestCompletedWorkCr: z.number().min(0).nullable().optional().default(null),
    availableEmdLakhs: z.number().min(0).nullable().optional().default(null),
    isMsme: z.boolean().optional().default(true),
    isPrimary: z.boolean().optional(),
  });

  app.post('/api/company/profile', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = profileBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid company profile payload.' });
      return;
    }
    const userId = req.authUser!.id;
    ensureDefaultCompanyProfiles(userId);
    const d = parsed.data;
    const db = getDb();
    const now = new Date().toISOString();
    const id = generateId('cmp');
    if (d.isPrimary) {
      db.prepare(`UPDATE company_profiles SET is_primary = 0 WHERE user_id = ?`).run(userId);
    }

    db.prepare(
      `INSERT INTO company_profiles (
        id, user_id, profile_label, legal_name, business_type, state, turnover_lakhs,
        years_experience, certifications_json, service_categories_json, gst_registered,
        cin_or_msme, previous_projects_count, largest_completed_work_cr, available_emd_lakhs,
        is_msme, is_primary, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      userId,
      d.profileLabel || d.legalName,
      d.legalName,
      d.businessType,
      d.state,
      d.turnoverLakhs,
      d.yearsExperience,
      JSON.stringify(d.certifications),
      JSON.stringify(d.serviceCategories),
      d.gstRegistered ? 1 : 0,
      d.cinOrMsme,
      d.previousProjectsCount,
      d.largestCompletedWorkCr,
      d.availableEmdLakhs,
      d.isMsme ? 1 : 0,
      d.isPrimary ? 1 : 0,
      now,
      now
    );

    const row = db.prepare(`SELECT * FROM company_profiles WHERE id = ? AND user_id = ?`).get(id, userId) as Record<string, any>;
    res.status(201).json({ profile: serializeCompanyProfile(row) });
  });

  app.put('/api/company/profile', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = profileBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid company profile update.' });
      return;
    }
    const userId = req.authUser!.id;
    ensureDefaultCompanyProfiles(userId);
    const d = parsed.data;
    const db = getDb();

    let targetId = d.id;
    if (!targetId) {
      const primary = db
        .prepare(`SELECT id FROM company_profiles WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1`)
        .get(userId) as { id: string } | undefined;
      targetId = primary?.id;
    }
    if (!targetId) {
      res.status(404).json({ error: 'Company profile not found.' });
      return;
    }

    const existing = db
      .prepare(`SELECT id FROM company_profiles WHERE id = ? AND user_id = ?`)
      .get(targetId, userId);
    if (!existing) {
      res.status(404).json({ error: 'Company profile not found or access denied.' });
      return;
    }

    if (d.isPrimary) {
      db.prepare(`UPDATE company_profiles SET is_primary = 0 WHERE user_id = ?`).run(userId);
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE company_profiles SET
        profile_label = COALESCE(?, profile_label),
        legal_name = ?,
        business_type = ?,
        state = ?,
        turnover_lakhs = ?,
        years_experience = ?,
        certifications_json = ?,
        service_categories_json = ?,
        gst_registered = ?,
        cin_or_msme = ?,
        previous_projects_count = ?,
        largest_completed_work_cr = ?,
        available_emd_lakhs = ?,
        is_msme = ?,
        is_primary = COALESCE(?, is_primary),
        is_demo = 0,
        updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      d.profileLabel || null,
      d.legalName,
      d.businessType,
      d.state,
      d.turnoverLakhs,
      d.yearsExperience,
      JSON.stringify(d.certifications),
      JSON.stringify(d.serviceCategories),
      d.gstRegistered ? 1 : 0,
      d.cinOrMsme,
      d.previousProjectsCount,
      d.largestCompletedWorkCr,
      d.availableEmdLakhs,
      d.isMsme ? 1 : 0,
      d.isPrimary !== undefined ? (d.isPrimary ? 1 : 0) : null,
      now,
      targetId,
      userId
    );

    const row = db
      .prepare(`SELECT * FROM company_profiles WHERE id = ? AND user_id = ?`)
      .get(targetId, userId) as Record<string, any>;
    res.json({ profile: serializeCompanyProfile(row) });
  });

  // ---------------- TENDER ENDPOINTS ----------------
  app.get('/api/tenders', (req, res) => {
    const resolved = resolveSessionFromReq(req);
    const q = String(req.query['q'] || '').trim().toLowerCase();
    const state = String(req.query['state'] || '').trim().toLowerCase();
    const category = String(req.query['category'] || '').trim().toLowerCase();
    const department = String(req.query['department'] || '').trim().toLowerCase();
    const status = String(req.query['status'] || '').trim().toLowerCase();
    const maxVal = Number(req.query['maxValueCr']);
    const minVal = Number(req.query['minValueCr']);

    const list = listAllTendersForUser(resolved?.user.id).filter((t) => {
      if (q && !`${t.title} ${t.externalId} ${t.authority} ${t.summary}`.toLowerCase().includes(q)) return false;
      if (state && state !== 'all' && t.state.toLowerCase() !== state) return false;
      if (category && category !== 'all' && !t.category.toLowerCase().includes(category)) return false;
      if (department && !t.authority.toLowerCase().includes(department)) return false;
      if (status && status !== 'all' && t.status.toLowerCase() !== status) return false;
      if (Number.isFinite(minVal) && minVal > 0 && t.estimatedValueCr < minVal) return false;
      if (Number.isFinite(maxVal) && maxVal > 0 && t.estimatedValueCr > maxVal) return false;
      return true;
    });

    res.json({
      tenders: list,
      total: list.length,
      demoLabelNote: 'Catalog entries marked isDemoData=true are demonstration records; verify live submission terms on linked official portals.',
    });
  });

  app.get('/api/tenders/saved', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM tender_saved_items WHERE user_id = ? ORDER BY saved_at DESC`)
      .all(userId) as Array<Record<string, any>>;

    const all = listAllTendersForUser(userId);
    const byId = new Map(all.map((t) => [t.id, t]));
    const saved = rows
      .map((r) => ({
        id: String(r.id),
        tenderId: String(r.tender_id),
        statusTag: String(r.status_tag),
        notes: String(r.notes || ''),
        savedAt: String(r.saved_at),
        tender: byId.get(String(r.tender_id)) || null,
      }))
      .filter((s) => s.tender !== null);

    res.json({ saved });
  });

  app.get('/api/tenders/:id', (req, res) => {
    const resolved = resolveSessionFromReq(req);
    const tender = findTenderForUser(String(req.params['id'] || ''), resolved?.user.id);
    if (!tender) {
      res.status(404).json({ error: 'Tender not found.' });
      return;
    }
    res.json({ tender });
  });

  app.post('/api/tenders/:id/save', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const tenderId = String(req.params['id'] || '');
    const tender = findTenderForUser(tenderId, userId);
    if (!tender) {
      res.status(404).json({ error: 'Tender not found.' });
      return;
    }
    const db = getDb();
    const existing = db
      .prepare(`SELECT id FROM tender_saved_items WHERE user_id = ? AND tender_id = ?`)
      .get(userId, tender.id) as { id: string } | undefined;

    if (existing && req.body?.action !== 'keep') {
      db.prepare(`DELETE FROM tender_saved_items WHERE id = ? AND user_id = ?`).run(existing.id, userId);
      res.json({ saved: false, tenderId: tender.id });
      return;
    }

    const now = new Date().toISOString();
    if (!existing) {
      db.prepare(
        `INSERT INTO tender_saved_items (id, user_id, tender_id, status_tag, notes, saved_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        generateId('sav'),
        userId,
        tender.id,
        String(req.body?.statusTag || 'tracking'),
        String(req.body?.notes || ''),
        now
      );
    }
    res.json({ saved: true, tenderId: tender.id, savedAt: now });
  });

  app.post('/api/tenders/upload', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const rl = checkRateLimit(`tender-upload:${userId}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Upload rate limit reached. Please wait briefly.' });
      return;
    }

    const { fileName, fileBase64, title, authority, state, category } = req.body ?? {};
    if (typeof fileName !== 'string' || !fileName.trim() || typeof fileBase64 !== 'string' || !fileBase64) {
      res.status(400).json({ error: 'Provide fileName and base64 file content.' });
      return;
    }

    const cleanName = path.basename(fileName).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
    const buffer = Buffer.from(fileBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    const scan = validateAndScanDocument(cleanName, buffer);
    if (!scan.allowed) {
      res.status(400).json({ error: scan.scanDetail });
      return;
    }

    const parsedDoc = parseUploadedDocumentBuffer(cleanName, buffer);
    const docId = generateId('adoc');
    const docsDir = path.join(getUploadBaseDir(), 'agent_documents');
    const storedName = `${docId}${scan.detectedExt}`;
    const dest = safeResolveInside(docsDir, storedName);
    fs.writeFileSync(dest, buffer);

    const db = getDb();
    const now = new Date().toISOString();
    const tenderId = generateId('tnd_up');
    const combinedText = parsedDoc.pages.map((p) => p.text).join('\n');
    const parentThreadId = `thr_doc_${tenderId}`;

    db.prepare(
      `INSERT OR IGNORE INTO agent_investigations (
        thread_id, user_id, company_id, title, problem_statement, language, domain, intent,
        tender_id, tender_external_id, status, active_step, confidence,
        company_profile_json, report_summary_json, created_at, updated_at
      ) VALUES (?, ?, 'cmp_default', ?, ?, 'en', 'government_tenders', 'tender_upload', ?, ?, 'completed', 'document_indexed', 1.0, '{}', '{}', ?, ?)`
    ).run(parentThreadId, userId, `Uploaded Tender: ${cleanName}`, `Custom tender notice uploaded: ${cleanName}`, tenderId, tenderId, now, now);

    db.prepare(
      `INSERT INTO agent_documents (
        id, thread_id, user_id, company_id, file_name, stored_name, mime_type, size_bytes, sha256_hash,
        extraction_method, ocr_used, page_count, pages_json, scan_status, scan_detail, uploaded_at
      ) VALUES (?, ?, ?, 'cmp_default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      docId,
      parentThreadId,
      userId,
      cleanName,
      storedName,
      scan.detectedMime,
      buffer.length,
      sha256Hex(buffer),
      parsedDoc.extractionMethod,
      parsedDoc.ocrUsed ? 1 : 0,
      parsedDoc.pageCount,
      JSON.stringify(parsedDoc.pages),
      scan.scanStatus,
      scan.scanDetail,
      now
    );

    const idMatch = combinedText.match(/Tender\s*(?:ID|Ref(?:erence)?)[:\s]+([A-Z0-9_\-\/]+)/i);
    const turnoverMatch = combinedText.match(/turnover[^0-9]{0,40}(?:INR|Rs\.?|₹)?\s*([\d.]+)\s*(Cr|Crore|Lakh)/i);
    const clauses: any[] = [];
    if (turnoverMatch) {
      const val = Number(turnoverMatch[1]);
      const cr = /lakh/i.test(turnoverMatch[2]) ? Number((val / 100).toFixed(2)) : val;
      clauses.push({
        id: generateId('cl'),
        clauseNo: 'Extracted-1',
        type: 'financial',
        title: 'Extracted Turnover Clause',
        clauseText: combinedText.slice(0, 260),
        pageNo: 1,
        requiredMinTurnoverCr: cr,
      });
    }

    const closing = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const resolvedTitle = String(title || cleanName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ')).slice(0, 160);
    db.prepare(
      `INSERT INTO custom_tenders (
        id, user_id, external_id, title, authority, portal_name, official_url, state, category,
        status, published_at, closing_at, estimated_value_cr, emd_lakhs, tender_fee_inr,
        summary, source_document_title, clauses_json, document_id, created_at
      ) VALUES (?, ?, ?, ?, ?, 'Uploaded PDF / Notice', 'https://www.eprocure.gov.in/', ?, ?, 'open', ?, ?, 1.0, 2.0, 0, ?, ?, ?, ?, ?)`
    ).run(
      tenderId,
      userId,
      idMatch?.[1] || `UPL-${Date.now().toString().slice(-6)}`,
      resolvedTitle,
      String(authority || 'Uploaded Tender Document'),
      String(state || 'Pan India'),
      String(category || 'IT & Software Services'),
      now.slice(0, 10),
      closing,
      parsedDoc.warning || combinedText.slice(0, 320) || 'Uploaded tender document awaiting clause review.',
      cleanName,
      JSON.stringify(clauses),
      docId,
      now
    );

    const createdTender = findTenderForUser(tenderId, userId);
    res.status(201).json({
      tender: createdTender,
      documentId: docId,
      warning: parsedDoc.warning,
    });
  });

  // ---------------- DOCUMENT UPLOAD & PROCESSING ----------------
  app.post('/api/documents/upload', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const { fileName, fileBase64, threadId } = req.body ?? {};
    if (typeof fileName !== 'string' || !fileName.trim() || typeof fileBase64 !== 'string' || !fileBase64) {
      res.status(400).json({ error: 'Provide fileName and fileBase64.' });
      return;
    }

    const cleanName = path.basename(fileName).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
    const buffer = Buffer.from(fileBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    const scan = validateAndScanDocument(cleanName, buffer);
    if (!scan.allowed) {
      res.status(400).json({ error: scan.scanDetail });
      return;
    }

    const parsedDoc = parseUploadedDocumentBuffer(cleanName, buffer);
    const docId = generateId('adoc');
    const docsDir = path.join(getUploadBaseDir(), 'agent_documents');
    const storedName = `${docId}${scan.detectedExt}`;
    const dest = safeResolveInside(docsDir, storedName);
    fs.writeFileSync(dest, buffer);

    const now = new Date().toISOString();
    const db = getDb();
    const targetThreadId = String(threadId || `thr_doc_${docId}`);
    const existingThread = db
      .prepare(`SELECT thread_id FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(targetThreadId, userId);
    if (!existingThread) {
      db.prepare(
        `INSERT OR IGNORE INTO agent_investigations (
          thread_id, user_id, company_id, title, problem_statement, language, domain, intent,
          status, active_step, confidence, company_profile_json, report_summary_json, created_at, updated_at
        ) VALUES (?, ?, 'cmp_default', ?, ?, 'en', 'government_tenders', 'document_analysis', 'completed', 'document_indexed', 1.0, '{}', '{}', ?, ?)`
      ).run(targetThreadId, userId, `Document: ${cleanName}`, `Document upload for Q&A: ${cleanName}`, now, now);
    }

    db.prepare(
      `INSERT INTO agent_documents (
        id, thread_id, user_id, company_id, file_name, stored_name, mime_type, size_bytes, sha256_hash,
        extraction_method, ocr_used, page_count, pages_json, scan_status, scan_detail, uploaded_at
      ) VALUES (?, ?, ?, 'cmp_default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      docId,
      targetThreadId,
      userId,
      cleanName,
      storedName,
      scan.detectedMime,
      buffer.length,
      sha256Hex(buffer),
      parsedDoc.extractionMethod,
      parsedDoc.ocrUsed ? 1 : 0,
      parsedDoc.pageCount,
      JSON.stringify(parsedDoc.pages),
      scan.scanStatus,
      scan.scanDetail,
      now
    );

    res.status(201).json({
      document: {
        id: docId,
        fileName: cleanName,
        mimeType: scan.detectedMime,
        sizeBytes: buffer.length,
        pageCount: parsedDoc.pageCount,
        extractionMethod: parsedDoc.extractionMethod,
        ocrUsed: parsedDoc.ocrUsed,
        pages: parsedDoc.pages,
        warning: parsedDoc.warning,
        uploadedAt: now,
      },
    });
  });

  app.get('/api/documents/:id', requireAuth, (req: AuthedRequest, res) => {
    const docs = loadUserDocuments(req.authUser!.id, String(req.params['id'] || ''));
    if (docs.length === 0) {
      res.status(404).json({ error: 'Document not found or access denied.' });
      return;
    }
    res.json({ document: docs[0] });
  });

  app.post('/api/documents/:id/process', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const docs = loadUserDocuments(userId, String(req.params['id'] || ''));
    if (docs.length === 0) {
      res.status(404).json({ error: 'Document not found or access denied.' });
      return;
    }
    const doc = docs[0];
    const evidence = retrieveCitedEvidence({
      threadId: doc.threadId,
      query: 'turnover experience iso certification gst emd eligibility penalty deadline',
      documents: [doc],
      tender: null,
    });
    res.json({
      document: doc,
      chunksIndexed: doc.pages.length,
      extractedEvidenceCount: evidence.length,
      evidence,
    });
  });

  // ---------------- AI ANALYSIS, ELIGIBILITY (2-PROFILE), RISK, RAG ASK, 10-SECTION REPORT ----------------
  app.post('/api/ai/analyse', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const { prompt, tenderId, companyProfileId } = req.body ?? {};
    const userId = req.authUser!.id;
    const rl = checkRateLimit(`ai_analyse:${userId}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: `Rate limit reached. Please wait ${rl.retryAfterSec} seconds before trying again.` });
      return;
    }
    ensureDefaultCompanyProfiles(userId);
    const db = getDb();

    let overrideProfile: Partial<AgentCompanyProfile> | undefined;
    if (companyProfileId) {
      const pRow = db
        .prepare(`SELECT * FROM company_profiles WHERE id = ? AND user_id = ?`)
        .get(String(companyProfileId), userId) as Record<string, any> | undefined;
      if (pRow) overrideProfile = toAgentProfile(pRow);
    } else {
      const primaryRow = db
        .prepare(`SELECT * FROM company_profiles WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1`)
        .get(userId) as Record<string, any> | undefined;
      if (primaryRow) overrideProfile = toAgentProfile(primaryRow);
    }

    const report = await startInvestigation({
      userId,
      companyId: companyProfileId ? String(companyProfileId) : undefined,
      problemStatement: String(prompt || 'Analyse tender eligibility, risks, and action plan.'),
      tenderId: tenderId ? String(tenderId) : null,
      companyProfile: overrideProfile,
    });

    res.json({ report });
  });

  app.post('/api/ai/eligibility', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const rl = checkRateLimit(`ai_eligibility:${userId}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: `Rate limit reached. Please wait ${rl.retryAfterSec} seconds before trying again.` });
      return;
    }
    ensureDefaultCompanyProfiles(userId);
    const db = getDb();
    const { tenderId, profileIds, documentId } = req.body ?? {};

    const tender = findTenderForUser(String(tenderId || 'tnd-it-01'), userId);
    if (!tender) {
      res.status(404).json({ error: 'Tender not found.' });
      return;
    }

    const docs = documentId ? loadUserDocuments(userId, String(documentId)) : [];
    const requestedIds = Array.isArray(profileIds) && profileIds.length > 0 ? profileIds.map(String) : null;
    const rows = db
      .prepare(`SELECT * FROM company_profiles WHERE user_id = ? ORDER BY is_primary DESC, updated_at DESC`)
      .all(userId) as Array<Record<string, any>>;

    const selectedRows = requestedIds
      ? rows.filter((r) => requestedIds.includes(String(r.id)))
      : rows.slice(0, 2);

    const evaluations = selectedRows.map((row) =>
      evaluateTenderForProfile(tender, toAgentProfile(row), docs)
    );

    res.json({
      tender,
      evaluations,
      comparisonMode: evaluations.length >= 2,
    });
  });

  app.post('/api/ai/risk-analysis', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const rl = checkRateLimit(`ai_risk:${userId}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: `Rate limit reached. Please wait ${rl.retryAfterSec} seconds before trying again.` });
      return;
    }
    ensureDefaultCompanyProfiles(userId);
    const db = getDb();
    const { tenderId, profileId, documentId } = req.body ?? {};
    const tender = findTenderForUser(String(tenderId || 'tnd-it-01'), userId);
    if (!tender) {
      res.status(404).json({ error: 'Tender not found.' });
      return;
    }

    const row = profileId
      ? (db.prepare(`SELECT * FROM company_profiles WHERE id = ? AND user_id = ?`).get(String(profileId), userId) as Record<string, any> | undefined)
      : (db.prepare(`SELECT * FROM company_profiles WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1`).get(userId) as Record<string, any> | undefined);

    if (!row) {
      res.status(404).json({ error: 'Company profile not found.' });
      return;
    }

    const docs = documentId ? loadUserDocuments(userId, String(documentId)) : [];
    const evalRes = evaluateTenderForProfile(tender, toAgentProfile(row), docs);

    res.json({
      tender,
      companyProfile: serializeCompanyProfile(row),
      risks: evalRes.risks,
      probability: evalRes.probability,
      evidence: evalRes.evidence,
    });
  });

  app.post('/api/ai/ask', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const rl = checkRateLimit(`ai_ask:${userId}`, 30, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: `Rate limit reached. Please wait ${rl.retryAfterSec} seconds before trying again.` });
      return;
    }
    const { question, tenderId, documentId } = req.body ?? {};
    const q = String(question || '').trim();
    if (!q) {
      res.status(400).json({ error: 'Please provide a question.' });
      return;
    }

    const tender = tenderId ? findTenderForUser(String(tenderId), userId) : null;
    const docs = loadUserDocuments(userId, documentId ? String(documentId) : undefined);
    const evidence = retrieveCitedEvidence({
      threadId: tender?.id || 'ask_session',
      query: q,
      documents: docs,
      tender,
    });
    const ans = answerSpecificDocumentQuestion({
      question: q,
      evidence,
      documents: docs,
    });

    res.json({
      question: q,
      foundInDocument: ans.found,
      answer: ans.answer,
      citations: ans.citations.map((c) => ({
        evidenceId: c.id,
        documentTitle: c.documentTitle,
        pageNumber: c.pageNumber,
        clauseRef: c.clauseRef,
        excerpt: c.quoteText,
        verificationStatus: c.verificationStatus,
      })),
    });
  });

  app.get('/api/ai/report/:id', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    ensureDefaultCompanyProfiles(userId);
    const idParam = String(req.params['id'] || '');
    const db = getDb();

    // Check if :id matches an investigation thread first
    const invRow = db
      .prepare(`SELECT * FROM agent_investigations WHERE thread_id = ? AND user_id = ?`)
      .get(idParam, userId) as Record<string, any> | undefined;

    const tender = findTenderForUser(invRow?.tender_id || idParam, userId) || AGENT_TENDER_CATALOG[0];
    const profileId = req.query['profileId'] ? String(req.query['profileId']) : null;
    const pRow = profileId
      ? (db.prepare(`SELECT * FROM company_profiles WHERE id = ? AND user_id = ?`).get(profileId, userId) as Record<string, any> | undefined)
      : (db.prepare(`SELECT * FROM company_profiles WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1`).get(userId) as Record<string, any> | undefined);

    const profile = pRow
      ? toAgentProfile(pRow)
      : {
          companyId: 'demo',
          legalName: 'ABC Technologies [DEMO]',
          businessType: 'IT & Software MSME',
          state: 'Maharashtra',
          turnoverCr: 0.65,
          yearsExperience: 2,
          certifications: [],
          serviceCategories: ['IT & Software Services'],
          gstRegistered: true,
          cinOrMsme: 'UDYAM-MH-19-0041208',
          pastSimilarWorksCount: 3,
          largestCompletedWorkCr: 0.28,
          availableEmdLakhs: 5,
          isMsme: true,
        };

    const docs = loadUserDocuments(userId);
    const evalRes = evaluateTenderForProfile(tender, profile, docs);
    const checklists = ensureChecklistRowsForTender(userId, tender);

    const reportSections = [
      {
        sectionNo: '1',
        title: 'Tender Overview',
        content: `${tender.title} (${tender.externalId}) issued by ${tender.authority} · Portal: ${tender.portalName} · Closing: ${tender.closingAt} · Est. Value: ₹${tender.estimatedValueCr} Cr · EMD: ₹${tender.emdLakhs} Lakhs.`,
      },
      {
        sectionNo: '2',
        title: 'Key Dates and Financial Summary',
        content: `Published: ${tender.publishedAt} | Bid Closing: ${tender.closingAt} | Bid Opening: ${tender.bidOpeningAt} | Tender Fee: ₹${tender.tenderFeeInr.toLocaleString('en-IN')} | EMD: ₹${tender.emdLakhs} Lakhs.`,
      },
      {
        sectionNo: '3',
        title: 'Eligibility Summary',
        content: `Profile evaluated: ${profile.legalName}. Overall Verdict: ${evalRes.probability.eligibilityStatus}. Bid Readiness Score: ${evalRes.probability.bidReadinessScore}/100. Recommendation Band: ${evalRes.probability.recommendationBand}.`,
      },
      {
        sectionNo: '4',
        title: 'Passed Requirements',
        content:
          evalRes.checks
            .filter((c) => c.status === 'PASS')
            .map((c) => `${c.criterionTitle} (${c.clauseRef}): ${c.explanation}`)
            .join(' | ') || 'No verified PASS criteria yet.',
      },
      {
        sectionNo: '5',
        title: 'Failed Requirements',
        content:
          evalRes.checks
            .filter((c) => c.status === 'FAIL')
            .map((c) => `${c.criterionTitle} (${c.clauseRef}): ${c.explanation}`)
            .join(' | ') || 'No mandatory failures detected.',
      },
      {
        sectionNo: '6',
        title: 'Missing Documents & Ambiguous Clauses',
        content:
          evalRes.checks
            .filter((c) => c.status === 'UNVERIFIED')
            .map((c) => `${c.criterionTitle}: ${c.explanation}`)
            .join(' | ') || 'All identified clauses verified.',
      },
      {
        sectionNo: '7',
        title: 'Disqualification Risk Summary',
        content:
          evalRes.risks
            .map((r) => `[${r.severity.toUpperCase()}] ${r.title} (${r.clauseRef || 'Notice'}${r.pageNumber ? `, p.${r.pageNumber}` : ''}) — Action: ${r.mitigation}`)
            .join(' | ') || 'Low procedural risk detected.',
      },
      {
        sectionNo: '8',
        title: 'Document Checklist',
        content: `${checklists.filter((c) => c.status === 'Available').length}/${checklists.length} items marked Available; ${checklists.filter((c) => c.status === 'Missing').length} Missing.`,
      },
      {
        sectionNo: '9',
        title: 'Final Recommendation',
        content: `${evalRes.probability.recommendationBand}. ${evalRes.probability.winningProbabilityNote}`,
      },
      {
        sectionNo: '10',
        title: 'Next Recommended Actions',
        content: evalRes.tasks.slice(0, 5).map((t, i) => `${i + 1}. ${t.title}`).join(' '),
      },
    ];

    res.json({
      tender,
      companyProfile: profile,
      recommendationBand: evalRes.probability.recommendationBand,
      probability: evalRes.probability,
      checks: evalRes.checks,
      risks: evalRes.risks,
      solutions: evalRes.solutions,
      evidence: evalRes.evidence,
      tasks: evalRes.tasks,
      checklist: checklists.map((c) => ({
        id: c.id,
        tenderId: c.tender_id,
        title: c.item_title,
        category: c.category,
        clauseRef: c.clause_ref,
        pageNumber: c.page_number,
        mandatory: Boolean(c.mandatory),
        status: c.status,
        notes: c.notes,
        updatedAt: c.updated_at,
      })),
      sections: reportSections,
      generatedAt: new Date().toISOString(),
    });
  });

  // ---------------- DOCUMENT CHECKLISTS ----------------
  app.get('/api/checklists/:tenderId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const tenderId = String(req.params['tenderId'] || '');
    const tender = findTenderForUser(tenderId, userId);
    if (!tender) {
      res.status(404).json({ error: 'Tender not found.' });
      return;
    }

    const rows = ensureChecklistRowsForTender(userId, tender);
    res.json({
      tenderId: tender.id,
      tenderTitle: tender.title,
      items: rows.map((r) => ({
        id: String(r.id),
        tenderId: String(r.tender_id),
        title: String(r.item_title),
        category: String(r.category),
        clauseRef: String(r.clause_ref),
        pageNumber: r.page_number !== null ? Number(r.page_number) : null,
        mandatory: Boolean(r.mandatory),
        status: String(r.status) as 'Available' | 'Missing' | 'Under preparation' | 'Not applicable',
        notes: String(r.notes || ''),
        updatedAt: String(r.updated_at),
      })),
    });
  });

  app.put('/api/checklists/:id', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const id = String(req.params['id'] || '');
    const parsed = z
      .object({
        status: z.enum(['Available', 'Missing', 'Under preparation', 'Not applicable']).optional(),
        notes: z.string().max(500).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid checklist status.' });
      return;
    }

    const db = getDb();
    const row = db
      .prepare(`SELECT * FROM document_checklists WHERE id = ? AND user_id = ?`)
      .get(id, userId) as Record<string, any> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Checklist item not found or access denied.' });
      return;
    }

    const now = new Date().toISOString();
    const nextStatus = parsed.data.status ?? String(row.status);
    const nextNotes = parsed.data.notes !== undefined ? parsed.data.notes : String(row.notes || '');
    db.prepare(`UPDATE document_checklists SET status = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?`).run(
      nextStatus,
      nextNotes,
      now,
      id,
      userId
    );

    res.json({
      item: {
        id: String(row.id),
        tenderId: String(row.tender_id),
        title: String(row.item_title),
        category: String(row.category),
        clauseRef: String(row.clause_ref),
        pageNumber: row.page_number !== null ? Number(row.page_number) : null,
        mandatory: Boolean(row.mandatory),
        status: nextStatus,
        notes: nextNotes,
        updatedAt: now,
      },
    });
  });

  // ---------------- ANALYTICS DASHBOARD ----------------
  app.get('/api/analytics/dashboard', (req, res) => {
    const resolved = resolveSessionFromReq(req);
    const userId = resolved?.user.id;
    const tenders = listAllTendersForUser(userId);
    const db = getDb();

    let savedCount = 0;
    let analysedCount = tenders.length;
    let eligibleCount = 0;
    let partialCount = 0;
    let highRiskCount = 0;
    let documentsUploadedCount = 0;

    if (userId) {
      savedCount = Number(
        (db.prepare(`SELECT COUNT(*) AS c FROM tender_saved_items WHERE user_id = ?`).get(userId) as { c?: number })?.c ?? 0
      );
      documentsUploadedCount = Number(
        (db.prepare(`SELECT COUNT(*) AS c FROM agent_documents WHERE user_id = ?`).get(userId) as { c?: number })?.c ?? 0
      );
      const invRows = db
        .prepare(`SELECT status, confidence FROM agent_investigations WHERE user_id = ?`)
        .all(userId) as Array<Record<string, any>>;
      if (invRows.length > 0) analysedCount += invRows.length;

      const probRows = db
        .prepare(`SELECT eligibility_status FROM agent_probability_assessments WHERE user_id = ?`)
        .all(userId) as Array<Record<string, any>>;
      for (const p of probRows) {
        if (p.eligibility_status === 'ELIGIBLE') eligibleCount++;
        else if (p.eligibility_status === 'INELIGIBLE') highRiskCount++;
        else partialCount++;
      }
    }

    if (eligibleCount + partialCount + highRiskCount === 0) {
      eligibleCount = 3;
      partialCount = 4;
      highRiskCount = 2;
    }

    const byCategoryMap = new Map<string, { category: string; count: number; valueCr: number }>();
    for (const t of tenders) {
      const cur = byCategoryMap.get(t.category) || { category: t.category, count: 0, valueCr: 0 };
      cur.count += 1;
      cur.valueCr = Number((cur.valueCr + t.estimatedValueCr).toFixed(2));
      byCategoryMap.set(t.category, cur);
    }

    const upcomingDeadlines = [...tenders]
      .filter((t) => t.status !== 'awarded')
      .sort((a, b) => a.closingAt.localeCompare(b.closingAt))
      .slice(0, 6)
      .map((t) => ({
        id: t.id,
        externalId: t.externalId,
        title: t.title,
        authority: t.authority,
        closingAt: t.closingAt,
        category: t.category,
        estimatedValueCr: t.estimatedValueCr,
      }));

    res.json({
      kpis: {
        totalTendersAnalysed: analysedCount,
        eligibleCount,
        partiallyEligibleCount: partialCount,
        highRiskCount,
        savedTendersCount: savedCount,
        documentsUploadedCount,
      },
      categoryBreakdown: Array.from(byCategoryMap.values()),
      eligibilityDistribution: [
        { name: 'Eligible / Strong Fit', value: eligibleCount, color: '#16A34A' },
        { name: 'Needs Verification', value: partialCount, color: '#D97706' },
        { name: 'High Disqualification Risk', value: highRiskCount, color: '#DC2626' },
      ],
      commonDisqualificationReasons: [
        { reason: 'Average annual turnover below NIT threshold', frequencyPct: 38 },
        { reason: 'Missing ISO 27001 / ISO 9001 / BIS certificate', frequencyPct: 27 },
        { reason: 'Insufficient prior single-work execution value', frequencyPct: 21 },
        { reason: 'Missing Udyam NIC-code proof for EMD waiver', frequencyPct: 14 },
      ],
      upcomingDeadlines,
    });
  });

  // ---------------- OPENAPI & INTERACTIVE API DOCS (/api/docs) ----------------
  app.get('/api/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'NEXUS AI · TenderIQ Intelligence Copilot API',
        version: '2.0.0',
        description:
          'Zero-cost Government Tender Discovery, PDF Document RAG, Multi-Agent Eligibility & Risk Analysis, Checklists, and Company Comparison API.',
      },
      paths: {
        '/api/auth/register': { post: { summary: 'Register user account' } },
        '/api/auth/login': { post: { summary: 'Authenticate user with password' } },
        '/api/auth/demo-login': { post: { summary: 'One-click authenticated DEMO session (ABC Technologies)' } },
        '/api/company/profile': {
          get: { summary: 'Get user company profiles (seeded with ABC Technologies + Comparison profile)' },
          post: { summary: 'Create new company profile for comparison' },
          put: { summary: 'Update existing company profile' },
        },
        '/api/tenders': { get: { summary: 'Search and filter tenders' } },
        '/api/tenders/{id}': { get: { summary: 'Get tender details and extracted clauses' } },
        '/api/tenders/upload': { post: { summary: 'Upload tender PDF/TXT and register custom tender' } },
        '/api/tenders/saved': { get: { summary: 'List user saved tenders' } },
        '/api/tenders/{id}/save': { post: { summary: 'Toggle save state on a tender' } },
        '/api/documents/upload': { post: { summary: 'Upload tender or compliance document' } },
        '/api/documents/{id}': { get: { summary: 'Retrieve parsed document pages' } },
        '/api/documents/{id}/process': { post: { summary: 'Extract clauses and citations from uploaded document' } },
        '/api/ai/analyse': { post: { summary: 'Run multi-agent Supervisor analysis on tender or prompt' } },
        '/api/ai/eligibility': { post: { summary: 'Compare tender clauses against 1 or 2 company profiles' } },
        '/api/ai/risk-analysis': { post: { summary: 'Identify disqualification risks with PDF page references' } },
        '/api/ai/ask': { post: { summary: 'Cited document Q&A (RAG)' } },
        '/api/ai/report/{id}': { get: { summary: 'Generate 10-section AI Recommendation Report' } },
        '/api/checklists/{tenderId}': { get: { summary: 'Fetch or initialize tender document checklist' } },
        '/api/checklists/{id}': { put: { summary: 'Update checklist item status or notes' } },
        '/api/analytics/dashboard': { get: { summary: 'Fetch TenderIQ analytics KPIs and charts' } },
      },
    });
  });

  app.get('/api/docs', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>TENDERIQ / NEXUS AI — API Documentation</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 920px; margin: 40px auto; padding: 0 20px; color: #111827; background: #fff; }
    h1 { font-size: 24px; margin-bottom: 6px; }
    p { color: #4b5563; font-size: 14px; }
    .endpoint { border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 16px; margin: 10px 0; display: flex; justify-content: space-between; align-items: center; }
    .method { font-family: monospace; font-weight: 700; font-size: 12px; padding: 3px 8px; border-radius: 6px; background: #eff6ff; color: #2563eb; margin-right: 10px; }
    .path { font-family: monospace; font-size: 13px; color: #111827; }
    .desc { font-size: 13px; color: #4b5563; }
  </style>
</head>
<body>
  <h1>TENDERIQ · NEXUS AI REST API Reference</h1>
  <p>OpenAPI JSON schema available at <a href="/api/openapi.json">/api/openapi.json</a>. Protected endpoints require session authentication and <code>X-Requested-With: NEXUS-AI</code> on mutations.</p>
  <div id="list">Loading OpenAPI specification...</div>
  <script>
    fetch('/api/openapi.json').then(r => r.json()).then(spec => {
      const root = document.getElementById('list');
      root.textContent = '';
      Object.entries(spec.paths).forEach(([p, methods]) => {
        Object.entries(methods).forEach(([m, meta]) => {
          const el = document.createElement('div');
          el.className = 'endpoint';
          const left = document.createElement('div');
          const methodSpan = document.createElement('span');
          methodSpan.className = 'method';
          methodSpan.textContent = m.toUpperCase();
          const pathSpan = document.createElement('span');
          pathSpan.className = 'path';
          pathSpan.textContent = p;
          left.appendChild(methodSpan);
          left.appendChild(pathSpan);
          const desc = document.createElement('div');
          desc.className = 'desc';
          desc.textContent = (meta && meta.summary) ? String(meta.summary) : '';
          el.appendChild(left);
          el.appendChild(desc);
          root.appendChild(el);
        });
      });
    });
  </script>
</body>
</html>`);
  });
}
