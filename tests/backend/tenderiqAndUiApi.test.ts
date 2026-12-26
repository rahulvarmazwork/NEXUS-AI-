import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-tenderiq-test-'));
process.env.AUTH_DB_PATH = path.join(tempDir, 'tenderiq_test.db');
process.env.UPLOAD_STORAGE_DIR = path.join(tempDir, 'uploads');
process.env.ALLOW_PAID_CLOUD_AI = 'false';

const { createApp } = await import('../../backend/src/app.ts');
const { getDb } = await import('../../backend/src/config/database.ts');
const { AUTH_CONSTANTS } = await import('../../backend/src/config/environment.ts');
const { hashPassword, generateId, generateOpaqueToken, sha256Hex } = await import(
  '../../backend/src/services/securityService.ts'
);

async function startTestApp() {
  const db = getDb();
  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as import('node:net').AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const createSession = async (email: string) => {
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

  return { server, baseUrl, createSession };
}

test('TenderIQ REST APIs, Demo Login, 2-Profile Comparison, Checklists, Reports & Security', async (t) => {
  const { server, baseUrl, createSession } = await startTestApp();

  t.after(() => {
    server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const api = async (
    cookie: string,
    method: string,
    route: string,
    body?: unknown,
    omitCsrf = false
  ) => {
    const headers: Record<string, string> = {};
    if (cookie) headers.Cookie = cookie;
    if (!omitCsrf) headers['X-Requested-With'] = 'NEXUS-AI';
    if (body) headers['Content-Type'] = 'application/json';

    const resp = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await resp.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: resp.status, json, text, headers: resp.headers };
  };

  // 1. OpenAPI & Swagger Docs available
  const openApiRes = await api('', 'GET', '/api/openapi.json');
  assert.equal(openApiRes.status, 200);
  assert.ok(openApiRes.json.paths['/api/ai/eligibility']);
  const docsRes = await api('', 'GET', '/api/docs');
  assert.equal(docsRes.status, 200);
  assert.match(docsRes.text, /TENDERIQ.*REST API Reference/);

  // 2. Demo Login works with CSRF header and seeds ABC Technologies [DEMO] + Apex GovTech [DEMO]
  const csrfFail = await api('', 'POST', '/api/auth/demo-login', {}, true);
  assert.equal(csrfFail.status, 403);

  const demoRes = await api('', 'POST', '/api/auth/demo-login', {});
  assert.equal(demoRes.status, 200);
  const setCookie = demoRes.headers.get('set-cookie') || '';
  const demoCookie = setCookie.split(';')[0];
  assert.ok(demoCookie.includes(AUTH_CONSTANTS.sessionCookieName));

  // 3. Company Profile GET & PUT
  const profilesRes = await api(demoCookie, 'GET', '/api/company/profile');
  assert.equal(profilesRes.status, 200);
  assert.ok(profilesRes.json.profiles.length >= 2);
  const abc = profilesRes.json.profiles.find((p: any) => String(p.legalName).includes('ABC Technologies'));
  const apex = profilesRes.json.profiles.find((p: any) => String(p.legalName).includes('Apex GovTech'));
  assert.ok(abc && apex, 'Both demo profiles should be seeded');
  assert.equal(abc.turnoverLakhs, 65);
  assert.equal(abc.yearsExperience, 2);

  // 4. Tenders Discovery & Filters
  const itTendersRes = await api(demoCookie, 'GET', '/api/tenders?category=IT');
  assert.equal(itTendersRes.status, 200);
  assert.ok(itTendersRes.json.tenders.length >= 3);

  // 5. Two-Profile Eligibility Comparison on Maharashtra Cloud RFP (tnd-it-01)
  const eligRes = await api(demoCookie, 'POST', '/api/ai/eligibility', {
    tenderId: 'tnd-it-01',
    profileIds: [abc.id, apex.id],
  });
  assert.equal(eligRes.status, 200);
  assert.equal(eligRes.json.comparisonMode, true);
  assert.equal(eligRes.json.evaluations.length, 2);
  const evalAbc = eligRes.json.evaluations[0];
  const evalApex = eligRes.json.evaluations[1];
  assert.ok(evalApex.probability.bidReadinessScore > evalAbc.probability.bidReadinessScore);

  // 6. Risk Analysis & RAG Q&A
  const riskRes = await api(demoCookie, 'POST', '/api/ai/risk-analysis', {
    tenderId: 'tnd-it-01',
    profileId: abc.id,
  });
  assert.equal(riskRes.status, 200);
  assert.ok(riskRes.json.risks.length >= 2);

  const askRes = await api(demoCookie, 'POST', '/api/ai/ask', {
    tenderId: 'tnd-it-01',
    question: 'What is the turnover and ISO requirement?',
  });
  assert.equal(askRes.status, 200);
  assert.ok(askRes.json.answer.length > 20);
  assert.ok(Array.isArray(askRes.json.citations));

  // 7. 10-Section Recommendation Report
  const reportRes = await api(demoCookie, 'GET', `/api/ai/report/tnd-it-01?profileId=${abc.id}`);
  assert.equal(reportRes.status, 200);
  assert.equal(reportRes.json.sections.length, 10);
  assert.ok(reportRes.json.recommendationBand);

  // 8. Persistent Document Checklist + Cross-User IDOR isolation
  const clRes = await api(demoCookie, 'GET', '/api/checklists/tnd-it-01');
  assert.equal(clRes.status, 200);
  assert.ok(clRes.json.items.length >= 4);
  const firstItem = clRes.json.items[0];

  const putCl = await api(demoCookie, 'PUT', `/api/checklists/${firstItem.id}`, {
    status: 'Available',
    notes: 'Verified CA statement attached',
  });
  assert.equal(putCl.status, 200);
  assert.equal(putCl.json.item.status, 'Available');

  const otherUser = await createSession('other@tenderiq.test');
  const idorAttempt = await api(otherUser.cookie, 'PUT', `/api/checklists/${firstItem.id}`, {
    status: 'Missing',
  });
  assert.equal(idorAttempt.status, 404);

  // 9. Custom Tender Upload & Analytics Dashboard
  const txtPayload = Buffer.from(
    'Government Tender Notice NIT-2026-CLOUD-99\nMinimum Turnover: Rs 2 Crore\nExperience: 3 years in Cloud SaaS\nEMD: Rs 3 Lakhs\nLast Date: 2026-08-30',
    'utf8'
  ).toString('base64');
  const uploadRes = await api(demoCookie, 'POST', '/api/tenders/upload', {
    fileName: 'custom-cloud-nit.txt',
    fileBase64: txtPayload,
    title: 'Custom Cloud SaaS Tender',
  });
  assert.equal(uploadRes.status, 201);
  assert.equal(uploadRes.json.tender.title, 'Custom Cloud SaaS Tender');

  const analyticsRes = await api(demoCookie, 'GET', '/api/analytics/dashboard');
  assert.equal(analyticsRes.status, 200);
  assert.ok(analyticsRes.json.kpis.totalTendersAnalysed >= 1);
  assert.ok(analyticsRes.json.upcomingDeadlines.length >= 1);
});
