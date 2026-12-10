ALTER TABLE users RENAME TO users_with_old_role;

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('ceo', 'hr', 'team_lead', 'employee')),
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO users(id, email, password_hash, role, active, created_at)
SELECT id, email, password_hash, role, active, created_at FROM users_with_old_role;

DROP TABLE users_with_old_role;
