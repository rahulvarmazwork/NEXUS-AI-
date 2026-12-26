import type { DatabaseSync } from 'node:sqlite';

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === column);
}

export function runCopilotUpgradeMigrations(db: DatabaseSync): void {
  if (!hasColumn(db, 'agent_investigations', 'pinned')) {
    db.exec(`ALTER TABLE agent_investigations ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!hasColumn(db, 'agent_investigations', 'archived')) {
    db.exec(`ALTER TABLE agent_investigations ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!hasColumn(db, 'agent_investigations', 'agent_mode')) {
    db.exec(`ALTER TABLE agent_investigations ADD COLUMN agent_mode TEXT NOT NULL DEFAULT 'agent';`);
  }
  if (!hasColumn(db, 'agent_investigations', 'share_status')) {
    db.exec(`ALTER TABLE agent_investigations ADD COLUMN share_status TEXT NOT NULL DEFAULT 'private';`);
  }

  if (!hasColumn(db, 'agent_messages', 'agent_mode')) {
    db.exec(`ALTER TABLE agent_messages ADD COLUMN agent_mode TEXT NOT NULL DEFAULT 'agent';`);
  }
  if (!hasColumn(db, 'agent_messages', 'execution_status')) {
    db.exec(`ALTER TABLE agent_messages ADD COLUMN execution_status TEXT NOT NULL DEFAULT 'completed';`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_message_feedback (
      id TEXT PRIMARY KEY,
      message_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      rating TEXT NOT NULL CHECK (rating IN ('helpful', 'not_helpful')),
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (message_id, user_id),
      FOREIGN KEY (message_id) REFERENCES agent_messages (id) ON DELETE CASCADE,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_agent_feedback_thread
      ON agent_message_feedback (thread_id, user_id);

    CREATE TABLE IF NOT EXISTS shared_conversations (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      include_documents INTEGER NOT NULL DEFAULT 0,
      permissions TEXT NOT NULL DEFAULT 'read_only',
      expires_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES agent_investigations (thread_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_shared_conv_thread
      ON shared_conversations (thread_id, user_id);

    CREATE INDEX IF NOT EXISTS idx_shared_conv_token
      ON shared_conversations (token_hash);
  `);
}
