import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import { database } from "./stats-db";
import { describeTopic, missingGuideTopic } from "./guard-guide-topics.js";

function countingKey() {
  const key = process.env.BODEE_FAMILY_LINK_SECRET;
  if (!key || key.length < 32) throw new Error("Video topic counting is not configured.");
  return key;
}

// One statement, including on concurrent retries. Expired duplicate markers
// and totals are removed on the next write, even if that write is a retry.
async function increment(topic: string, day: string, marker: string) {
  await database()`
    WITH first_request AS (
      INSERT INTO bodee_stats.guide_seen (day,marker)
      VALUES (${day}::date, ${marker}) ON CONFLICT DO NOTHING RETURNING day
    ), expire_markers AS (
      DELETE FROM bodee_stats.guide_seen WHERE day < ${day}::date
    ), expire_totals AS (
      DELETE FROM bodee_stats.guide_demand WHERE day < ${day}::date - 89
    )
    INSERT INTO bodee_stats.guide_demand AS d (day,topic,requests)
    SELECT day, ${topic}, 1 FROM first_request
    ON CONFLICT (day,topic) DO UPDATE SET requests=d.requests+1`;
}

export function countMissingGuide(userId: string | null, prompt: unknown, result: Record<string, unknown>) {
  const topic = missingGuideTopic(prompt, result);
  if (!topic || !userId || !describeTopic(topic)) return;
  const key = countingKey();
  const day = new Date().toISOString().slice(0,10);
  const marker = createHmac("sha256",key)
    .update(JSON.stringify(["guard-guide-v1", day, topic, userId])).digest("hex");
  after(async () => {
    try { await increment(topic, day, marker); }
    catch { console.warn("Video topic count could not be saved."); }
  });
}

// This is called only after the staff permission check. Map even historical
// keys back to editorial labels before returning data to the browser.
export async function guideDemandReport() {
  countingKey(); // A disabled writer must not look like a healthy empty report.
  const today = new Date().toISOString().slice(0,10);
  const rows = await database()`
    SELECT topic, max(day)::text AS latest,
      sum(requests) FILTER (WHERE day >= ${today}::date - 6) AS week,
      sum(requests) FILTER (WHERE day >= ${today}::date - 29) AS month,
      sum(requests) AS quarter
    FROM bodee_stats.guide_demand
    WHERE day BETWEEN ${today}::date - 89 AND ${today}::date GROUP BY topic`;
  return { today, topics: rows.flatMap(row => {
    const info = describeTopic(row.topic);
    return info ? [{ ...info, latest:row.latest, week:Number(row.week), month:Number(row.month), quarter:Number(row.quarter) }] : [];
  }) };
}
