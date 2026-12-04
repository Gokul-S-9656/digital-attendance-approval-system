export const SCHEMA_A = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,           -- register number for students; never editable
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','faculty','hod','coordinator')),
  title TEXT,
  password_hash TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS permission_letters (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('blue','yellow')),
  student_id INTEGER NOT NULL REFERENCES users(id),
  description TEXT NOT NULL DEFAULT '',
  letter_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','rejected','approved')),
  current_seq INTEGER NOT NULL DEFAULT 0,
  round INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT, completed_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS blue_forms (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  student_id INTEGER NOT NULL REFERENCES users(id),
  letter_id INTEGER NOT NULL UNIQUE REFERENCES permission_letters(id),
  student_name TEXT NOT NULL,
  register_number TEXT NOT NULL,
  programme TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  absence_date TEXT NOT NULL DEFAULT '',
  resumption_date TEXT NOT NULL DEFAULT '',
  total_days INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','returned','completed')),
  current_seq INTEGER NOT NULL DEFAULT 0,
  round INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT, completed_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS blue_form_rows (
  id INTEGER PRIMARY KEY,
  blue_form_id INTEGER NOT NULL REFERENCES blue_forms(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  teacher_id INTEGER NOT NULL REFERENCES users(id),
  period TEXT NOT NULL,
  row_status TEXT NOT NULL DEFAULT 'pending' CHECK (row_status IN ('pending','approved','rejected'))
);

CREATE TABLE IF NOT EXISTS yellow_forms (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  student_id INTEGER NOT NULL REFERENCES users(id),   -- initiating student (controls the application)
  letter_id INTEGER NOT NULL UNIQUE REFERENCES permission_letters(id),
  activity_type TEXT NOT NULL DEFAULT '',
  event_name TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  programme TEXT NOT NULL DEFAULT '',
  period_grid TEXT NOT NULL DEFAULT '{}',              -- JSON: { "YYYY-MM-DD": ["M1","P2"] }
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','returned','completed')),
  current_seq INTEGER NOT NULL DEFAULT 0,
  round INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT, completed_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS yellow_participants (
  id INTEGER PRIMARY KEY,
  yellow_form_id INTEGER NOT NULL REFERENCES yellow_forms(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id),
  UNIQUE (yellow_form_id, student_id)
);
`;

export const SCHEMA_B = `
-- app_code is BLU-/YEL-/PL- (polymorphic, so no FK on it); assignee/reviewer are real FKs.
CREATE TABLE IF NOT EXISTS approval_stages (
  id INTEGER PRIMARY KEY,
  app_code TEXT NOT NULL,
  app_kind TEXT NOT NULL,
  seq INTEGER NOT NULL,
  stage_key TEXT NOT NULL,
  label TEXT NOT NULL,
  role_label TEXT NOT NULL,
  assignee_id INTEGER REFERENCES users(id),   -- NULL for the subject-teacher stage (per-row teachers)
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','pending','approved','rejected','returned')),
  note TEXT,
  acted_at TEXT,
  UNIQUE (app_code, seq)
);

CREATE TABLE IF NOT EXISTS approval_history (
  id INTEGER PRIMARY KEY,
  app_code TEXT NOT NULL,
  app_kind TEXT NOT NULL,
  round INTEGER NOT NULL,
  stage_key TEXT NOT NULL,
  stage_label TEXT NOT NULL,
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  reviewer_name TEXT NOT NULL,
  role_label TEXT NOT NULL,
  decision TEXT NOT NULL,   -- submitted | resubmitted | approved | rejected | exception_granted
  reason TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS approval_history_no_update BEFORE UPDATE ON approval_history
BEGIN SELECT RAISE(ABORT, 'approval_history is append-only'); END;
CREATE TRIGGER IF NOT EXISTS approval_history_no_delete BEFORE DELETE ON approval_history
BEGIN SELECT RAISE(ABORT, 'approval_history is append-only'); END;

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  app_code TEXT,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS ai_summaries (
  id INTEGER PRIMARY KEY,
  app_code TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok','error')),
  content TEXT,
  error TEXT,
  model TEXT,
  created_at TEXT NOT NULL
);

-- blue_deadline_days, yellow_deadline_days, and deadline_exception:<APP-CODE> (JSON: who/when)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
