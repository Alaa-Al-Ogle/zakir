-- Run once on the Cloudflare D1 database bound as "DB".
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS user_data (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Device details for the sign-in sessions list (added later on existing databases)
ALTER TABLE sessions ADD COLUMN user_agent TEXT;
ALTER TABLE sessions ADD COLUMN created_at INTEGER;
ALTER TABLE sessions ADD COLUMN last_seen INTEGER;

-- Public read-only links to summaries
CREATE TABLE IF NOT EXISTS shared_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Products (courses, lecture files, books, tools). Only the owner writes here.
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,
  price_syp INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- Purchase requests. A buyer sends a Sham Cash reference; the owner approves or rejects it.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  proof TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);
CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id);

-- Small site-wide settings, e.g. the payment instructions the owner edits
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Failed sign-in attempts, used to slow down password guessing
CREATE TABLE IF NOT EXISTS login_failures (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_failures_key ON login_failures(key);

-- Added with the activation-code flow
ALTER TABLE products ADD COLUMN contact_whatsapp TEXT;
ALTER TABLE orders ADD COLUMN code TEXT;

-- Course lessons. Only the YouTube ID is stored; it is sent to owners and approved buyers only.
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  youtube_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS lessons_product ON lessons(product_id);

-- Lecture library. A file is either an external link (url) or stored in library_chunks.
CREATE TABLE IF NOT EXISTS library_files (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  term INTEGER NOT NULL,
  subject TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  college TEXT NOT NULL DEFAULT 'كلية الهندسة المعلوماتية',
  parent_id TEXT, -- set for a lecture's summary or questions
  role TEXT
);
CREATE TABLE IF NOT EXISTS library_chunks (
  file_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (file_id, seq)
);

-- Subjects the owner adds to a term; course_id points to the full course in the store
CREATE TABLE IF NOT EXISTS library_subjects (
  id TEXT PRIMARY KEY,
  college TEXT NOT NULL,
  year INTEGER NOT NULL,
  term INTEGER NOT NULL,
  name TEXT NOT NULL,
  course_id TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (college, year, term, name)
);
