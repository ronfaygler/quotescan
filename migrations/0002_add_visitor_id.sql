ALTER TABLE site_visits ADD COLUMN visitor_id TEXT;
CREATE INDEX idx_site_visits_visitor_id ON site_visits(visitor_id);
