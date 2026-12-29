-- New, anonymous trials only. Existing family leases use separate routes.
CREATE TABLE IF NOT EXISTS bodee_stats.demo_control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  paused boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 0,
  max_slots integer NOT NULL DEFAULT 1000 CHECK (max_slots > 0),
  starts_per_second integer NOT NULL DEFAULT 10 CHECK (starts_per_second > 0)
);
INSERT INTO bodee_stats.demo_control DEFAULT VALUES ON CONFLICT DO NOTHING;
REVOKE ALL ON bodee_stats.demo_control FROM PUBLIC;

CREATE INDEX IF NOT EXISTS demo_loading ON bodee_stats.game_demos(issued_at)
  WHERE started_at IS NULL AND NOT completed;
CREATE INDEX IF NOT EXISTS demo_running ON bodee_stats.game_demos(started_at)
  WHERE started_at IS NOT NULL AND NOT completed;
ALTER TABLE bodee_stats.game_demos ADD COLUMN IF NOT EXISTS admitted_at timestamptz;
CREATE INDEX IF NOT EXISTS demo_admitted ON bodee_stats.game_demos(admitted_at);

CREATE OR REPLACE VIEW bodee_stats.demo_capacity AS
  SELECT paused, revision, max_slots, starts_per_second,
    (SELECT count(*)::int FROM bodee_stats.game_demos
      WHERE NOT completed AND (started_at > now()-interval '5 minutes'
      OR (started_at IS NULL AND issued_at > now()-interval '25 minutes'))) AS occupied
    FROM bodee_stats.demo_control WHERE singleton;
REVOKE ALL ON bodee_stats.demo_capacity FROM PUBLIC;

-- Called inside the claim statement. A fresh snapshot after taking the row
-- lock sees previous admissions, even across independent server instances.
CREATE OR REPLACE FUNCTION bodee_stats.admit_demo(tag text) RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET lock_timeout = '250ms' AS $$
DECLARE
  config bodee_stats.demo_control%ROWTYPE;
  cutoff timestamptz;
BEGIN
  IF EXISTS (SELECT FROM bodee_stats.game_demos WHERE bucket=tag AND NOT completed
    AND (started_at > now()-interval '5 minutes'
      OR (started_at IS NULL AND issued_at > now()-interval '25 minutes'))) THEN
    RETURN 'open';
  END IF;
  SELECT * INTO STRICT config FROM bodee_stats.demo_control WHERE singleton FOR UPDATE;
  IF config.paused THEN RETURN 'paused'; END IF;
  cutoff := clock_timestamp() - interval '1 second';
  IF (SELECT count(*) FROM bodee_stats.game_demos WHERE admitted_at > cutoff) >= config.starts_per_second
     OR (SELECT occupied FROM bodee_stats.demo_capacity) >= config.max_slots THEN
    RETURN 'busy';
  END IF;
  RETURN 'open';
EXCEPTION WHEN lock_not_available THEN
  RETURN 'busy';
END $$;
REVOKE ALL ON FUNCTION bodee_stats.admit_demo(text) FROM PUBLIC;
