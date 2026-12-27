CREATE TABLE bodee_stats.legacy_archive (
  pathname text PRIMARY KEY CHECK (pathname ~ '^(analytics|feedback|archived-feedback)/[^/]+[.]json$'),
  id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
  uploaded_at timestamptz NOT NULL,
  content text NOT NULL CHECK (jsonb_typeof(content::jsonb) = 'object'),
  archived_at timestamptz
);
REVOKE ALL ON TABLE bodee_stats.legacy_archive FROM PUBLIC;
