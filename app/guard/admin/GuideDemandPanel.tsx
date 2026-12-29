"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Video } from "lucide-react";
import styles from "./guide-demand.module.css";
import admin from "./admin.module.css";

type Period = "week" | "month" | "quarter";
type Topic = Record<Period, number> & {
  title: string;
  group: "record" | "explore" | "covered";
  clip?: string;
  latest: string;
};
type Report = { today: string; topics: Topic[] };
const periods = { week: 7, month: 30, quarter: 90 } as const;
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Ranking({ items, period, today }: { items: Topic[]; period: Period; today: string }) {
  const max = items[0][period];
  return <ol className={styles.list}>
    {items.map(item => <li key={item.title}>
      <div className={styles.topic}>
        <strong>{item.title}</strong>
        <span>{item.clip ? `Current match · ${item.clip}` : `Last asked ${item.latest === today ? "today" : date.format(new Date(item.latest))}`}</span>
      </div>
      <div className={styles.track} aria-hidden="true">
        <div style={{width: (100 * item[period] / max) + "%"}}/>
      </div>
      <strong className={styles.count}>{item[period].toLocaleString()} <span>{item[period] === 1 ? "request" : "requests"}</span></strong>
    </li>)}
  </ol>;
}

export default function GuideDemandPanel() {
  const [period, setPeriod] = useState<Period>("month");
  const [report, setReport] = useState<Report>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/guard/admin/bridge/", {
          method:"POST", credentials:"same-origin", cache:"no-store", redirect:"error",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action:"video-guide-demand"}), signal:controller.signal,
        });
        if (!response.ok) throw Error();
        const data: Report = await response.json();
        if (!Array.isArray(data.topics)) throw Error();
        if (!controller.signal.aborted) setReport(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  const ranked = (report?.topics ?? []).filter(row => row[period] > 0)
    .sort((a,b) => b[period] - a[period] || b.latest.localeCompare(a.latest) || a.title.localeCompare(b.title));
  const ideas = ranked.filter(row => row.group === "record");
  const other = ranked.filter(row => row.group === "explore");
  const covered = ranked.filter(row => row.group === "covered");
  const refresh = () => {
    setFailed(false);
    setLoading(true);
    setReport(undefined);
    setAttempt(n => n + 1);
  };
  return <section aria-labelledby="guide-demand-title" className={styles.demand}>
    <div className={styles.head}>
      <div>
        <h2 id="guide-demand-title">Missing video guides</h2>
        <p>When Ask BodeeGuard has no matching video, each parent counts once per topic per day.</p>
      </div>
      <button type="button" onClick={refresh} disabled={loading}>
        <RefreshCw size={16} aria-hidden/>{failed ? "Try again" : "Refresh"}
      </button>
    </div>
    <div className={styles.filters} role="group" aria-label="Time period">
      {(Object.keys(periods) as Period[]).map(key =>
        <button type="button" key={key} aria-pressed={period === key}
          onClick={() => setPeriod(key)}>{periods[key]} days</button>)}
    </div>
    {loading && <p role="status">Loading video topics…</p>}
    {failed && <p role="alert" className={admin.error}>Couldn’t load the counts. Try refreshing this report.</p>}
    {report && <>
      <section className={admin.panel}>
        <h2><Video size={21} aria-hidden/>What to record next</h2>
        {ideas.length > 0 ?
          <Ranking items={ideas} period={period} today={report.today}/> :
          <p role="status">{ranked.length ? "No specific recording ideas in this period. See the topics below." :
            "No missing videos reported in this period. Counts start when tracking is enabled."}</p>}
      </section>
      {other.length > 0 && <details className={admin.panel} open={!ideas.length}>
        <summary>Broader topics to investigate ({other.length})</summary>
        <p>We couldn’t identify one specific task. Look for “Video guide request” in Parent reports for details that parents chose to share.</p>
        <Ranking items={other} period={period} today={report.today}/>
      </details>}
      {covered.length > 0 && <details className={admin.panel}>
        <summary>Check existing matches ({covered.length})</summary>
        <p>A video now matches the example question. Check its wording before recording another one.</p>
        <Ranking items={covered} period={period} today={report.today}/>
      </details>}
      <p className={styles.note}>Days use UTC. The example questions summarize topics. Parent conversations stay private. Requests sent directly to support appear in Parent reports.</p>
    </>}
  </section>;
}
