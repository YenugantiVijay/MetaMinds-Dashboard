PRAGMA legacy_alter_table = ON;

CREATE TABLE users_hr (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('ceo', 'hr', 'team_lead', 'employee')),
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO users_hr(id, email, password_hash, role, active, created_at)
SELECT id, email, password_hash, role, active, created_at FROM users;

DROP TABLE users;
ALTER TABLE users_hr RENAME TO users;

PRAGMA legacy_alter_table = OFF;
