import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runSqliteAuthMigrations } from '../../../database/migrations/001_sqlite_auth_init.ts';
import { runIntelligenceAgentMigrations } from '../../../database/migrations/002_intelligence_agent.ts';
import { runTenderIqMigrations } from '../../../database/migrations/003_tenderiq_copilot.ts';
import { runCopilotUpgradeMigrations } from '../../../database/migrations/004_copilot_upgrade.ts';
import { SERVER_CONFIG } from './environment.ts';

let dbInstance: DatabaseSync | null = null;

export function getUploadBaseDir(): string {
  const base = path.resolve(SERVER_CONFIG.uploadStorageDir);
  fs.mkdirSync(base, { recursive: true });
  fs.mkdirSync(path.join(base, 'avatars'), { recursive: true });
  fs.mkdirSync(path.join(base, 'documents'), { recursive: true });
  fs.mkdirSync(path.join(base, 'agent_documents'), { recursive: true });
  return base;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const resolvedPath = path.resolve(SERVER_CONFIG.authDbPath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  runSqliteAuthMigrations(db);
  runIntelligenceAgentMigrations(db);
  runTenderIqMigrations(db);
  runCopilotUpgradeMigrations(db);

  dbInstance = db;
  return db;
}

export function ensureWorkspaceRow(userId: string): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO user_workspaces (user_id, updated_at) VALUES (?, ?)`
  ).run(userId, now);
}

export function ensureDefaultCompanyProfiles(userId: string): void {
  const db = getDb();
  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM company_profiles WHERE user_id = ?`)
    .get(userId) as { cnt?: number } | undefined;
  if (Number(countRow?.cnt ?? 0) > 0) return;

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO company_profiles (
      id, user_id, profile_label, legal_name, business_type, state, turnover_lakhs,
      years_experience, certifications_json, service_categories_json, gst_registered,
      cin_or_msme, previous_projects_count, largest_completed_work_cr, available_emd_lakhs,
      is_msme, is_primary, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `cmp_abc_${userId.slice(-6)}`,
    userId,
    'Primary Profile (Demo)',
    'ABC Technologies [DEMO]',
    'IT & Software MSME Startup',
    'Maharashtra',
    65,
    2,
    JSON.stringify([]),
    JSON.stringify(['IT & Software Services', 'Cloud & Portal Modernization', 'Helpdesk & AMC']),
    1,
    'UDYAM-MH-19-0041208',
    3,
    0.28,
    5,
    1,
    1,
    1,
    now,
    now
  );

  db.prepare(
    `INSERT INTO company_profiles (
      id, user_id, profile_label, legal_name, business_type, state, turnover_lakhs,
      years_experience, certifications_json, service_categories_json, gst_registered,
      cin_or_msme, previous_projects_count, largest_completed_work_cr, available_emd_lakhs,
      is_msme, is_primary, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `cmp_apex_${userId.slice(-6)}`,
    userId,
    'Comparison Profile (Demo)',
    'Apex GovTech Systems Pvt Ltd [DEMO]',
    'Established IT System Integrator',
    'Karnataka',
    450,
    6,
    JSON.stringify(['ISO 9001', 'ISO 27001', 'CMMI Level 3']),
    JSON.stringify(['IT & Software Services', 'Enterprise ERP', 'Cybersecurity Audit', 'Cloud & Portal Modernization']),
    1,
    'U72900KA2020PTC138422',
    12,
    2.4,
    35,
    1,
    0,
    1,
    now,
    now
  );
}

export function writeAuthAudit(params: {
  actorUserId: string | null;
  targetUserId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO auth_audit_logs (id, actor_user_id, target_user_id, action, metadata_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `aud_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
      params.actorUserId,
      params.targetUserId ?? null,
      params.action,
      JSON.stringify(params.metadata ?? {}),
      params.ipAddress ?? '',
      new Date().toISOString()
    );
  } catch {
    // Non-fatal audit write failure
  }
}

export function countAdministrators(): number {
  const db = getDb();
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'administrator'`)
    .get() as { cnt?: number } | undefined;
  return Number(row?.cnt ?? 0);
}
