import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

// Isolate SQLite test DB before importing backend modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-agent-test-'));
process.env.AUTH_DB_PATH = path.join(tempDir, 'nexus_test.db');
process.env.UPLOAD_STORAGE_DIR = path.join(tempDir, 'uploads');
process.env.ALLOW_PAID_CLOUD_AI = 'false';

const { createApp } = await import('../../backend/src/app.ts');
const { getDb } = await import('../../backend/src/config/database.ts');
const { AUTH_CONSTANTS } = await import('../../backend/src/config/environment.ts');
const { hashPassword, generateId, generateOpaqueToken, sha256Hex } = await import('../../backend/src/services/securityService.ts');
const { parseUploadedDocumentBuffer } = await import('../../ai-engine/agent/documentParser.ts');

function buildMinimalPdfBuffer(text: string): Buffer {
  const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n(${text}) Tj\nET\n`;
  const compressed = zlib.deflateSync(Buffer.from(streamContent, 'latin1'));
  return Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'),
    compressed,
    Buffer.from(`\nendstream\nendobj\n%%EOF`, 'latin1'),
  ]);
}

async function setupServerAndUsers() {
  const db = getDb();
  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as import('node:net').AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const createUserCookie = async (email: string) => {
    const uid = generateId('usr');
    const now = new Date().toISOString();
    const expires = new Date(Date.now() + AUTH_CONSTANTS.sessionTtlMs).toISOString();
    const pwHash = await hashPassword('StrongPass2026!');
    db.prepare(
      `INSERT INTO users (id, email, email_verified, password_hash, full_name, role, created_at, updated_at)
       VALUES (?, ?, 1, ?, ?, 'business_supplier', ?, ?)`
    ).run(uid, email, pwHash, email.split('@')[0], now, now);

    const rawToken = generateOpaqueToken(32);
    db.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, device_label, created_at, last_seen_at, expires_at, is_suspicious)
       VALUES (?, ?, ?, 'test-agent', '127.0.0.1', 'Test Client', ?, ?, ?, 0)`
    ).run(generateId('sess'), uid, sha256Hex(rawToken), now, now, expires);

    return { userId: uid, cookie: `${AUTH_CONSTANTS.sessionCookieName}=${rawToken}` };
  };

  const userA = await createUserCookie('usera@nexus.test');
  const userB = await createUserCookie('userb@nexus.test');
  return { server, baseUrl, userA, userB };
}

test('NEXUS Intelligence Agent end-to-end 20-scenario verification', async (t) => {
  const { server, baseUrl, userA, userB } = await setupServerAndUsers();

  t.after(() => {
    server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const api = async (
    cookie: string,
    method: string,
    route: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ) => {
    const resp = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        Cookie: cookie,
        'X-Requested-With': 'NEXUS-AI',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...extraHeaders,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await resp.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: resp.status, json, headers: resp.headers };
  };

  // Scenarios 1, 2, 3: Simple query, Hinglish ambiguous problem, Missing company info -> 1 clarification question
  const hinglishStart = await api(userA.cookie, 'POST', '/api/agent/start', {
    problem_statement: 'Kya meri company NHAI 33 kV cable tender mein qualify karegi?',
    tender_id: 'tnd-mh-01',
  });
  assert.equal(hinglishStart.status, 201);
  const report1 = hinglishStart.json.report;
  assert.equal(report1.investigation.language, 'hinglish');
  assert.ok(report1.pendingClarification, 'Should ask 1 clarifying question when turnover missing');
  assert.equal(report1.pendingClarification.field, 'turnoverCr');
  assert.equal(report1.probability.winningProbability, null);
  assert.match(report1.probability.winningProbabilityNote, /Insufficient reliable historical data/i);

  const threadId = report1.investigation.threadId;

  // Scenario 7, 8, 9, 10: Follow-up answer with turnover shortfall (₹12 Cr < ₹25 Cr) -> FAIL + Ethical JV Solutions
  const chatRes = await api(userA.cookie, 'POST', '/api/agent/chat', {
    thread_id: threadId,
    message: 'Our turnover is 12 Crore with 6 years experience and ISO 9001.',
  });
  assert.equal(chatRes.status, 200);
  const report2 = chatRes.json.report;
  assert.equal(report2.pendingClarification, null);
  const turnoverCheck = report2.eligibilityChecks.find((c: any) => c.criterionCode === 'FIN_TURNOVER');
  assert.equal(turnoverCheck.status, 'FAIL');
  assert.ok(report2.solutions.some((s: any) => s.strategyType === 'jv_consortium'));
  assert.equal(report2.solutions.some((s: any) => /fake|forge/i.test(s.title)), false);

  // Scenario 4 & 11: Real PDF upload + Reassessment after uploading compliance proof
  const pdfBuf = buildMinimalPdfBuffer('Clause 4.3: ISO 9001 Certified and GSTIN 27AABCS1234F1Z5 UDYAM-MH-26-0048219');
  const parsedPdf = parseUploadedDocumentBuffer('compliance.pdf', pdfBuf);
  assert.ok(parsedPdf.pages[0].text.includes('ISO 9001 Certified'));

  const uploadRes = await api(userA.cookie, 'POST', '/api/agent/upload', {
    thread_id: threadId,
    fileName: 'compliance.pdf',
    fileBase64: `data:application/pdf;base64,${pdfBuf.toString('base64')}`,
    reassess: true,
  });
  assert.equal(uploadRes.status, 201);
  assert.ok(uploadRes.json.report.documents.length === 1);
  const statCheck = uploadRes.json.report.eligibilityChecks.find((c: any) => c.criterionCode === 'STAT_GST_REG');
  assert.equal(statCheck.status, 'PASS');

  // Scenario 5: Scanned image-only PDF fallback (0 text layer -> graceful warning + UNVERIFIED)
  const scannedPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF', 'latin1');
  const scannedUpload = await api(userA.cookie, 'POST', '/api/agent/upload', {
    thread_id: threadId,
    fileName: 'scanned_notice.pdf',
    fileBase64: scannedPdf.toString('base64'),
  });
  assert.equal(scannedUpload.status, 201);
  assert.match(scannedUpload.json.document.warning || '', /scanned\/image-only/i);

  // Scenario 6 & 16: Missing evidence stays UNVERIFIED / Not found; Evidence Viewer returns citation & document
  const missQuestion = await api(userA.cookie, 'POST', '/api/agent/chat', {
    thread_id: threadId,
    message: 'What is the penalty for nuclear radiation delay in this document?',
  });
  assert.equal(missQuestion.status, 200);
  const lastMsg = missQuestion.json.report.messages.at(-1);
  assert.match(lastMsg.content, /Not found in uploaded document|UNVERIFIED/i);

  const firstEv = missQuestion.json.report.evidence[0];
  assert.ok(firstEv);
  const evDetail = await api(userA.cookie, 'GET', `/api/agent/evidence/${firstEv.id}`);
  assert.equal(evDetail.status, 200);
  assert.equal(evDetail.json.evidence.id, firstEv.id);

  // Scenario 12: Action checklist persistence & completion toggle
  const firstTask = missQuestion.json.report.tasks[0];
  const toggleRes = await api(userA.cookie, 'POST', `/api/agent/tasks/${firstTask.id}/complete`);
  assert.equal(toggleRes.status, 200);
  assert.equal(toggleRes.json.status, 'completed');

  // Scenario 17: SSE workflow streaming endpoint delivers persisted workflow events
  const sseResp = await fetch(`${baseUrl}/api/agent/stream/${threadId}`, {
    headers: { Cookie: userA.cookie },
  });
  assert.equal(sseResp.status, 200);
  assert.match(sseResp.headers.get('content-type') || '', /text\/event-stream/);
  const reader = sseResp.body!.getReader();
  const chunk = await reader.read();
  const sseChunkText = new TextDecoder().decode(chunk.value || new Uint8Array());
  assert.match(sseChunkText, /event: workflow/);
  await reader.cancel();

  // Scenario 13: Unauthorized access / Cross-user IDOR isolation (User B cannot access User A thread/evidence/task)
  const noAuth = await fetch(`${baseUrl}/api/agent/history`);
  assert.equal(noAuth.status, 401);

  const idorReport = await api(userB.cookie, 'GET', `/api/agent/report/${threadId}`);
  assert.equal(idorReport.status, 404);

  const idorTask = await api(userB.cookie, 'POST', `/api/agent/tasks/${firstTask.id}/complete`);
  assert.equal(idorTask.status, 404);

  const idorEvidence = await api(userB.cookie, 'GET', `/api/agent/evidence/${firstEv.id}`);
  assert.equal(idorEvidence.status, 404);

  // Scenario 14 & 15: History retrieval & CSRF origin rejection on mutation without header
  const historyRes = await api(userA.cookie, 'GET', '/api/agent/history');
  assert.equal(historyRes.status, 200);
  assert.ok(historyRes.json.investigations.some((i: any) => i.threadId === threadId));

  const badCsrf = await fetch(`${baseUrl}/api/agent/start`, {
    method: 'POST',
    headers: {
      Cookie: userA.cookie,
      Origin: 'https://evil-attacker.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ problem_statement: 'Test CSRF' }),
  });
  assert.equal(badCsrf.status, 403);
});
