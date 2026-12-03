-- Apply once to the dedicated ww-solar-propostas D1 database before deploying the API.
-- New full report tokens are sealed with AES-GCM; previous tokens were intentionally not stored.
ALTER TABLE technical_report_history ADD COLUMN link_token_sealed TEXT;
