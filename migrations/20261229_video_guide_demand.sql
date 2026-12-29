-- Apply before deploying the parent site. No account or transcript columns.
CREATE SCHEMA IF NOT EXISTS bodee_stats;
CREATE TABLE IF NOT EXISTS bodee_stats.guide_demand (
  day date NOT NULL,
  topic text NOT NULL CHECK (topic ~ '^[a-z][a-z0-9-]{0,63}$'),
  requests integer NOT NULL CHECK (requests > 0),
  PRIMARY KEY (day, topic)
);
-- Opaque daily duplicate markers have no topic or account column.
CREATE TABLE IF NOT EXISTS bodee_stats.guide_seen (
  day date NOT NULL,
  marker text NOT NULL CHECK (marker ~ '^[a-f0-9]{64}$'),
  PRIMARY KEY (day, marker)
);
REVOKE ALL ON TABLE bodee_stats.guide_demand, bodee_stats.guide_seen FROM PUBLIC;
