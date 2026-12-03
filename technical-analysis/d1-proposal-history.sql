-- Apply only to the dedicated ww-solar-propostas D1 database before deploying the API.
-- Access is an explicit server-side allowlist, separate from proposal issuance.
CREATE TABLE IF NOT EXISTS technical_history_admins (
 user_id TEXT PRIMARY KEY,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS technical_report_history (
 report_id TEXT PRIMARY KEY REFERENCES technical_reports(id),
 customer_name_sealed TEXT NOT NULL,
 kit_id TEXT NOT NULL,
 kit_title TEXT NOT NULL
);
