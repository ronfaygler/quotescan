-- Migration number: 0001 	 2026-11-26T19:30:49.949Z

CREATE TABLE site_visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  business_id TEXT NOT NULL
);

CREATE INDEX idx_site_visits_created_at ON site_visits(created_at);
