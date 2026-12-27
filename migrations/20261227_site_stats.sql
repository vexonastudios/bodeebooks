CREATE SCHEMA bodee_stats;
REVOKE ALL ON SCHEMA bodee_stats FROM PUBLIC;

CREATE TABLE bodee_stats.daily (
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  site text NOT NULL CHECK (site IN ('home','books','family','games','fit','guard','math','letters','grammar','numerals')),
  views bigint NOT NULL DEFAULT 0 CHECK (views >= 0),
  seconds bigint NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  first_days bigint NOT NULL DEFAULT 0 CHECK (first_days >= 0),
  return_days bigint NOT NULL DEFAULT 0 CHECK (return_days >= 0),
  workouts bigint NOT NULL DEFAULT 0 CHECK (workouts >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, site)
);

CREATE TABLE bodee_stats.admin_sessions (
  digest text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE TABLE bodee_stats.login_windows (
  bucket text PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE bodee_stats.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL,
  archived_at timestamptz
);
REVOKE ALL ON ALL TABLES IN SCHEMA bodee_stats FROM PUBLIC;
