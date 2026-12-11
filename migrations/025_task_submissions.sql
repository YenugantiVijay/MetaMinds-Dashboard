CREATE TABLE IF NOT EXISTS team_task_submissions (
  id INTEGER PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES team_tasks(id) ON DELETE CASCADE,
  submitted_by INTEGER NOT NULL REFERENCES employees(id),
  relative_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_url TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_task_submissions_task ON team_task_submissions(task_id, id DESC);
