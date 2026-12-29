-- A versioned browser bucket spans all three games. Old per-day digests
-- included both the date and game, so existing receipts remain distinct.
ALTER TABLE bodee_stats.game_demos ADD COLUMN IF NOT EXISTS active_game text
  CHECK(active_game IN ('family-bikes','family-paintball','tank-battle'));
CREATE UNIQUE INDEX IF NOT EXISTS game_demo_one_trial ON bodee_stats.game_demos(bucket);
-- Temporary abuse limits contain no household IDs or addresses.
CREATE TABLE IF NOT EXISTS bodee_stats.guest_networks (
  network_tag text PRIMARY KEY,
  trial_tag text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS guest_network_expiry ON bodee_stats.guest_networks(expires_at);
REVOKE ALL ON bodee_stats.guest_networks FROM PUBLIC;
