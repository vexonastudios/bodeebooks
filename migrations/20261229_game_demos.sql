-- A short-lived browser credential is never stored. The random receipt identifies one game-day.
CREATE TABLE IF NOT EXISTS bodee_stats.game_demos (
  day date NOT NULL,
  game text NOT NULL CHECK(game IN ('family-bikes','family-paintball','tank-battle')),
  bucket text NOT NULL,
  receipt uuid PRIMARY KEY,
  issued_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed boolean NOT NULL DEFAULT false,
  measure boolean NOT NULL,
  UNIQUE(day,game,bucket)
);
CREATE INDEX IF NOT EXISTS game_demos_day ON bodee_stats.game_demos(day);
CREATE TABLE IF NOT EXISTS bodee_stats.demo_signup (
  account_tag text PRIMARY KEY,
  receipt uuid UNIQUE NOT NULL REFERENCES bodee_stats.game_demos(receipt) ON DELETE CASCADE
);
REVOKE ALL ON bodee_stats.game_demos, bodee_stats.demo_signup FROM PUBLIC;
