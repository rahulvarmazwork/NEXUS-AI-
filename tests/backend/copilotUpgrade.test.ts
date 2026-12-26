import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolate SQLite test DB and upload storage before importing backend modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-copilot-test-'));
process.env.AUTH_DB_PATH = path.join(tempDir, 'nexus_copilot_test.db');
process.env.UPLOAD_STORAGE_DIR = path.join(tempDir, 'uploads');
process.env.ALLOW_PAID_CLOUD_AI = 'false';

const { createApp } = await import('../../backend/src/app.ts');
const { getDb } = await import('../../backend/src/config/database.ts');
const { AUTH_CONSTANTS } = await import('../../backend/src/config/environment.ts');
const {
  hashPassword,
  generateId,
  generateOpaqueToken,
  sha256Hex,
} = await import('../../backend/src/services/securityService.ts');

// Minimal valid 1x1 PNG buffer (authentic magic bytes + IHDR + IDAT + IEND)
const VALID_PNG_BASE64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function setupServerAndUsers(tag = 'main') {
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
    ).run(uid, email, pwHash, `User ${email.split('@')[0]}`, now, now);

    const rawToken = generateOpaqueToken(32);
    db.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, device_label, created_at, last_seen_at, expires_at, is_suspicious)
       VALUES (?, ?, ?, 'test-agent', '127.0.0.1', 'Test Client', ?, ?, ?, 0)`
    ).run(generateId('sess'), uid, sha256Hex(rawToken), now, now, expires);

    return { userId: uid, email, cookie: `${AUTH_CONSTANTS.sessionCookieName}=${rawToken}` };
  };

  const userA = await createUserCookie(`alice.${tag}@nexus.test`);
  const userB = await createUserCookie(`bob.${tag}@nexus.test`);
  return { db, server, baseUrl, userA, userB };
}

test('NEXUS Copilot Upgrade: modes, search, CRUD, feedback, sharing, uploads, security', async (t) => {
  const { db, server, baseUrl, userA, userB } = await setupServerAndUsers();

  t.after(() => {
    server.closeAllConnections?.();
    server.close();
  });

  const api = async (
    cookie: string | null,
    method: string,
    route: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ) => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'NEXUS-AI',
      ...extraHeaders,
    };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const resp = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return { status: resp.status, headers: resp.headers, json: await resp.json() };
    }
    return { status: resp.status, headers: resp.headers, buffer: Buffer.from(await resp.arrayBuffer()) };
  };

  // 1. All 4 agent modes produce genuinely distinct backend events & outputs
  const modes = ['quick', 'research', 'analysis', 'agent'] as const;
  const threadIds: Record<string, string> = {};
  const eventCounts: Record<string, number> = {};

  for (const mode of modes) {
    const res = await api(userA.cookie, 'POST', '/api/agent/start', {
      problem_statement: `Evaluate Maharashtra e-Governance IT tender eligibility in ${mode} mode with secretphrase_${mode}_881`,
      tender_id: 'tnd-it-01',
      agent_mode: mode,
      company_profile: {
        legalName: 'Private Corp Pvt Ltd',
        turnoverCr: 1.5,
        yearsExperience: 4,
        gstRegistered: true,
        isMsme: true,
      },
    });
    assert.equal(res.status, 201, `expected 201 for mode ${mode}`);
    const report = res.json.report;
    assert.equal(report.investigation.agentMode, mode);
    threadIds[mode] = report.investigation.threadId;
    eventCounts[mode] = new Set(report.events.map((e: any) => e.nodeName)).size;
  }

  assert.ok(eventCounts.quick < eventCounts.agent, `quick (${eventCounts.quick}) should run fewer stages than agent (${eventCounts.agent})`);
  assert.ok(eventCounts.analysis < eventCounts.agent, `analysis (${eventCounts.analysis}) should skip full agent bloat (${eventCounts.agent})`);
  assert.ok(eventCounts.research < eventCounts.agent, `research (${eventCounts.research}) should run focused research stages vs agent (${eventCounts.agent})`);

  const mainThread = threadIds.agent;

  // 2. Search by title and by message content with matchSnippet
  const searchByContent = await api(userA.cookie, 'GET', '/api/agent/history?q=secretphrase_research_881');
  assert.equal(searchByContent.status, 200);
  assert.equal(searchByContent.json.investigations.length, 1);
  assert.equal(searchByContent.json.investigations[0].threadId, threadIds.research);
  assert.ok(
    searchByContent.json.investigations[0].matchSnippet?.includes('secretphrase_research_881'),
    'expected matchSnippet to contain matched message content'
  );

  // 3. Rename, Pin/Unpin, Archive/Restore
  const patchRes = await api(userA.cookie, 'PATCH', `/api/agent/threads/${mainThread}`, {
    title: 'Renamed Tender Strategy Thread',
    pinned: true,
    archived: true,
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.json.title, 'Renamed Tender Strategy Thread');
  assert.equal(patchRes.json.pinned, true);
  assert.equal(patchRes.json.archived, true);

  // Archived thread excluded by default
  const activeHistory = await api(userA.cookie, 'GET', '/api/agent/history');
  assert.equal(
    activeHistory.json.investigations.some((i: any) => i.threadId === mainThread),
    false,
    'archived thread should be hidden by default'
  );
  const fullHistory = await api(userA.cookie, 'GET', '/api/agent/history?includeArchived=true');
  const archivedHit = fullHistory.json.investigations.find((i: any) => i.threadId === mainThread);
  assert.ok(archivedHit, 'archived thread should appear when includeArchived=true');
  assert.equal(archivedHit.title, 'Renamed Tender Strategy Thread');
  assert.equal(archivedHit.pinned, true);

  // Restore thread
  const restoreRes = await api(userA.cookie, 'PATCH', `/api/agent/threads/${mainThread}`, { archived: false });
  assert.equal(restoreRes.status, 200);
  assert.equal(restoreRes.json.archived, false);

  // 4. Persisted Feedback (helpful / not_helpful)
  const reportRes = await api(userA.cookie, 'GET', `/api/agent/report/${mainThread}`);
  assert.equal(reportRes.status, 200);
  const assistantMsg = reportRes.json.report.messages.find((m: any) => m.role === 'assistant');
  assert.ok(assistantMsg, 'assistant message must exist');

  const fbRes = await api(userA.cookie, 'POST', `/api/agent/messages/${assistantMsg.id}/feedback`, {
    rating: 'helpful',
  });
  assert.equal(fbRes.status, 200);
  const reportAfterFb = await api(userA.cookie, 'GET', `/api/agent/report/${mainThread}`);
  const msgAfterFb = reportAfterFb.json.report.messages.find((m: any) => m.id === assistantMsg.id);
  assert.equal(msgAfterFb.feedback, 'helpful');

  // 5. Image upload validation (valid PNG accepted with honest no-vision notice; fake PNG & SVG rejected)
  const badSvg = await api(userA.cookie, 'POST', '/api/agent/upload', {
    thread_id: mainThread,
    fileName: 'exploit.svg',
    fileBase64: `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64')}`,
  });
  assert.equal(badSvg.status, 400, 'SVG upload must be rejected');

  const fakePng = await api(userA.cookie, 'POST', '/api/agent/upload', {
    thread_id: mainThread,
    fileName: 'spoof.png',
    fileBase64: `data:image/png;base64,${Buffer.from('NOT_A_REAL_PNG_HEADER').toString('base64')}`,
  });
  assert.equal(fakePng.status, 400, 'Mismatched PNG magic bytes must be rejected');

  const goodPng = await api(userA.cookie, 'POST', '/api/agent/upload', {
    thread_id: mainThread,
    fileName: 'clause_photo.png',
    fileBase64: VALID_PNG_BASE64,
    reassess: true,
  });
  assert.equal(goodPng.status, 201, 'Valid PNG should be accepted');
  const uploadedDocId = goodPng.json.document.id;
  assert.ok(
    String(goodPng.json.document.warning || '').toLowerCase().includes('vision'),
    'Image upload must surface honest zero-cost no-vision notice'
  );

  // Authenticated raw image download has nosniff header
  const rawImg = await api(userA.cookie, 'GET', `/api/agent/documents/${uploadedDocId}/raw`);
  assert.equal(rawImg.status, 200);
  assert.equal(rawImg.headers.get('content-type'), 'image/png');
  assert.equal(rawImg.headers.get('x-content-type-options'), 'nosniff');

  // Record disk path to verify cleanup on delete
  const docRow = db
    .prepare(`SELECT stored_name FROM agent_documents WHERE id = ?`)
    .get(uploadedDocId) as { stored_name: string } | undefined;
  assert.ok(docRow?.stored_name);
  const diskFilePath = path.join(process.env.UPLOAD_STORAGE_DIR!, 'agent_documents', docRow.stored_name);
  assert.ok(fs.existsSync(diskFilePath), 'uploaded PNG file must exist on disk');

  // 6. Share link lifecycle: hashed storage, sanitized snapshot, document opt-in, revoke, expiry, invalid
  const shareCreate = await api(userA.cookie, 'POST', `/api/agent/threads/${mainThread}/share`, {
    expiresInHours: 24,
    includeDocuments: false,
  });
  assert.equal(shareCreate.status, 201);
  const rawToken1: string = shareCreate.json.token;
  assert.ok(rawToken1.length >= 32);

  // DB must NOT store raw plaintext token
  const dbShare = db
    .prepare(`SELECT token_hash FROM shared_conversations WHERE thread_id = ?`)
    .get(mainThread) as { token_hash: string };
  assert.equal(dbShare.token_hash, sha256Hex(rawToken1));
  assert.notEqual(dbShare.token_hash, rawToken1);

  // Public view strips private account details & excludes documents by default
  const publicView1 = await api(null, 'GET', `/api/shared/${rawToken1}`);
  assert.equal(publicView1.status, 200);
  const serialized1 = JSON.stringify(publicView1.json.conversation);
  assert.ok(!serialized1.includes(userA.email), 'shared view must strip user email');
  assert.ok(!serialized1.includes(userA.userId), 'shared view must strip userId');
  assert.equal(publicView1.json.conversation.documents, undefined, 'documents must be omitted when includeDocuments=false');

  // Rotate with includeDocuments=true -> metadata included, still no raw paths/email
  const shareCreate2 = await api(userA.cookie, 'POST', `/api/agent/threads/${mainThread}/share`, {
    expiresInHours: 24,
    includeDocuments: true,
  });
  assert.equal(shareCreate2.status, 201);
  const rawToken2: string = shareCreate2.json.token;

  // Previous rotated token should now return 410 (revoked) or 404
  const oldPublic = await api(null, 'GET', `/api/shared/${rawToken1}`);
  assert.ok(oldPublic.status === 404 || oldPublic.status === 410);

  const publicView2 = await api(null, 'GET', `/api/shared/${rawToken2}`);
  assert.equal(publicView2.status, 200);
  assert.equal(publicView2.json.conversation.documents.length, 1);
  assert.equal(publicView2.json.conversation.documents[0].fileName, 'clause_photo.png');
  assert.ok(!JSON.stringify(publicView2.json.conversation).includes(docRow.stored_name));

  // Force expiry -> 410
  db.prepare(`UPDATE shared_conversations SET expires_at = ? WHERE token_hash = ?`).run(
    new Date(Date.now() - 60_000).toISOString(),
    sha256Hex(rawToken2)
  );
  const expiredView = await api(null, 'GET', `/api/shared/${rawToken2}`);
  assert.equal(expiredView.status, 410);

  // Revoke -> 410
  db.prepare(`UPDATE shared_conversations SET expires_at = NULL WHERE token_hash = ?`).run(sha256Hex(rawToken2));
  const revokeRes = await api(userA.cookie, 'DELETE', `/api/agent/threads/${mainThread}/share`);
  assert.equal(revokeRes.status, 200);
  const revokedView = await api(null, 'GET', `/api/shared/${rawToken2}`);
  assert.equal(revokedView.status, 410);

  // Invalid token -> 404
  const invalidView = await api(null, 'GET', `/api/shared/${'x'.repeat(40)}`);
  assert.equal(invalidView.status, 404);

  // 7. Cross-user IDOR isolation & CSRF rejection
  assert.equal((await api(userB.cookie, 'PATCH', `/api/agent/threads/${mainThread}`, { title: 'Hijack' })).status, 404);
  assert.equal((await api(userB.cookie, 'DELETE', `/api/agent/threads/${mainThread}`)).status, 404);
  assert.equal((await api(userB.cookie, 'POST', `/api/agent/messages/${assistantMsg.id}/feedback`, { rating: 'not_helpful' })).status, 404);
  assert.equal((await api(userB.cookie, 'POST', `/api/agent/threads/${mainThread}/share`, {})).status, 404);
  assert.equal((await api(userB.cookie, 'GET', `/api/agent/documents/${uploadedDocId}/raw`)).status, 404);

  const csrfResp = await fetch(`${baseUrl}/api/agent/threads/${mainThread}`, {
    method: 'PATCH',
    headers: {
      Cookie: userA.cookie,
      'Content-Type': 'application/json',
      Origin: 'https://evil.example',
    },
    body: JSON.stringify({ title: 'Cross-origin attempt' }),
  });
  assert.equal(csrfResp.status, 403, 'cross-origin mutation without CSRF header must return 403');

  // 8. Permanent delete removes DB row + uploaded disk file
  const delRes = await api(userA.cookie, 'DELETE', `/api/agent/threads/${mainThread}`);
  assert.equal(delRes.status, 200);
  assert.equal(delRes.json.deleted, true);
  assert.ok(delRes.json.filesRemoved >= 1);
  assert.equal(fs.existsSync(diskFilePath), false, 'uploaded file must be removed from disk');
  assert.equal((await api(userA.cookie, 'GET', `/api/agent/report/${mainThread}`)).status, 404);
});

test('NEXUS AI Agent connected tools: historical winners, tender comparison, EMD calculator', async (t) => {
  const { server, baseUrl, userA } = await setupServerAndUsers('tools');
  t.after(() => {
    server.closeAllConnections?.();
    server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const apiPost = async (body: unknown) => {
    const resp = await fetch(`${baseUrl}/api/agent/start`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookie,
        'Content-Type': 'application/json',
        'X-Requested-With': 'NEXUS-AI',
      },
      body: JSON.stringify(body),
    });
    return { status: resp.status, json: (await resp.json()) as any };
  };

  // 1. Historical Winner Lookup
  const winnerRes = await apiPost({
    problem_statement: 'Who won previous NHAI highway tenders and railway awards?',
    agent_mode: 'research',
  });
  assert.equal(winnerRes.status, 201);
  const winnerNodes = new Set(winnerRes.json.report.events.map((e: any) => e.nodeName));
  assert.ok(winnerNodes.has('historical_winner_lookup'), 'expected historical_winner_lookup event');
  const winnerMsg = winnerRes.json.report.messages.find((m: any) => m.role === 'assistant')?.content || '';
  assert.ok(winnerMsg.includes('Historical Award & Winner Lookup'));
  assert.ok(winnerMsg.includes('Confirmed'));
  assert.ok(winnerMsg.includes('unconfirmed'));

  // 2. Tender Comparison
  const cmpRes = await apiPost({
    problem_statement: 'Compare IT and railway tenders side by side',
    agent_mode: 'analysis',
  });
  assert.equal(cmpRes.status, 201);
  const cmpNodes = new Set(cmpRes.json.report.events.map((e: any) => e.nodeName));
  assert.ok(cmpNodes.has('tender_comparison'), 'expected tender_comparison event');
  const cmpMsg = cmpRes.json.report.messages.find((m: any) => m.role === 'assistant')?.content || '';
  assert.ok(cmpMsg.includes('Side-by-Side Tender Comparison'));
  assert.ok(cmpMsg.includes('| Field |'));

  // 3. Deterministic EMD & Financial Calculator
  const emdRes = await apiPost({
    problem_statement: 'Calculate EMD at 2% and PBG for a ₹25 Cr tender',
    agent_mode: 'agent',
    company_profile: { isMsme: false, turnoverCr: 20, yearsExperience: 5 },
  });
  assert.equal(emdRes.status, 201);
  const emdNodes = new Set(emdRes.json.report.events.map((e: any) => e.nodeName));
  assert.ok(emdNodes.has('financial_calculator'), 'expected financial_calculator event');
  const emdMsg = emdRes.json.report.messages.find((m: any) => m.role === 'assistant')?.content || '';
  assert.ok(emdMsg.includes('Financial & EMD Calculation'));
  assert.ok(emdMsg.includes('₹50,00,000'), `expected ₹50,00,000 (2% of ₹25 Cr) in reply: ${emdMsg}`);
});

