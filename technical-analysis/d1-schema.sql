-- DEV isolated D1 only. Already applied to dedicated database.
CREATE TABLE IF NOT EXISTS technical_reports(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),created_ms INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS technical_links(token_hash TEXT PRIMARY KEY CHECK(length(token_hash)=64),report_id TEXT NOT NULL REFERENCES technical_reports(id),created_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL CHECK(expires_ms=created_ms+86400000),revoked_ms INTEGER);
CREATE INDEX IF NOT EXISTS technical_links_report_idx ON technical_links(report_id);
CREATE TABLE IF NOT EXISTS technical_admins(user_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)));
