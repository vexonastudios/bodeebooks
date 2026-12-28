CREATE TABLE bodee_stats.onboarding (
  day date NOT NULL,
  step text NOT NULL CHECK (step IN (
    'entry_open','entry_chosen','signin_start','signin_done','profiles_loaded',
    'setup_open','child_submit','child_saved','device_submit','device_approved',
    'child_error','device_error','approved_here','approved_other',
    'code_request','code_shown','code_submit','code_connected','code_error'
  )),
  attempts bigint NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  PRIMARY KEY (day, step)
);
REVOKE ALL ON TABLE bodee_stats.onboarding FROM PUBLIC;
