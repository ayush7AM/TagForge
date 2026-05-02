-- ═══════════════════════════════════════════════════════════════════════════
-- TagForge Database Schema (SQLite — compatible with PostgreSQL migration)
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  email      TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  model      TEXT NOT NULL DEFAULT 'google/gemini-2.5-flash-lite',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS annotations (
  id         TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  text       TEXT NOT NULL,
  sentiment  TEXT CHECK(sentiment IN ('positive','negative','neutral','mixed')),
  intent     TEXT CHECK(intent IN ('question','request','complaint','feedback')),
  confidence INTEGER CHECK(confidence BETWEEN 0 AND 100),
  reasoning  TEXT,
  is_fallback INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Index for fast session lookups by user
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- Index for fast annotation lookups by session
CREATE INDEX IF NOT EXISTS idx_annotations_session_id ON annotations(session_id);
