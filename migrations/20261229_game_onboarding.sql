-- Widen the two category checks atomically. All previously allowed values stay valid.
SET LOCAL lock_timeout = '3s';
ALTER TABLE bodee_stats.arrivals
  DROP CONSTRAINT arrivals_source_check,
  ADD CONSTRAINT arrivals_source_check CHECK(source IN ('youtube','spotify','google','search','social','other','direct','x'));
ALTER TABLE bodee_stats.signup_sources
  DROP CONSTRAINT signup_sources_source_check,
  ADD CONSTRAINT signup_sources_source_check CHECK(source IN ('youtube','spotify','google','search','social','other','direct','x')),
  ADD COLUMN IF NOT EXISTS x_game text CHECK(source='x' AND x_game IN ('family-bikes','family-paintball','tank-battle') OR x_game IS NULL);
ALTER TABLE bodee_stats.game_demos ADD COLUMN IF NOT EXISTS x_game text CHECK(x_game IN ('family-bikes','family-paintball','tank-battle'));
CREATE TABLE IF NOT EXISTS bodee_stats.x_games (
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  game text NOT NULL CHECK(game IN ('family-bikes','family-paintball','tank-battle')),
  step text NOT NULL CHECK(step IN ('landing','offered','busy','paused','unavailable','used','launch','account','email_choice')),
  hits bigint NOT NULL CHECK(hits>0), PRIMARY KEY(day,game,step)
);
-- A verified click alone creates a delivery binding. No address or child data.
CREATE TABLE IF NOT EXISTS bodee_stats.update_consent (
  household_id uuid NOT NULL, user_id text NOT NULL, changed_at timestamptz NOT NULL,
  address_key text NOT NULL, token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  PRIMARY KEY(household_id,user_id),
  FOREIGN KEY(household_id,user_id) REFERENCES cloud_parent_updates(household_id,user_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS bodee_stats.update_delivery (
  token uuid NOT NULL REFERENCES bodee_stats.update_consent(token) ON UPDATE CASCADE ON DELETE CASCADE,
  step smallint NOT NULL CHECK(step IN (0,3,7,14,28)), claimed_at timestamptz NOT NULL DEFAULT now(),
  provider_id text UNIQUE, PRIMARY KEY(token,step)
);
CREATE TABLE IF NOT EXISTS bodee_stats.update_suppression (
  address_key text PRIMARY KEY, stopped_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE bodee_stats.x_games, bodee_stats.update_consent, bodee_stats.update_delivery, bodee_stats.update_suppression FROM PUBLIC;
