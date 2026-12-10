PRAGMA legacy_alter_table = ON;

ALTER TABLE activation_tokens RENAME TO activation_tokens_old;
CREATE TABLE activation_tokens (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO activation_tokens SELECT * FROM activation_tokens_old;
DROP TABLE activation_tokens_old;

ALTER TABLE application_invitations RENAME TO application_invitations_old;
CREATE TABLE application_invitations (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  full_name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  invited_by INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO application_invitations SELECT * FROM application_invitations_old;
DROP TABLE application_invitations_old;

ALTER TABLE attendance_corrections RENAME TO attendance_corrections_old;
CREATE TABLE attendance_corrections (
  id INTEGER PRIMARY KEY,
  attendance_record_id INTEGER NOT NULL REFERENCES attendance_records(id),
  requested_by INTEGER NOT NULL REFERENCES users(id),
  reviewed_by INTEGER REFERENCES users(id),
  reason TEXT NOT NULL,
  proposed_check_in TEXT,
  proposed_check_out TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_at TEXT
);
INSERT INTO attendance_corrections SELECT * FROM attendance_corrections_old;
DROP TABLE attendance_corrections_old;

ALTER TABLE audit_logs RENAME TO audit_logs_old;
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY,
  actor_user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO audit_logs SELECT * FROM audit_logs_old;
DROP TABLE audit_logs_old;

ALTER TABLE company_holidays RENAME TO company_holidays_old;
CREATE TABLE company_holidays (
  id INTEGER PRIMARY KEY,
  holiday_date TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'legacy' CHECK (kind IN ('legacy','government','ceo')),
  source_url TEXT,
  note TEXT,
  created_by INTEGER REFERENCES users(id),
  revised_at TEXT
);
INSERT INTO company_holidays SELECT * FROM company_holidays_old;
DROP TABLE company_holidays_old;

ALTER TABLE employee_applications RENAME TO employee_applications_old;
CREATE TABLE employee_applications (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  mobile TEXT NOT NULL,
  employment_type TEXT NOT NULL CHECK (employment_type IN ('employee', 'intern')),
  position TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  proposed_joining_date TEXT NOT NULL,
  education TEXT NOT NULL DEFAULT '',
  privacy_acknowledged_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  password_hash TEXT,
  email_verified_at TEXT,
  phone_verified_at TEXT,
  photo_url TEXT,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  discussed_salary TEXT NOT NULL DEFAULT '',
  education_10th_doc TEXT,
  education_inter_doc TEXT,
  education_higher_doc TEXT,
  pan_front TEXT,
  pan_back TEXT,
  aadhar_front TEXT,
  aadhar_back TEXT,
  invitation_id INTEGER REFERENCES application_invitations(id)
);
INSERT INTO employee_applications SELECT * FROM employee_applications_old;
DROP TABLE employee_applications_old;

ALTER TABLE employees RENAME TO employees_old;
CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
  employee_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  employment_type TEXT NOT NULL CHECK (employment_type IN ('employee', 'intern')),
  position TEXT NOT NULL,
  department_id INTEGER REFERENCES departments(id),
  team_id INTEGER REFERENCES teams(id),
  proposed_joining_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  photo_url TEXT
);
INSERT INTO employees SELECT * FROM employees_old;
DROP TABLE employees_old;

ALTER TABLE leave_approvals RENAME TO leave_approvals_old;
CREATE TABLE leave_approvals (
  id INTEGER PRIMARY KEY,
  leave_request_id INTEGER NOT NULL REFERENCES leave_requests(id),
  reviewer_user_id INTEGER NOT NULL REFERENCES users(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO leave_approvals SELECT * FROM leave_approvals_old;
DROP TABLE leave_approvals_old;

ALTER TABLE leave_requests RENAME TO leave_requests_old;
CREATE TABLE leave_requests (
  id INTEGER PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES employees(id),
  leave_type_id INTEGER NOT NULL REFERENCES leave_types(id),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  working_days_count REAL DEFAULT 0,
  pay_treatment TEXT DEFAULT 'full_paid',
  requires_ceo_approval INTEGER NOT NULL DEFAULT 0,
  excess_days REAL DEFAULT 0,
  ceo_decision_notes TEXT,
  policy_mode TEXT NOT NULL DEFAULT 'legacy' CHECK (policy_mode IN ('legacy', 'personal')),
  reason_category TEXT,
  exemption_day INTEGER NOT NULL DEFAULT 0 CHECK (exemption_day IN (0,1)),
  CHECK (start_date <= end_date)
);
INSERT INTO leave_requests SELECT * FROM leave_requests_old;
DROP TABLE leave_requests_old;

ALTER TABLE notifications RENAME TO notifications_old;
CREATE TABLE notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO notifications SELECT * FROM notifications_old;
DROP TABLE notifications_old;

ALTER TABLE password_reset_tokens RENAME TO password_reset_tokens_old;
CREATE TABLE password_reset_tokens (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO password_reset_tokens SELECT * FROM password_reset_tokens_old;
DROP TABLE password_reset_tokens_old;

ALTER TABLE payroll_runs RENAME TO payroll_runs_old;
CREATE TABLE payroll_runs (
  id INTEGER PRIMARY KEY,
  period TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('draft', 'finalized')),
  policy_version TEXT,
  finalized_by INTEGER REFERENCES users(id),
  finalized_at TEXT
);
INSERT INTO payroll_runs SELECT * FROM payroll_runs_old;
DROP TABLE payroll_runs_old;

ALTER TABLE sessions RENAME TO sessions_old;
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);
INSERT INTO sessions SELECT * FROM sessions_old;
DROP TABLE sessions_old;

ALTER TABLE team_tasks RENAME TO team_tasks_old;
CREATE TABLE team_tasks (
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
INSERT INTO team_tasks SELECT * FROM team_tasks_old;
DROP TABLE team_tasks_old;

CREATE INDEX application_invitations_email_created
  ON application_invitations(email, created_at DESC);
CREATE INDEX attendance_corrections_status
  ON attendance_corrections(status, reviewed_at);
CREATE INDEX audit_logs_created ON audit_logs(created_at);
CREATE INDEX idx_company_holiday_kind_date
  ON company_holidays(kind, holiday_date);
CREATE INDEX applications_email_status
  ON employee_applications(email, status);
CREATE INDEX applications_status_created
  ON employee_applications(status, created_at);
CREATE UNIQUE INDEX employee_applications_invitation
  ON employee_applications(invitation_id)
  WHERE invitation_id IS NOT NULL;
CREATE UNIQUE INDEX idx_one_exemption_per_year
  ON leave_requests(employee_id, substr(start_date, 1, 4))
  WHERE exemption_day = 1 AND status = 'approved';
CREATE INDEX leave_status_created ON leave_requests(status, created_at);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE INDEX team_tasks_assignee_status_due
  ON team_tasks(assigned_to, status, due_date);
CREATE INDEX team_tasks_team_status_due
  ON team_tasks(team_id, status, due_date);

PRAGMA legacy_alter_table = OFF;
