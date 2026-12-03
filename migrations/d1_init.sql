-- ============================================================================
-- CLEP Volunteer Hours Tracker — Cloudflare D1 (SQLite) Reference Schema
-- Note: Cloudflare Pages Functions automatically run this schema idempotently
-- on first request once the `DB` D1 binding is attached — zero manual pasting!
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  completion_proof_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS clep_logs (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  clep_date TEXT NOT NULL,
  time_in TEXT NOT NULL,
  time_out TEXT NOT NULL,
  exact_minutes INTEGER NOT NULL CHECK (exact_minutes > 0 AND exact_minutes <= 1440),
  exact_hours REAL NOT NULL CHECK (exact_hours > 0 AND exact_hours <= 24),
  place_name TEXT NOT NULL,
  place_address TEXT NOT NULL,
  activity TEXT NOT NULL,
  photo_url TEXT,
  logged_at_manila TEXT NOT NULL,
  ip_address TEXT,
  location TEXT,
  isp TEXT,
  device_model TEXT,
  os_browser TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS planned_shifts (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  shift_date TEXT NOT NULL,
  time_in TEXT NOT NULL,
  time_out TEXT NOT NULL,
  place_name TEXT NOT NULL,
  place_address TEXT NOT NULL,
  planned_activity TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'upcoming' CHECK (stage IN ('upcoming', 'in_progress', 'completed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS login_logs (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  full_name TEXT NOT NULL,
  logged_in_at_manila TEXT NOT NULL,
  ip_address TEXT,
  location TEXT,
  isp TEXT,
  device_model TEXT,
  os_browser TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS log_reactions (
  id TEXT PRIMARY KEY,
  log_id TEXT NOT NULL REFERENCES clep_logs(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (log_id, student_id)
);

CREATE TABLE IF NOT EXISTS log_comments (
  id TEXT PRIMARY KEY,
  log_id TEXT NOT NULL REFERENCES clep_logs(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS media_files (
  id TEXT PRIMARY KEY,
  bucket TEXT NOT NULL CHECK (bucket IN ('clep-photos', 'clep-completion-proofs')),
  student_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_clep_logs_student_date ON clep_logs (student_id, clep_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clep_logs_created_desc ON clep_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_planned_shifts_student_date ON planned_shifts (student_id, shift_date ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_logs_student_created ON login_logs (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_logs_created_desc ON login_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_log_reactions_log_id ON log_reactions (log_id);
CREATE INDEX IF NOT EXISTS idx_log_reactions_student_id ON log_reactions (student_id);
CREATE INDEX IF NOT EXISTS idx_log_comments_log_created ON log_comments (log_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_media_files_student ON media_files (student_id);
