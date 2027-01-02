CREATE TABLE used_logins (
  nonce TEXT PRIMARY KEY NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX login_expiry ON used_logins(expires);
