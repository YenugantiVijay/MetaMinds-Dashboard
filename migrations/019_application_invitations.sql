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

CREATE INDEX application_invitations_email_created
  ON application_invitations(email, created_at DESC);

ALTER TABLE application_verifications
  ADD COLUMN invitation_id INTEGER REFERENCES application_invitations(id);

ALTER TABLE employee_applications
  ADD COLUMN invitation_id INTEGER REFERENCES application_invitations(id);

CREATE UNIQUE INDEX employee_applications_invitation
  ON employee_applications(invitation_id)
  WHERE invitation_id IS NOT NULL;
