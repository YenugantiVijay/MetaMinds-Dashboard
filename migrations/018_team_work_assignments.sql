CREATE TABLE IF NOT EXISTS team_tasks (
  id INTEGER PRIMARY KEY,
  team_id INTEGER NOT NULL REFERENCES teams(id),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 140),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 2000),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','in_progress','blocked','completed')),
  due_date TEXT NOT NULL,
  assigned_to INTEGER NOT NULL REFERENCES employees(id),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS team_tasks_assignee_status_due ON team_tasks(assigned_to, status, due_date);
CREATE INDEX IF NOT EXISTS team_tasks_team_status_due ON team_tasks(team_id, status, due_date);
