CREATE TABLE sessions (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  expires INTEGER NOT NULL,
  consent INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE snapshots (
  owner TEXT PRIMARY KEY NOT NULL,
  revision TEXT UNIQUE NOT NULL,
  updated INTEGER NOT NULL,
  entries INTEGER NOT NULL,
  payload TEXT NOT NULL
);
