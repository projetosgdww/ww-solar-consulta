-- Apply once to the dedicated ww-solar-propostas D1 database before deploying the API.
-- Records optional seller display name on proposal history; authorship remains in technical_reports.owner_id.
ALTER TABLE technical_report_history ADD COLUMN issuer_name TEXT;
