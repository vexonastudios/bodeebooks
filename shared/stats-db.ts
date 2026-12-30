import { neon } from "@neondatabase/serverless";
import type { Count, Days } from "./site-stats";

export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Missing database configuration");
  return neon(process.env.DATABASE_URL, {fetchOptions: {signal: AbortSignal.timeout(8500)}});
}

export async function increment(event: Count) {
  await database()`
    INSERT INTO bodee_stats.daily AS d (site, views, seconds, first_days, return_days, workouts)
    VALUES (${event.site},${event.views},${event.seconds},${event.first},${event.returning},${event.workouts})
    ON CONFLICT (day, site) DO UPDATE SET views=d.views+excluded.views,
      seconds=d.seconds+excluded.seconds, first_days=d.first_days+excluded.first_days,
      return_days=d.return_days+excluded.return_days, workouts=d.workouts+excluded.workouts,
      updated_at=now()`;
}

// Only totals leave SQL. Household activity is deduplicated across products,
// browsers and children. Skip recent signups without seven complete days.
export async function report(days: Days) {
  const sql = database();
  const today = new Date().toISOString().slice(0, 10);
  const [traffic, [family], steps, sources, protection, demos, campaigns, [trials]] = await sql.transaction([
    sql`SELECT day::text, site, views::int, seconds::int, first_days::int AS first,
      return_days::int AS returning, workouts::int, updated_at AS "updatedAt"
      FROM bodee_stats.daily WHERE day BETWEEN ${today}::date - ${days * 2 - 1}::int AND ${today}::date
      ORDER BY day, site`,
    sql`WITH bounds AS (
      SELECT ${today}::date AS today, ${today}::date - ${days - 1}::int AS start
    ), households AS (
      SELECT id, timezone('UTC',created_at)::date AS joined
      FROM commercial_households
    ), events AS (
      SELECT household_id, started_at AS at, 'games' AS area
      FROM cloud_external_game_sessions, bounds
      WHERE started_at >= timezone('UTC',start::timestamp) AND charged_seconds>0
      UNION ALL
      SELECT household_id, updated_at, 'fit' FROM cloud_family_progress, bounds
      WHERE area='fit' AND updated_at >= timezone('UTC',start::timestamp)
      UNION ALL
      SELECT household_id, created_at, 'math' FROM cloud_math_coach_usage, bounds
      WHERE created_at >= timezone('UTC',start::timestamp)
      UNION ALL
      SELECT household_id, ended_at, 'guard' FROM cloud_school_activity, bounds
      WHERE ended_at >= timezone('UTC',start::timestamp) AND seconds > 0
    ), activity AS (
      SELECT DISTINCT household_id, timezone('UTC',at)::date AS day, area FROM events
    ), adoption AS (
      SELECT h.id, h.joined,
        EXISTS (SELECT FROM cloud_students s WHERE s.household_id=h.id AND s.deleted_at IS NULL AND s.archived_at IS NULL) AS children,
        EXISTS (SELECT FROM cloud_browser_game_profiles p WHERE p.household_id=h.id AND p.expires_at > now()) AS paired,
        EXISTS (SELECT FROM cloud_family_preferences p WHERE p.household_id=h.id AND p.sync_enabled) AS synced,
        EXISTS (SELECT FROM commercial_subscriptions s WHERE s.household_id=h.id AND s.status='active'
          AND s.current_period_end > now()) AS subscriber
      FROM households h
    ), first_profiles AS (
      SELECT s.household_id, min(s.created_at) AS added
      FROM cloud_students s JOIN households h ON h.id=s.household_id, bounds
      WHERE h.joined BETWEEN start AND today AND s.deleted_at IS NULL
      GROUP BY s.household_id
    ), activation AS (
      SELECT p.household_id, bool_or(e.at>=p.added) AS used
      FROM first_profiles p LEFT JOIN events e ON p.household_id=e.household_id
      GROUP BY p.household_id
    ), retention AS (
      SELECT joined, id, count(DISTINCT a.day) days,
        bool_or(a.day BETWEEN joined+1 AND joined+7) AS returned
      FROM households h LEFT JOIN activity a ON h.id=a.household_id
      GROUP BY h.id, joined
    )
    SELECT count(*)::int AS households,
      (SELECT count(*)::int FROM cloud_parent_updates WHERE subscribed) AS optins,
      count(*) FILTER (WHERE children)::int AS children,
      count(*) FILTER (WHERE paired)::int AS paired,
      count(*) FILTER (WHERE synced)::int AS synced,
      count(*) FILTER (WHERE subscriber)::int AS subscribers,
      count(*) FILTER (WHERE joined>=start)::int AS signups,
      (SELECT count(*)::int FROM activation) AS profiled,
      (SELECT count(*)::int FROM activation WHERE used) AS activated,
      (SELECT count(*)::int FROM retention WHERE days>0) AS active,
      (SELECT count(*)::int FROM retention WHERE days>=2) AS repeat,
      (SELECT count(*)::int FROM retention WHERE joined BETWEEN (SELECT start FROM bounds) AND (SELECT today-8 FROM bounds)) AS eligible,
      (SELECT count(*)::int FROM retention WHERE joined BETWEEN (SELECT start FROM bounds) AND (SELECT today-8 FROM bounds) AND returned) AS retained,
      (SELECT count(*)::int FROM events WHERE area='games') AS sessions,
      (SELECT count(*)::int FROM events WHERE area='fit') AS workouts,
      (SELECT count(*)::int FROM events WHERE area='math') AS math,
      (SELECT count(DISTINCT household_id)::int FROM activity WHERE area='guard') AS school,
      (SELECT count(*)::int FROM (SELECT household_id FROM activity GROUP BY household_id HAVING count(DISTINCT area)>1) cross_product) AS multiple
    FROM adoption, bounds`,
    sql`SELECT step, sum(attempts)::int AS count FROM bodee_stats.onboarding
      WHERE day BETWEEN ${today}::date - ${days - 1}::int AND ${today}::date GROUP BY step`,
    sql`WITH entries AS (
      SELECT source,sum(starts)::int AS visits FROM bodee_stats.arrivals
      WHERE day BETWEEN ${today}::date - ${days - 1}::int AND ${today}::date GROUP BY source
    ), joins AS (
      SELECT a.source,count(*)::int AS signups,
        count(*) FILTER (WHERE EXISTS (SELECT FROM cloud_students s WHERE s.household_id=h.id
          AND s.deleted_at IS NULL))::int AS profiled
      FROM bodee_stats.signup_sources a JOIN commercial_households h ON h.id=a.household_id
      WHERE timezone('UTC',h.created_at)::date BETWEEN ${today}::date - ${days - 1}::int AND ${today}::date
      GROUP BY a.source
    )
    SELECT source,coalesce(visits,0) AS visits,coalesce(signups,0) AS signups,coalesce(profiled,0) AS profiled
    FROM entries FULL JOIN joins USING(source) ORDER BY visits DESC,source`,
    sql`SELECT feature, sum(allowed)::bigint AS allowed, sum(blocked)::bigint AS blocked,
        coalesce(sum(units) FILTER(WHERE day=${today}::date),0)::bigint AS units,
        coalesce(sum(blocked) FILTER(WHERE day=${today}::date),0)::bigint AS "todayBlocked"
      FROM bodee_stats.guard_totals WHERE day BETWEEN ${today}::date - ${days - 1}::int AND ${today}::date
      GROUP BY feature`,
    sql`SELECT game, count(*)::int AS starts, count(*) FILTER (WHERE completed)::int AS completions,
        count(s.receipt)::int AS signups FROM bodee_stats.game_demos d
        LEFT JOIN bodee_stats.demo_signup s USING(receipt)
        WHERE d.measure AND timezone('UTC',d.started_at)::date
          BETWEEN ${today}::date - ${days-1}::int AND ${today}::date
        GROUP BY game`,
    sql`WITH bounds AS (SELECT ${today}::date AS today, ${today}::date - ${days-1}::int AS start),
    steps AS (
      SELECT game,jsonb_object_agg(step,total) AS hits FROM (
        SELECT game,step,sum(hits)::int AS total FROM bodee_stats.x_games,bounds
        WHERE day BETWEEN start AND today GROUP BY game,step
      ) counts GROUP BY game
    ), trials AS (
      SELECT x_game AS game,count(*)::int AS starts,count(*) FILTER(WHERE completed)::int AS finished
      FROM bodee_stats.game_demos,bounds WHERE measure AND x_game IS NOT NULL
        AND timezone('UTC',started_at)::date BETWEEN start AND today GROUP BY x_game
    ), parents AS (
      SELECT a.x_game AS game,h.id,h.created_at,timezone('UTC',h.created_at)::date AS joined
      FROM bodee_stats.signup_sources a JOIN commercial_households h ON h.id=a.household_id,bounds
      WHERE a.source='x' AND a.x_game IS NOT NULL AND timezone('UTC',h.created_at)::date BETWEEN start AND today
    ), families AS (
      SELECT p.game,count(*)::int AS signups,
        count(*) FILTER(WHERE EXISTS(SELECT 1 FROM cloud_students s WHERE s.household_id=p.id AND s.deleted_at IS NULL))::int AS profiles,
        count(*) FILTER(WHERE EXISTS(SELECT 1 FROM cloud_browser_game_profiles b WHERE b.household_id=p.id AND b.expires_at>now()))::int AS paired,
        count(*) FILTER(WHERE EXISTS(SELECT 1 FROM cloud_parent_updates u WHERE u.household_id=p.id AND u.subscribed))::int AS opted,
        count(*) FILTER(WHERE played.first_day IS NOT NULL)::int AS played,
        count(*) FILTER(WHERE played.first_day<=today-8)::int AS mature,
        count(*) FILTER(WHERE played.first_day<=today-8 AND EXISTS(
          SELECT 1 FROM cloud_external_game_sessions s WHERE s.household_id=p.id AND s.charged_seconds>0
          AND timezone('UTC',s.started_at)::date BETWEEN played.first_day+1 AND played.first_day+7
        ))::int AS returned
      FROM parents p CROSS JOIN bounds
      LEFT JOIN LATERAL (SELECT min(timezone('UTC',s.started_at)::date) AS first_day FROM cloud_external_game_sessions s
        WHERE s.household_id=p.id AND s.charged_seconds>0 AND s.started_at>=p.created_at) played ON true
      GROUP BY p.game
    )
    SELECT * FROM steps FULL JOIN trials USING(game) FULL JOIN families USING(game)`,
    sql`WITH families AS (
      SELECT h.id, h.created_at, l.id AS trial, l.started_at, l.converted_at,
        h.entitlement_status='trial' AND h.trial_ends_at>now() AS active,
        coalesce(h.trial_ends_at,l.ends_at) AS deadline
      FROM commercial_households h LEFT JOIN commercial_trial_ledger l ON l.household_id=h.id
      WHERE h.billing_mode='stripe' AND NOT EXISTS (
        SELECT 1 FROM commercial_household_erasure e WHERE e.household_id=h.id AND e.status IN ('running','objects','complete')
      )
    ), notices AS (
      SELECT r.* FROM commercial_trial_reminders r JOIN families f ON f.trial=r.trial_id
    )
    SELECT count(*) FILTER(WHERE timezone('UTC',created_at)::date >= ${today}::date - ${days - 1}::int)::int AS signups,
      count(*) FILTER(WHERE timezone('UTC',started_at)::date >= ${today}::date - ${days - 1}::int)::int AS starts,
      count(*) FILTER(WHERE active)::int AS active,
      count(*) FILTER(WHERE active AND deadline<=now()+interval '168 hours')::int AS soon,
      count(*) FILTER(WHERE converted_at IS NOT NULL)::int AS paid,
      count(*) FILTER(WHERE trial IS NOT NULL AND converted_at IS NULL AND deadline<=now())::int AS expired,
      (SELECT count(*)::int FROM notices WHERE days=7 AND sent_at IS NOT NULL) AS week,
      (SELECT count(*)::int FROM notices WHERE days=1 AND sent_at IS NOT NULL) AS tomorrow
    FROM families`,
  ], {readOnly:true});
  const onboarding = Object.fromEntries(steps.map(row=>[row.step,row.count]));
  return {today, days, traffic, family, onboarding, sources, protection, demos, campaigns, trials};
}
