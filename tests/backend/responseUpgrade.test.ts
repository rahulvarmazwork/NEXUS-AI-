import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Isolate SQLite test DB before importing backend modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-response-upgrade-'));
process.env.AUTH_DB_PATH = path.join(tempDir, 'nexus_resp_test.db');
process.env.UPLOAD_STORAGE_DIR = path.join(tempDir, 'uploads');
process.env.ALLOW_PAID_CLOUD_AI = 'false';

const { createApp } = await import('../../backend/src/app.ts');
const { getDb } = await import('../../backend/src/config/database.ts');
const { AUTH_CONSTANTS } = await import('../../backend/src/config/environment.ts');
const { hashPassword, generateId, generateOpaqueToken, sha256Hex } = await import(
  '../../backend/src/services/securityService.ts'
);
const {
  detectIncompleteResponse,
  INSUFFICIENT_WIN_PROBABILITY_DISCLOSURE,
  ZERO_DOCS_DISCLOSURE,
} = await import('../../ai-engine/llm/geminiClient.ts');
const { MarkdownMessage } = await import('../../src/components/agent/MarkdownMessage.tsx');

function buildTwoPagePdfBuffer(page1Text: string, page2Text: string): Buffer {
  const s1 = zlib.deflateSync(Buffer.from(`BT /F1 12 Tf 72 720 Td (${page1Text}) Tj ET`, 'latin1'));
  const s2 = zlib.deflateSync(Buffer.from(`BT /F1 12 Tf 72 720 Td (${page2Text}) Tj ET`, 'latin1'));
  return Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${s1.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'),
    s1,
    Buffer.from(`\nendstream\nendobj\n2 0 obj\n<< /Length ${s2.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'),
    s2,
    Buffer.from(`\nendstream\nendobj\n%%EOF`, 'latin1'),
  ]);
}

async function setupServerAndUser() {
  const db = getDb();
  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as import('node:net').AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const uid = generateId('usr');
  const now = new Date().toISOString();
  const expires = new Date(Date.now() + AUTH_CONSTANTS.sessionTtlMs).toISOString();
  const pwHash = await hashPassword('StrongPass2026!');
  db.prepare(
    `INSERT INTO users (id, email, email_verified, password_hash, full_name, role, created_at, updated_at)
     VALUES (?, ?, 1, ?, ?, 'business_supplier', ?, ?)`
  ).run(uid, 'verifier@nexus.test', pwHash, 'Verifier User', now, now);

  const rawToken = generateOpaqueToken(32);
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, device_label, created_at, last_seen_at, expires_at, is_suspicious)
     VALUES (?, ?, ?, 'test-agent', '127.0.0.1', 'Test Client', ?, ?, ?, 0)`
  ).run(generateId('sess'), uid, sha256Hex(rawToken), now, now, expires);

  return {
    db,
    server,
    baseUrl,
    userId: uid,
    cookie: `${AUTH_CONSTANTS.sessionCookieName}=${rawToken}`,
  };
}

test('NEXUS AI 8-scenario Markdown rendering, 6-step tender intelligence, citations & completeness checks', async (t) => {
  const { db, server, baseUrl, userId, cookie } = await setupServerAndUser();

  t.after(() => {
    server.closeAllConnections?.();
    server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const api = async (method: string, route: string, body?: unknown) => {
    const resp = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        Cookie: cookie,
        'X-Requested-With': 'NEXUS-AI',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: resp.status, json: (await resp.json()) as any };
  };

  // Scenario 1, 2, 4, 5, 6: Long 6-step tender analysis, zero documents, incomplete company profile, insufficient historical data
  const longRes = await api('POST', '/api/agent/start', {
    problem_statement: 'Analyze NHAI 33 kV underground power shifting tender eligibility and risks',
    tender_id: 'tnd-mh-01',
    agent_mode: 'agent',
    company_profile: {
      legalName: 'Verify Corp Pvt Ltd',
      turnoverCr: null,
      yearsExperience: null,
      gstRegistered: false,
      certifications: [],
    },
  });
  assert.equal(longRes.status, 201);
  const assistantText: string =
    longRes.json.report.messages.find((m: any) => m.role === 'assistant')?.content || '';

  // Exact 6-step headings present in order
  const requiredSteps = [
    '## STEP 1 — TENDER OVERVIEW',
    '## STEP 2 — ELIGIBILITY & BID READINESS',
    '## STEP 3 — DOCUMENTS & COMPLIANCE',
    '## STEP 4 — COMPETITION & WINNING INSIGHTS',
    '## STEP 5 — RISKS & ACTION PLAN',
    '## STEP 6 — FINAL BID RECOMMENDATION',
  ];
  let prevIdx = -1;
  for (const stepHeading of requiredSteps) {
    const idx = assistantText.indexOf(stepHeading);
    assert.ok(idx > prevIdx, `Missing or out-of-order heading: ${stepHeading}`);
    prevIdx = idx;
  }

  // Exact disclosures for Scenario 4 (0 docs) and Scenario 6 (insufficient historical data)
  assert.ok(assistantText.includes(ZERO_DOCS_DISCLOSURE), 'Must disclose 0 documents analyzed verbatim');
  assert.ok(
    assistantText.includes(INSUFFICIENT_WIN_PROBABILITY_DISCLOSURE),
    'Must state insufficient verified historical data disclosure verbatim'
  );

  // Scenario 5: Incomplete evidence must not be marked PASS
  assert.ok(assistantText.includes('UNVERIFIED'), 'Incomplete criteria must be marked UNVERIFIED');
  const checks = longRes.json.report.eligibilityChecks as Array<{ status: string }>;
  assert.equal(checks.some((c) => c.status === 'PASS'), false, 'Missing evidence must never be PASS');

  // Scenario 1, 2, 8: Render via react-markdown + remark-gfm (tables, code, checklists, links, zero raw Markdown symbols)
  const multiTableMarkdown = `${assistantText}

\`\`\`json
{"tenderId": "NHAI/MH/2026/041", "status": "UNVERIFIED"}
\`\`\`

- [ ] Upload audited CA turnover certificate
- [x] Confirm portal closing date`;

  const html = renderToStaticMarkup(
    React.createElement(MarkdownMessage, { content: multiTableMarkdown, idPrefix: 'verify' })
  );

  assert.ok(html.includes('<h2'), 'Must render Markdown headings as <h2> tags');
  assert.ok(html.includes('<table'), 'Must render Markdown tables as <table> tags');
  assert.ok(html.includes('overflow-x-auto'), 'Mobile tables/code blocks must have horizontal scroll wrapper');
  assert.ok(html.includes('type="checkbox"'), 'Must render GFM checklists as checkboxes');
  assert.ok(html.includes('language-json'), 'Must render fenced code blocks with syntax highlighting');
  assert.equal(html.includes('dangerouslySetInnerHTML'), false);
  assert.equal(/##\s+STEP\s+1/.test(html), false, 'Rendered HTML must not show raw ## heading tokens');

  // Scenario 3: Citations with PDF page references after uploading a 2-page PDF
  const threadId = longRes.json.report.investigation.threadId;
  const pdfBuf = buildTwoPagePdfBuffer(
    'Page 1 General Tender Instructions NHAI Maharashtra.',
    'Clause 4.9: Minimum Average Annual Turnover shall be Rs 25 Crore with 24-month defect liability period.'
  );
  const uploadRes = await api('POST', '/api/agent/upload', {
    thread_id: threadId,
    fileName: 'nhai_rfp_clauses.pdf',
    fileBase64: `data:application/pdf;base64,${pdfBuf.toString('base64')}`,
    reassess: true,
  });
  assert.equal(uploadRes.status, 201);

  const chatQa = await api('POST', '/api/agent/chat', {
    thread_id: threadId,
    message: 'What is the defect liability period and annual turnover clause in the uploaded PDF?',
    agent_mode: 'analysis',
  });
  assert.equal(chatQa.status, 200);
  const qaMsg: string = chatQa.json.report.messages.at(-1)?.content || '';
  assert.ok(qaMsg.includes('nhai_rfp_clauses.pdf'), 'Response should cite uploaded PDF filename');
  assert.ok(/p\.\s*2/i.test(qaMsg), 'Response should cite exact PDF page reference (p. 2)');
  assert.equal(qaMsg.includes(ZERO_DOCS_DISCLOSURE), false, 'Zero-doc disclosure must vanish once PDF is analyzed');

  // Scenario 7: Stream interruption / output truncation completeness detection & honest persistence
  assert.equal(detectIncompleteResponse('## STEP 1 — TENDER OVERVIEW\n| Field | Details |\n| --- | --- |', true).incomplete, true);
  assert.equal(detectIncompleteResponse('## STEP 1 — TENDER OVERVIEW\n```json\n{"a": 1}', true).incomplete, true);
  assert.equal(
    detectIncompleteResponse(
      '## STEP 1 — TENDER OVERVIEW\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n## STEP 2 — ELIGIBILITY & BID READINESS\nUnfinished,',
      true
    ).incomplete,
    true
  );
  assert.equal(
    detectIncompleteResponse('## STEP 1 — TENDER OVERVIEW\nText', false, 'max_tokens').incomplete,
    true
  );
  assert.equal(detectIncompleteResponse(assistantText, true).incomplete, false);

  // Verify partial/interrupted DB rows surface executionStatus accurately rather than 'completed'
  const partialMsgId = generateId('msg');
  db.prepare(
    `INSERT INTO agent_messages (id, thread_id, user_id, role, content, language, agent_mode, execution_status, step_events_json, citations_json, follow_up_prompts_json, created_at)
     VALUES (?, ?, ?, 'assistant', '## STEP 1 — TENDER OVERVIEW\nPartial output...', 'en', 'agent', 'partial', '[]', '[]', '[]', ?)`
  ).run(partialMsgId, threadId, userId, new Date().toISOString());

  const reportWithPartial = await api('GET', `/api/agent/report/${threadId}`);
  assert.equal(reportWithPartial.status, 200);
  const fetchedPartial = reportWithPartial.json.report.messages.find((m: any) => m.id === partialMsgId);
  assert.equal(fetchedPartial.executionStatus, 'partial', 'Incomplete/partial message status must be preserved');
});
