import type { DatabaseSync } from 'node:sqlite';

export function runIntelligenceAgentMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_investigations (
      thread_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      company_id TEXT NOT NULL,
      title TEXT NOT NULL,
      problem_statement TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hinglish')),
      domain TEXT NOT NULL DEFAULT 'government_tenders',
      intent TEXT NOT NULL DEFAULT 'general_problem_solving',
      tender_id TEXT,
      tender_external_id TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (
        status IN ('active', 'needs_clarification', 'completed', 'awaiting_approval')
      ),
      active_step TEXT NOT NULL DEFAULT 'completed',
      confidence REAL NOT NULL DEFAULT 0.0,
      pending_clarification_json TEXT,
      company_profile_json TEXT NOT NULL DEFAULT '{}',
      report_summary_json TEXT NOT NULL DEFAULT '{}',
      approval_request_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_inv_user_updated
      ON agent_investigations (user_id, company_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS agent_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      step_events_json TEXT NOT NULL DEFAULT '[]',
      citations_json TEXT NOT NULL DEFAULT '[]',
      follow_up_prompts_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_msgs_thread
      ON agent_messages (thread_id, user_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS agent_documents (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      company_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256_hash TEXT NOT NULL,
      extraction_method TEXT NOT NULL,
      ocr_used INTEGER NOT NULL DEFAULT 0,
      page_count INTEGER NOT NULL DEFAULT 1,
      pages_json TEXT NOT NULL DEFAULT '[]',
      scan_status TEXT NOT NULL CHECK (scan_status IN ('clean', 'flagged', 'quarantined')),
      scan_detail TEXT DEFAULT '',
      uploaded_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_docs_thread
      ON agent_documents (thread_id, user_id, uploaded_at DESC);

    CREATE TABLE IF NOT EXISTS agent_evidence (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      document_id TEXT,
      source_name TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      document_title TEXT NOT NULL,
      page_number INTEGER,
      clause_ref TEXT DEFAULT '',
      quote_text TEXT NOT NULL,
      highlighted_span TEXT DEFAULT '',
      verification_status TEXT NOT NULL CHECK (
        verification_status IN ('VERIFIED', 'PARTIALLY_VERIFIED', 'UNVERIFIED')
      ),
      confidence REAL NOT NULL DEFAULT 0.0,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_evidence_thread
      ON agent_evidence (thread_id, user_id);

    CREATE TABLE IF NOT EXISTS agent_eligibility_checks (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      criterion_code TEXT NOT NULL,
      criterion_title TEXT NOT NULL,
      required_value TEXT NOT NULL,
      company_value TEXT NOT NULL,
      status TEXT NOT NULL CHECK (
        status IN ('PASS', 'FAIL', 'UNVERIFIED', 'NOT_APPLICABLE')
      ),
      clause_ref TEXT DEFAULT '',
      evidence_id TEXT,
      explanation TEXT NOT NULL,
      remediation_hint TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_elig_thread
      ON agent_eligibility_checks (thread_id, user_id);

    CREATE TABLE IF NOT EXISTS agent_probability_assessments (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      eligibility_score REAL NOT NULL,
      eligibility_status TEXT NOT NULL,
      bid_readiness_score REAL NOT NULL,
      readiness_breakdown_json TEXT NOT NULL DEFAULT '{}',
      winning_probability REAL,
      winning_probability_status TEXT NOT NULL CHECK (
        winning_probability_status IN ('ESTIMATED', 'INSUFFICIENT_HISTORICAL_DATA')
      ),
      winning_probability_note TEXT NOT NULL,
      sample_size INTEGER NOT NULL DEFAULT 0,
      model_method TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_risks (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
      likelihood TEXT NOT NULL CHECK (likelihood IN ('high', 'medium', 'low')),
      impact TEXT NOT NULL,
      evidence_id TEXT,
      mitigation TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_risks_thread
      ON agent_risks (thread_id, user_id);

    CREATE TABLE IF NOT EXISTS agent_solutions (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      strategy_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      feasibility_score REAL NOT NULL,
      cost_impact TEXT NOT NULL,
      timeline_days INTEGER NOT NULL,
      eligibility_impact TEXT NOT NULL,
      pros_json TEXT NOT NULL DEFAULT '[]',
      cons_json TEXT NOT NULL DEFAULT '[]',
      requirements_json TEXT NOT NULL DEFAULT '[]',
      is_selected INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_solutions_thread
      ON agent_solutions (thread_id, user_id);

    CREATE TABLE IF NOT EXISTS agent_tasks (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      solution_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL CHECK (priority IN ('urgent', 'high', 'medium', 'low')),
      due_date TEXT,
      dependency_task_id TEXT,
      required_document TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'in_progress', 'completed', 'blocked')
      ),
      completed_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_tasks_thread
      ON agent_tasks (thread_id, user_id);

    CREATE TABLE IF NOT EXISTS agent_events (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      node_name TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_events_thread
      ON agent_events (thread_id, user_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS langgraph_checkpoints (
      checkpoint_id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      parent_checkpoint_id TEXT,
      node_name TEXT NOT NULL,
      state_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_lg_ckpt_thread
      ON langgraph_checkpoints (thread_id, user_id, created_at DESC);
  `);
}
