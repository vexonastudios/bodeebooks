CREATE TABLE bodee_stats.arrivals (
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  site text NOT NULL CHECK (site IN ('home','books','games','fit','guard','family','math','letters','grammar','numerals')),
  source text NOT NULL CHECK (source IN ('youtube','spotify','google','search','social','other','direct')),
  starts bigint NOT NULL CHECK (starts > 0),
  PRIMARY KEY (day,site,source)
);
CREATE TABLE bodee_stats.signup_sources (
  household_id uuid PRIMARY KEY REFERENCES commercial_households(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('youtube','spotify','google','search','social','other','direct'))
);
REVOKE ALL ON TABLE bodee_stats.arrivals, bodee_stats.signup_sources FROM PUBLIC;
