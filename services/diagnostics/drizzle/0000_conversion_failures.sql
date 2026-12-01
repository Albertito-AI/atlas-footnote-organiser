CREATE TABLE conversion_failures (
  id TEXT PRIMARY KEY NOT NULL,
  day TEXT NOT NULL,
  reason TEXT NOT NULL,
  style TEXT NOT NULL,
  output TEXT NOT NULL,
  example TEXT
);
--> statement-breakpoint
CREATE INDEX failures_by_day ON conversion_failures (day);
