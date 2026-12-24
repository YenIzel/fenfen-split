CREATE TABLE IF NOT EXISTS rooms (
 code TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 kind INTEGER NOT NULL,
 created INTEGER NOT NULL,
 closed INTEGER
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS members (
 id TEXT PRIMARY KEY,
 code TEXT NOT NULL REFERENCES rooms(code),
 identity TEXT NOT NULL,
 name TEXT NOT NULL,
 UNIQUE(code,identity),
 UNIQUE(code,name COLLATE NOCASE)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS membership ON members(identity,code);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS entries (
 id TEXT PRIMARY KEY,
 code TEXT NOT NULL REFERENCES rooms(code),
 payer TEXT NOT NULL REFERENCES members(id),
 memo TEXT NOT NULL,
 amount INTEGER NOT NULL,
 shares TEXT NOT NULL,
 created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS expenses ON entries(code,created);
