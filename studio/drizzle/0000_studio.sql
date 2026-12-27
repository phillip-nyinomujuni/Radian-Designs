CREATE TABLE studio (
  id INTEGER PRIMARY KEY CHECK(id=1),
  rev INTEGER NOT NULL,
  content TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE editor (
  id INTEGER PRIMARY KEY CHECK(id=1),
  email TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE enquiries (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  interest TEXT NOT NULL,
  project TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  fingerprint TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX enquiries_time ON enquiries(created DESC);
--> statement-breakpoint
CREATE INDEX enquiries_limit ON enquiries(fingerprint,created);
