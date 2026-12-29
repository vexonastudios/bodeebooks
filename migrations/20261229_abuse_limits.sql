-- No IPs, addresses, pairing tokens or message bodies. Active window keys are keyed digests.
CREATE TABLE bodee_stats.guard_windows (
  bucket text PRIMARY KEY,
  used integer NOT NULL CHECK (used > 0),
  expires_at timestamptz NOT NULL
);
CREATE INDEX guard_expiry ON bodee_stats.guard_windows (expires_at);
CREATE TABLE bodee_stats.guard_totals (
  day date NOT NULL,
  feature text NOT NULL,
  allowed bigint NOT NULL DEFAULT 0,
  blocked bigint NOT NULL DEFAULT 0,
  units bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(day, feature)
);
REVOKE ALL ON bodee_stats.guard_windows, bodee_stats.guard_totals FROM PUBLIC;