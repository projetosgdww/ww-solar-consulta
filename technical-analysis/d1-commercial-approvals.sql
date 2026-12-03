-- Official proposal release list. Prices stay in D1 and are tied to the
-- catalog's exact revision; changing the kit or its price closes the gate.
-- Electrical and structural findings remain separate in the proposal.
CREATE TABLE IF NOT EXISTS pilot_kit_approvals (
 kit_id TEXT PRIMARY KEY,
 price_cents INTEGER NOT NULL CHECK(price_cents > 0),
 catalog_updated_at TEXT NOT NULL,
 approved_ms INTEGER NOT NULL
);
