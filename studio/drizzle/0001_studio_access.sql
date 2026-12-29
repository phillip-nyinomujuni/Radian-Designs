CREATE TABLE studio_accounts (
  role TEXT PRIMARY KEY CHECK(role IN ('owner', 'editor')),
  login TEXT NOT NULL,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  setup TEXT NOT NULL,
  deadline INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE studio_sessions (
  digest TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX studio_sessions_expiry ON studio_sessions(expires);
--> statement-breakpoint
CREATE TABLE studio_attempts (
  source TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX studio_attempts_expiry ON studio_attempts(expires);
