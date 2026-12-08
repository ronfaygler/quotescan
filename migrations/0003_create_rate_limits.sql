-- Migration number: 0003 	 2026-12-08T04:14:00.000Z

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
