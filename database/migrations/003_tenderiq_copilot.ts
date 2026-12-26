import type { DatabaseSync } from 'node:sqlite';

export function runTenderIqMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      profile_label TEXT NOT NULL,
      legal_name TEXT NOT NULL,
      business_type TEXT NOT NULL DEFAULT 'IT & Software Services (Private Limited / MSME)',
      state TEXT NOT NULL DEFAULT 'Maharashtra',
      turnover_lakhs REAL NOT NULL DEFAULT 65,
      years_experience INTEGER NOT NULL DEFAULT 2,
      certifications_json TEXT NOT NULL DEFAULT '[]',
      service_categories_json TEXT NOT NULL DEFAULT '[]',
      gst_registered INTEGER NOT NULL DEFAULT 1,
      cin_or_msme TEXT NOT NULL DEFAULT '',
      previous_projects_count INTEGER NOT NULL DEFAULT 3,
      largest_completed_work_cr REAL,
      available_emd_lakhs REAL,
      is_msme INTEGER NOT NULL DEFAULT 1,
      is_primary INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_company_profiles_user ON company_profiles(user_id, is_primary DESC);

    CREATE TABLE IF NOT EXISTS document_checklists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tender_id TEXT NOT NULL,
      item_title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'mandatory',
      clause_ref TEXT NOT NULL DEFAULT '',
      page_number INTEGER,
      mandatory INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Missing',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_checklists_user_tender ON document_checklists(user_id, tender_id);

    CREATE TABLE IF NOT EXISTS tender_saved_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tender_id TEXT NOT NULL,
      status_tag TEXT NOT NULL DEFAULT 'tracking',
      notes TEXT NOT NULL DEFAULT '',
      saved_at TEXT NOT NULL,
      UNIQUE(user_id, tender_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS custom_tenders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      external_id TEXT NOT NULL,
      title TEXT NOT NULL,
      authority TEXT NOT NULL,
      portal_name TEXT NOT NULL DEFAULT 'Uploaded Tender PDF',
      official_url TEXT NOT NULL DEFAULT 'https://www.eprocure.gov.in/',
      state TEXT NOT NULL DEFAULT 'Pan India',
      category TEXT NOT NULL DEFAULT 'IT & Software Services',
      status TEXT NOT NULL DEFAULT 'open',
      published_at TEXT NOT NULL,
      closing_at TEXT NOT NULL,
      estimated_value_cr REAL NOT NULL DEFAULT 0,
      emd_lakhs REAL NOT NULL DEFAULT 0,
      tender_fee_inr INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL DEFAULT '',
      source_document_title TEXT NOT NULL,
      clauses_json TEXT NOT NULL DEFAULT '[]',
      document_id TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_custom_tenders_user ON custom_tenders(user_id, created_at DESC);
  `);
}
