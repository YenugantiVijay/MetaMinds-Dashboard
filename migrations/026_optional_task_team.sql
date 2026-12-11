CREATE TABLE team_tasks_new (
  id INTEGER PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id),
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

INSERT INTO team_tasks_new(
  id, team_id, title, description, priority, status, due_date,
  assigned_to, created_by, created_at, updated_at, completed_at
)
SELECT
  id, team_id, title, description, priority, status, due_date,
  assigned_to, created_by, created_at, updated_at, completed_at
FROM team_tasks;

DROP TABLE team_tasks;
ALTER TABLE team_tasks_new RENAME TO team_tasks;

CREATE INDEX IF NOT EXISTS team_tasks_assignee_status_due ON team_tasks(assigned_to, status, due_date);
CREATE INDEX IF NOT EXISTS team_tasks_team_status_due ON team_tasks(team_id, status, due_date);
