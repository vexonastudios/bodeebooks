"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw, Download } from "lucide-react";
import { siteKeys, sites, windows, type Count, type Days, type Site } from "@/shared/site-stats";
import { GameCampaigns, type Campaign } from "./GameCampaigns";
import { Sources, type SourceTotal } from "./Sources";
import { Protection, type GuardRow } from "./Protection";
import DemoControl from "./DemoControl";
import { Onboarding } from "./Onboarding";
import type { Totals } from "@/shared/onboarding";
import css from "./stats.module.css";

type Traffic = Count & {day:string; updatedAt:string};
type Summary = Record<"households"|"children"|"paired"|"synced"|"subscribers"|"optins"|"signups"|"profiled"|"activated"|"active"|"repeat"|"eligible"|"retained"|"sessions"|"workouts"|"math"|"school"|"multiple",number>;
type Report = {trials:TrialStats;campaigns:Campaign[];demos:{game:string;starts:number;completions:number;signups:number}[];protection:GuardRow[];today:string; days:Days; traffic:Traffic[]; family:Summary; onboarding:Totals; sources:SourceTotal[]};
const num = (n:number) => n.toLocaleString("en-US");
const percent = (n:number,d:number) => d ? Math.round(100*n/d) + "%" : "—";
const dayLabel = (day:string) => new Date(day+"T00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
function duration(n:number) {
  if (n < 60) return n + "s";
  if (n < 3600) return Math.floor(n/60) + "m " + n%60 + "s";
  return Math.floor(n/3600) + "h " + Math.floor(n%3600/60) + "m";
}
function total(rows:Traffic[]) {
  const sums = {views:0,seconds:0,first:0,returning:0,workouts:0};
  for (const row of rows) for (const k of Object.keys(sums) as (keyof typeof sums)[]) sums[k]+=row[k];
  return {...sums, browsers:sums.first+sums.returning, last:rows.at(-1)?.day};
}
function exportRows(rows:Traffic[]) {
  const data = ["UTC date,Site,Views,Visible seconds,First browser-days,Returning browser-days,Completed workouts",
    ...rows.map(r=>[r.day,sites[r.site],r.views,r.seconds,r.first,r.returning,r.workouts].join(","))];
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([data.join("\r\n")],{type:"text/csv"}));
  a.download="bodeebooks-traffic-"+rows.at(-1)?.day+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function Metric({label,value,detail}:{label:string;value:string;detail:string}) {
  return <article className={css.metric}><h3>{label}</h3><strong>{value}</strong><span>{detail}</span></article>;
}

type TrialStats = {
  signups:number; starts:number; active:number; soon:number;
  paid:number; expired:number; week:number; tomorrow:number;
};

export function TrialReport({stats,days}:{stats:TrialStats;days:Days}) {
  const closed=stats.paid+stats.expired;
  const period="Last "+days+" days";
  return <>
    <div className={css.head}><h2>BodeeGuard trials <span>· Family accounts</span></h2></div>
    <div className={css.metrics}>
      <Metric label="Free accounts created" value={num(stats.signups)} detail={period}/>
      <Metric label="Trials activated" value={num(stats.starts)} detail={period}/>
      <Metric label="Active trials" value={num(stats.active)} detail="Right now"/>
      <Metric label="Ending soon" value={num(stats.soon)} detail="Within 7 days"/>
      <Metric label="Trial conversion" value={percent(stats.paid,closed)}
        detail={closed ? num(stats.paid)+" of "+num(closed)+" closed trials" : "No closed trials yet"}/>
      <Metric label="Converted to paid" value={num(stats.paid)} detail="All time · first payment"/>
      <Metric label="Expired without payment" value={num(stats.expired)} detail="All time"/>
      <Metric label="Email reminders" value={num(stats.week+stats.tomorrow)}
        detail={"All time · 7-day "+num(stats.week)+" · 1-day "+num(stats.tomorrow)}/>
    </div>
    <p>Conversion counts families that paid out of all trials that expired or converted. Active trials stay out of the rate. Email totals count reminders accepted by the mail service.</p>
  </>;
}

export default function SiteDashboard({expired}:{expired:()=>void}) {
  const [days,setDays]=useState<Days>(30);
  const [site,setSite]=useState<Site|"all">("all");
  const [report,setReport]=useState<Report>();
  const [error,setError]=useState("");
  const [revision,refresh]=useState(0);
  function reload(next:Days) {
    setError("");
    setReport(undefined);
    setDays(next);
    refresh(n=>n+1);
  }
  useEffect(()=>{
    const abort = new AbortController();
    fetch("/api/site-stats/?days="+days,{cache:"no-store",signal:abort.signal}).then(async res=>{
      if (res.status===401) return expired();
      if (!res.ok) throw new Error();
      const data=await res.json();
      if (!abort.signal.aborted) setReport(data);
    }).catch(()=>{ if(!abort.signal.aborted) setError("Couldn’t load site statistics. Refresh to try again."); });
    return ()=>abort.abort();
  },[days,revision,expired]);
  return <section className={css.wrap}>
    <header className={css.head}>
      <div><div className={css.eyebrow}>BodeeBooks network</div><h1>Site overview</h1></div>
      <div className={css.tools}>
        <a href="#sources" className={css.jump}>Traffic sources ↓</a>
        <a href="#game-demos" className={css.jump}>Game demos ↓</a>
        <a href="#x-games" className={css.jump}>X game links ↓</a>
        <a href="#protection" className={css.jump}>Abuse protection ↓</a>
        <a href="#onboarding" className={css.jump}>Family setup ↓</a>
        <select value={days} aria-label="Reporting period" onChange={e=>reload(Number(e.target.value) as Days)}>
          {windows.map(n=><option value={n} key={n}>Last {n} days</option>)}
        </select>
        <button onClick={()=>reload(days)}><RefreshCw size={15}/>Refresh</button>
      </div>
    </header>
    <DemoControl expired={expired}/>
    {error ? <p role="alert">{error}</p> : !report ? <p role="status">Loading site totals…</p> :
      <Results report={report} site={site} choose={setSite}/>}
  </section>;
}

function Results({report,site,choose}:{report:Report;site:Site|"all";choose:(s:Site|"all")=>void}) {
  const {days,traffic,today,family:f}=report;
  const dates=Array.from({length:days},(_,idx)=>new Date(Date.parse(today+"T00:00Z")-(days-1-idx)*86400000).toISOString().slice(0,10));
  const all=traffic.filter(r=>r.day>=dates[0]);
  const rows=all.filter(r=>site==="all" || site===r.site);
  const previous=total(traffic.filter(r=>r.day<dates[0] && (site==="all" || site===r.site)));
  const stats=total(rows);
  const perSite=siteKeys.map(key=>({key,...total(all.filter(r=>r.site===key))})).sort((a,b)=>b.views-a.views);
  const trend=dates.map(day=>({day,...total(rows.filter(r=>r.day===day))}));
  const peak=Math.max(0,...trend.map(r=>r.views));
  const delta=stats.views-previous.views;
  const comparable=previous.views && traffic.some(r=>r.day===new Date(Date.parse(dates[0]+"T00:00Z")-days*86400000).toISOString().slice(0,10) && (site==="all"||site===r.site));
  return <>
    <div className={css.head}>
      <h2>Traffic <span>· {dayLabel(dates[0])} – {dayLabel(today)} UTC</span></h2>
      <div className={css.tools}>
        <select aria-label="Traffic filter" value={site} onChange={e=>choose(e.target.value as Site|"all")}>
          <option value="all">All sites</option>
          {siteKeys.map(key=><option key={key} value={key}>{sites[key]}</option>)}
        </select>
        <button onClick={()=>exportRows(rows)} disabled={!rows.length}><Download size={15}/>CSV</button>
      </div>
    </div>
    <div className={css.metrics}>
      <Metric label="Page views" value={rows.length ? num(stats.views) : "—"} detail={comparable ? (delta>0?"+":"")+Math.round(delta*100/previous.views)+"% vs prior "+days+" days" : "Available days in this period"}/>
      <Metric label="Time on screen" value={rows.length ? duration(stats.seconds) : "—"} detail="Across visible tabs"/>
      <Metric label="Time per view" value={stats.views ? duration(Math.round(stats.seconds/stats.views)) : "—"} detail="Average visible time"/>
      <Metric label="Return visits" value={percent(stats.returning,stats.browsers)} detail={stats.browsers? num(stats.returning)+" of "+num(stats.browsers)+" browser-days":"No eligible browser-days"}/>
    </div>
    <section className={css.panel}>
      <div className={css.head}><h3>Daily views · {site==="all" ? "All sites" : sites[site]}</h3>
        {peak>0 && <span>Peak {num(peak)} · {dayLabel(trend.find(r=>r.views===peak)?.day || today)}</span>}</div>
      {rows.length ? <>
        <div className={css.chart} role="img" aria-label={trend.map(t=>dayLabel(t.day)+" "+t.views).join(", ")}>
          {trend.map(r=><div key={r.day} title={dayLabel(r.day)+" · "+(r.last?num(r.views)+" views":"No report")}><i style={{height:r.views?Math.max(3,r.views/peak*100)+"%":"0"}}/></div>)}
        </div>
        <div className={css.dates}>{dates.map((day,i)=>i===days-1 || (i%(Math.ceil(days/4))===0 && days-i>3) ? <span key={day}>{dayLabel(day)}</span>:null)}</div>
      </> : <p>No traffic reports yet for this selection. Earlier counts are in the archive.</p>}
    </section>
    <section className={css.panel}>
      <h3>All sites</h3>
      <div className={css.scroller}>
        <table>
          <thead><tr><th>Site or section</th><th>Views</th><th>Time per view</th><th>Return visits</th><th>Last report</th></tr></thead>
          <tbody>{perSite.map(r=><tr key={r.key} className={site===r.key?css.selected:""}>
            <th scope="row"><button onClick={()=>choose(r.key)} aria-pressed={site===r.key}>{sites[r.key]}<ArrowUpRight size={14}/></button></th>
            <td>{r.last?num(r.views):"—"}</td>
            <td>{r.views?duration(Math.round(r.seconds/r.views)):"—"}</td>
            <td>{percent(r.returning,r.browsers)}</td>
            <td>{r.last?dayLabel(r.last):"No report"}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p>Choose a site to filter the chart and CSV. Return visits show the share of browser-days with a visit in the prior 28 days. Each browser counts once per section per day when storage is available. Family and Guard skip this measure.</p>
      <p>Views start at rollout. A dash means there’s no measurement. The current day is partial. Counters skip embedded pages, Do Not Track and Global Privacy Control.</p>
    </section>
    <section id="game-demos" className={css.panel}>
      <h2>Five-minute demos <span>· Last {days} days</span></h2>
      <div className={css.scroller}><table aria-label="Game demo results">
        <thead><tr><th>Game</th><th>Started</th><th>Finished</th><th>New accounts</th><th>Signup rate</th></tr></thead>
        <tbody>{[["family-bikes","Bodee Bikes"],["family-paintball","Family Paintball"],["tank-battle","Tank Battle"]].map(([id,name])=>{
          const row=report.demos?.find(d=>d.game===id);
          return <tr key={id}><th scope="row">{name}</th><td>{num(row?.starts??0)}</td><td>{num(row?.completions??0)}</td>
            <td>{num(row?.signups??0)}</td><td>{row?.starts?(row.signups*100/row.starts).toFixed(1)+"%":"—"}</td></tr>;
        })}</tbody>
      </table></div>
      <p>The first game played gets credit for the shared trial, including finishes and new family accounts created within 30 minutes of starting.</p>
    </section>
    <GameCampaigns rows={report.campaigns ?? []} days={days} optins={f.optins}/>
    <Protection rows={report.protection ?? []} days={days}/>
    <Sources rows={report.sources ?? []} signups={f.signups} days={days}/>
    <Onboarding days={days} totals={report.onboarding} family={f}/>
    {report.trials && <TrialReport stats={report.trials} days={days}/>}
    <div className={css.head}><h2>Family retention <span>· All products</span></h2>
      <a href="https://guard.bodeebooks.com/admin/?tab=usage">BodeeGuard usage &amp; costs ↗</a></div>
    <div className={css.metrics}>
      <Metric label="New families" value={num(f.signups)} detail={"Last "+days+" days"}/>
      <Metric label="Active families" value={num(f.active)} detail={num(f.multiple)+" used multiple products"}/>
      <Metric label="Repeat families" value={percent(f.repeat,f.active)} detail={num(f.repeat)+" active on 2+ days"}/>
      <Metric label="First-week return" value={percent(f.retained,f.eligible)} detail={f.eligible ? num(f.retained)+" of "+num(f.eligible)+" eligible signups":"No full weeks yet"}/>
    </div>
    <p>A family counts once across children and devices. Activity includes timed games, synced PE, recorded Math Coach usage and BodeeGuard school sessions. A first-week return means activity on days 1–7 after signup. Only signups in this period with seven full days observed qualify.</p>
    <div className={css.split}>
      <section className={css.panel}><h3>Family setup today</h3>
        <dl>{[["Total households",f.households],["With a child profile",f.children],["With a paired browser",f.paired],["With progress sync",f.synced],["Active paid subscriptions (households)",f.subscribers]].map(([label,n])=><div key={label}><dt>{label}</dt><dd>{num(Number(n))}</dd></div>)}</dl>
      </section>
      <section className={css.panel}><h3>Activity in the last {days} days</h3>
        <dl>{[["Timed game sessions",f.sessions],["BodeeFit completions reported",all.some(r=>r.site==="fit") ? total(all).workouts : "—"],["Synced PE records",f.workouts],["Math Coach usage records",f.math],["Families using Guard for school",f.school]].map(([label,n])=><div key={label}><dt>{label}</dt><dd>{typeof n==="number"?num(n):n}</dd></div>)}</dl>
      </section>
    </div>
    <p>Family totals use available account records, including test households. Guest use appears only in traffic and reported PE completions. Progress sync is optional. Turning it off removes that family’s synced PE history.</p>
  </>;
}
