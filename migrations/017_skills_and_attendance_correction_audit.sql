CREATE TABLE IF NOT EXISTS employee_skills (
  id INTEGER PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (length(skill) BETWEEN 2 AND 60),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(employee_id, skill)
);
CREATE INDEX IF NOT EXISTS employee_skills_employee ON employee_skills(employee_id);
CREATE INDEX IF NOT EXISTS attendance_corrections_status ON attendance_corrections(status, reviewed_at);
